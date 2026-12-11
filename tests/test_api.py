from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from pathlib import Path
import subprocess
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.config import Settings, get_settings
from app.database import SessionLocal
from app.login_rate_limit import _bucket_key
from app.cleanup_sessions import cleanup_expired_sessions
from app.models import LoginRateLimit, UserSession
from app.main import app
from tests.conftest import make_user


# ---------- authentication ----------
def test_register_login_me_logout():
    c = TestClient(app)
    r = c.post("/api/auth/register", json={"email": "Kofi@Example.com ", "password": "secret123"})
    assert r.status_code == 202
    body = r.json()
    assert body == {"message": "If this address can be registered, you can sign in now. If you already have an account, log in instead."}
    assert "password" not in str(body) and "hash" not in str(body)
    assert "set-cookie" not in r.headers

    r = c.post("/api/auth/login", json={"email": "kofi@example.com", "password": "secret123"})
    assert r.status_code == 200
    body = r.json()
    assert body["user"]["email"] == "kofi@example.com"
    assert body["csrf_token"]
    assert "httponly" in r.headers["set-cookie"].lower()

    assert c.get("/api/auth/me").status_code == 200  # session survives a "refresh"

    c.headers["X-CSRF-Token"] = body["csrf_token"]
    assert c.post("/api/auth/logout").status_code == 204
    assert c.get("/api/auth/me").status_code == 401
    assert c.get("/api/lists").status_code == 401

    fresh = TestClient(app)
    assert fresh.post("/api/auth/login", json={"email": "kofi@example.com", "password": "secret123"}).status_code == 200


def test_old_cookie_is_dead_after_logout():
    c = make_user()
    stolen = c.cookies.get("daymark_session")
    c.post("/api/auth/logout")
    other = TestClient(app)
    other.cookies.set("daymark_session", stolen)
    assert other.get("/api/lists").status_code == 401


def test_duplicate_and_empty_registration():
    make_user("dup@example.com")
    c = TestClient(app)
    original = c.post("/api/auth/register", json={"email": "DUP@example.com", "password": "secret123"})
    duplicate = c.post("/api/auth/register", json={"email": "fresh@example.com", "password": "secret123"})
    assert original.status_code == duplicate.status_code == 202
    assert original.json() == duplicate.json()
    assert c.post("/api/auth/login", json={"email": "dup@example.com", "password": "secret123"}).status_code == 200
    assert c.post("/api/auth/register", json={"email": "", "password": ""}).status_code == 422
    assert c.post("/api/auth/register", json={"email": "not-an-email", "password": "secret123"}).status_code == 422
    assert c.post("/api/auth/register", json={"email": "a@example.com", "password": "short"}).status_code == 422


def test_login_validation_error_does_not_reflect_password():
    password = "LOGIN_VALIDATION_PASSWORD_SECRET_" * 5
    response = TestClient(app).post(
        "/api/auth/login",
        json={"email": "login-validation@example.com", "password": password},
    )
    assert response.status_code == 422
    assert password not in response.text
    assert "input" not in response.json()["detail"][0]
    assert response.json()["detail"][0]["loc"] == ["body", "password"]


def test_registration_validation_error_does_not_reflect_password():
    password = "REGISTRATION_VALIDATION_PASSWORD_SECRET_" * 5
    response = TestClient(app).post(
        "/api/auth/register",
        json={"email": "registration-validation@example.com", "password": password},
    )
    assert response.status_code == 422
    assert password not in response.text
    assert "input" not in response.json()["detail"][0]
    assert response.json()["detail"][0]["loc"] == ["body", "password"]


def test_validation_errors_do_not_reflect_other_submitted_credentials():
    private_email = "private-validation-email-token"
    private_password = "OTHER_CREDENTIAL_VALIDATION_PASSWORD_" * 5
    response = TestClient(app).post(
        "/api/auth/login",
        json={"email": private_email, "password": private_password},
    )
    assert response.status_code == 422
    assert private_email not in response.text
    assert private_password not in response.text
    assert all("input" not in error for error in response.json()["detail"])


def test_validation_errors_keep_useful_message_and_422_contract():
    response = TestClient(app).post(
        "/api/auth/register",
        json={"email": "valid@example.com", "password": "short"},
    )
    assert response.status_code == 422
    detail = response.json()["detail"]
    assert isinstance(detail, list)
    password_error = next(error for error in detail if error["loc"][-1] == "password")
    assert "at least 8 characters" in password_error["msg"].lower()
    assert "input" not in password_error


@pytest.mark.parametrize("session_days", [0, -1])
def test_session_duration_rejects_zero_and_negative(session_days):
    with pytest.raises(ValidationError, match="greater than 0"):
        Settings(_env_file=None, environment="test", session_days=session_days)


def test_session_duration_rejects_more_than_30_days():
    with pytest.raises(ValidationError, match="less than or equal to 30"):
        Settings(_env_file=None, environment="test", session_days=31)


def test_default_session_duration_remains_seven_days(monkeypatch):
    monkeypatch.delenv("SESSION_DAYS", raising=False)
    settings = Settings(_env_file=None, environment="test")
    assert settings.session_days == 7


def test_cookie_lifetime_matches_server_session_expiration():
    client = TestClient(app)
    client.post(
        "/api/auth/register",
        json={"email": "session-duration@example.com", "password": "secret123"},
    )
    response = client.post(
        "/api/auth/login",
        json={"email": "session-duration@example.com", "password": "secret123"},
    )
    assert response.status_code == 200
    lifetime_seconds = get_settings().session_days * 24 * 60 * 60
    assert f"max-age={lifetime_seconds}" in response.headers["set-cookie"].lower()

    with SessionLocal() as db:
        session = db.query(UserSession).filter_by(user_id=response.json()["user"]["id"]).one()
        expiration = session.expires_at
        if expiration.tzinfo is None:
            expiration = expiration.replace(tzinfo=timezone.utc)
        remaining = (expiration - datetime.now(timezone.utc)).total_seconds()
    assert abs(remaining - lifetime_seconds) < 5


def test_gitignore_excludes_environment_files_but_allows_example():
    repository = Path(__file__).resolve().parents[1]

    def ignored(path):
        result = subprocess.run(
            ["git", "check-ignore", "--no-index", "--quiet", path],
            cwd=repository,
            check=False,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        return result.returncode == 0

    assert ignored(".env")
    assert ignored(".env.production")
    assert not ignored(".env.example")


def test_bad_login_same_message():
    make_user("x@example.com")
    c = TestClient(app)
    wrong_pw = c.post("/api/auth/login", json={"email": "x@example.com", "password": "nope-nope"})
    no_user = c.post("/api/auth/login", json={"email": "ghost@example.com", "password": "nope-nope"})
    assert wrong_pw.status_code == no_user.status_code == 401
    assert wrong_pw.json() == no_user.json()


def test_login_rate_limit_returns_retry_after_and_generic_error(monkeypatch):
    make_user("limited@example.com")
    monkeypatch.setattr("app.login_rate_limit._now", lambda: 1_800_000_000)
    c = TestClient(app, client=("198.51.100.20", 12345))
    payload = {"email": "LIMITED@example.com", "password": "wrong-password"}
    for _ in range(get_settings().login_rate_limit_pair_max_attempts):
        assert c.post("/api/auth/login", json=payload).status_code == 401

    limited = c.post("/api/auth/login", json=payload)
    assert limited.status_code == 429
    assert limited.headers["retry-after"] == str(get_settings().login_rate_limit_window_seconds)
    assert limited.json() == {"detail": "Too many login attempts. Please try again later."}


def test_login_rate_limit_expires(monkeypatch):
    make_user("expires@example.com")
    current = [1_800_000_000]
    monkeypatch.setattr("app.login_rate_limit._now", lambda: current[0])
    c = TestClient(app, client=("198.51.100.21", 12345))
    payload = {"email": "expires@example.com", "password": "wrong-password"}
    for _ in range(get_settings().login_rate_limit_pair_max_attempts):
        assert c.post("/api/auth/login", json=payload).status_code == 401
    assert c.post("/api/auth/login", json=payload).status_code == 429

    current[0] += get_settings().login_rate_limit_window_seconds + 1
    assert c.post("/api/auth/login", json=payload).status_code == 401


def test_login_pair_limit_is_scoped_to_client_ip():
    make_user("ip-scoped@example.com")
    payload = {"email": "ip-scoped@example.com", "password": "wrong-password"}
    first_ip = TestClient(app, client=("198.51.100.22", 12345))
    second_ip = TestClient(app, client=("198.51.100.23", 12345))
    for _ in range(get_settings().login_rate_limit_pair_max_attempts):
        assert first_ip.post("/api/auth/login", json=payload).status_code == 401
    assert first_ip.post("/api/auth/login", json=payload).status_code == 429
    assert second_ip.post("/api/auth/login", json=payload).status_code == 401


def test_registration_rate_limit_is_generic_and_expires(monkeypatch):
    monkeypatch.setattr("app.routers.auth.hash_password", lambda _password: "test-hash")
    now = [1_800_000_000]
    monkeypatch.setattr("app.login_rate_limit._now", lambda: now[0])
    c = TestClient(app, client=("198.51.100.45", 12345))
    payload = {"email": "registration-limit@example.com", "password": "secret123"}
    for _ in range(get_settings().registration_rate_limit_pair_max_attempts):
        response = c.post("/api/auth/register", json=payload)
        assert response.status_code == 202
        assert response.json()["message"]
    limited = c.post("/api/auth/register", json=payload)
    assert limited.status_code == 429
    assert limited.headers["retry-after"] == str(get_settings().registration_rate_limit_window_seconds)
    assert "email" not in limited.text.lower()

    now[0] += get_settings().registration_rate_limit_window_seconds + 1
    assert c.post("/api/auth/register", json=payload).status_code == 202


def test_registration_rate_limit_pair_is_scoped_to_ip(monkeypatch):
    monkeypatch.setattr("app.routers.auth.hash_password", lambda _password: "test-hash")
    payload = {"email": "same-address@example.com", "password": "secret123"}
    first_ip = TestClient(app, client=("198.51.100.46", 12345))
    second_ip = TestClient(app, client=("198.51.100.47", 12345))
    for _ in range(get_settings().registration_rate_limit_pair_max_attempts):
        assert first_ip.post("/api/auth/register", json=payload).status_code == 202
    assert first_ip.post("/api/auth/register", json=payload).status_code == 429
    assert second_ip.post("/api/auth/register", json=payload).status_code == 202


def test_registration_rate_limit_ip_cap(monkeypatch):
    monkeypatch.setattr("app.routers.auth.hash_password", lambda _password: "test-hash")
    c = TestClient(app, client=("198.51.100.48", 12345))
    for index in range(get_settings().registration_rate_limit_ip_max_attempts):
        response = c.post(
            "/api/auth/register",
            json={"email": f"register-{index}@example.com", "password": "secret123"},
        )
        assert response.status_code == 202
    limited = c.post(
        "/api/auth/register",
        json={"email": "register-final@example.com", "password": "secret123"},
    )
    assert limited.status_code == 429
    assert int(limited.headers["retry-after"]) > 0


def test_concurrent_registration_attempts_respect_pair_limit(monkeypatch):
    monkeypatch.setattr("app.routers.auth.hash_password", lambda _password: "test-hash")

    def attempt(_index):
        with TestClient(app, client=("198.51.100.49", 12345)) as c:
            return c.post(
                "/api/auth/register",
                json={"email": "parallel-registration@example.com", "password": "secret123"},
            ).status_code

    with ThreadPoolExecutor(max_workers=8) as pool:
        statuses = list(pool.map(attempt, range(8)))
    assert statuses.count(202) == get_settings().registration_rate_limit_pair_max_attempts
    assert statuses.count(429) == 8 - get_settings().registration_rate_limit_pair_max_attempts


def test_cross_origin_authentication_writes_are_rejected(client):
    hostile = {"Origin": "https://attacker.example"}
    assert TestClient(app).post(
        "/api/auth/register",
        headers=hostile,
        json={"email": "origin@example.com", "password": "secret123"},
    ).status_code == 403
    assert TestClient(app).post(
        "/api/auth/login",
        headers=hostile,
        json={"email": "origin@example.com", "password": "secret123"},
    ).status_code == 403
    assert client.post("/api/lists", headers=hostile, json={"name": "blocked"}).status_code == 403


def test_fetch_metadata_blocks_cross_site_writes():
    response = TestClient(app).post(
        "/api/auth/register",
        headers={"Origin": "http://testserver", "Sec-Fetch-Site": "cross-site"},
        json={"email": "fetch-site@example.com", "password": "secret123"},
    )
    assert response.status_code == 403


def test_same_site_without_origin_is_rejected():
    response = TestClient(app).post(
        "/api/auth/register",
        headers={"Sec-Fetch-Site": "same-site"},
        json={"email": "sibling-origin@example.com", "password": "secret123"},
    )
    assert response.status_code == 403


def test_explicitly_trusted_cross_origin_is_allowed(monkeypatch):
    monkeypatch.setattr(
        "app.browser_security.get_settings",
        lambda: SimpleNamespace(cors_origins="https://frontend.example", is_production=False),
    )
    response = TestClient(app).post(
        "/api/auth/register",
        headers={"Origin": "https://frontend.example", "Sec-Fetch-Site": "cross-site"},
        json={"email": "trusted-origin@example.com", "password": "secret123"},
    )
    assert response.status_code == 202


def test_local_vite_origin_is_allowed_for_loopback_backend():
    response = TestClient(app, base_url="http://localhost:8000").post(
        "/api/auth/register",
        headers={"Origin": "http://localhost:5173", "Sec-Fetch-Site": "same-site"},
        json={"email": "vite-origin@example.com", "password": "secret123"},
    )
    assert response.status_code == 202


def test_expired_session_cleanup_preserves_active_sessions():
    client = make_user("cleanup@example.com")
    with SessionLocal.begin() as db:
        session = db.query(UserSession).filter_by(user_id=client.get("/api/auth/me").json()["user"]["id"]).one()
        session.expires_at = datetime.now(timezone.utc) - timedelta(seconds=1)
        db.add(UserSession(
            user_id=session.user_id,
            token_hash="f" * 64,
            csrf_token="active-csrf",
            expires_at=datetime.now(timezone.utc) + timedelta(days=1),
        ))
    assert cleanup_expired_sessions() == 1
    with SessionLocal() as db:
        assert db.query(UserSession).count() == 1


def test_successful_login_clears_pair_limiter_and_keeps_auth_contract():
    make_user("success-limit@example.com")
    c = TestClient(app, client=("198.51.100.24", 12345))
    wrong = {"email": "success-limit@example.com", "password": "wrong-password"}
    for _ in range(get_settings().login_rate_limit_pair_max_attempts - 1):
        assert c.post("/api/auth/login", json=wrong).status_code == 401

    valid = c.post(
        "/api/auth/login",
        json={"email": "SUCCESS-LIMIT@example.com", "password": "secret123"},
    )
    assert valid.status_code == 200
    assert valid.json()["user"]["email"] == "success-limit@example.com"
    assert valid.json()["csrf_token"]
    assert "httponly" in valid.headers["set-cookie"].lower()
    assert c.get("/api/auth/me").status_code == 200

    for _ in range(get_settings().login_rate_limit_pair_max_attempts):
        assert c.post("/api/auth/login", json=wrong).status_code == 401
    assert c.post("/api/auth/login", json=wrong).status_code == 429


@pytest.mark.parametrize("secret", [None, "", "   ", "change-me", " change-me "])
def test_production_settings_reject_missing_or_unsafe_secret(monkeypatch, secret):
    monkeypatch.delenv("SECRET_KEY", raising=False)
    monkeypatch.delenv("ENVIRONMENT", raising=False)
    values = {"environment": " Production ", "_env_file": None}
    if secret is not None:
        values["secret_key"] = secret
    with pytest.raises(ValidationError, match="SECRET_KEY must be set"):
        Settings(**values)


def test_production_settings_accept_secret_without_revealing_it():
    settings = Settings(
        environment="production",
        secret_key="example-production-secret",
        _env_file=None,
    )
    assert settings.secret_key.get_secret_value() == "example-production-secret"
    assert "example-production-secret" not in repr(settings)


@pytest.mark.parametrize("address", ["198.51.100.31", "2001:db8::31"])
def test_render_ip_source_accepts_valid_ipv4_and_ipv6(monkeypatch, address):
    monkeypatch.setattr("app.client_ip.get_settings", lambda: SimpleNamespace(client_ip_source="render"))
    c = TestClient(app, client=("10.0.0.8", 12345))
    response = c.post(
        "/api/auth/login",
        headers={"X-Forwarded-For": f"203.0.113.9, {address}"},
        json={"email": "ip-check@example.com", "password": "bad-password"},
    )
    assert response.status_code == 401
    expected_pair = _bucket_key("pair", f"{address}\0ip-check@example.com")
    with SessionLocal() as db:
        assert db.get(LoginRateLimit, expected_pair) is not None


def test_forged_leading_forwarded_address_cannot_change_limiter_ip(monkeypatch):
    make_user("spoof@example.com")
    monkeypatch.setattr("app.client_ip.get_settings", lambda: SimpleNamespace(client_ip_source="render"))
    c = TestClient(app, client=("10.0.0.8", 12345))
    actual_ip = "198.51.100.32"
    for forged_ip in ("203.0.113.99", "192.0.2.200", "2001:db8::99", "not-an-ip", ""):
        response = c.post(
            "/api/auth/login",
            headers={"X-Forwarded-For": f"{forged_ip}, {actual_ip}"},
            json={"email": "spoof@example.com", "password": "wrong-password"},
        )
        assert response.status_code == 401
    limited = c.post(
        "/api/auth/login",
        headers={"X-Forwarded-For": f"203.0.113.44, {actual_ip}"},
        json={"email": "spoof@example.com", "password": "wrong-password"},
    )
    assert limited.status_code == 429
    expected_pair = _bucket_key("pair", f"{actual_ip}\0spoof@example.com")
    with SessionLocal() as db:
        assert db.get(LoginRateLimit, expected_pair) is not None


def test_local_socket_source_ignores_forwarded_headers(monkeypatch):
    make_user("local-ip@example.com")
    monkeypatch.setattr("app.client_ip.get_settings", lambda: SimpleNamespace(client_ip_source="socket"))
    c = TestClient(app, client=("198.51.100.36", 12345))
    response = c.post(
        "/api/auth/login",
        headers={"X-Forwarded-For": "203.0.113.99"},
        json={"email": "local-ip@example.com", "password": "wrong-password"},
    )
    assert response.status_code == 401
    expected_pair = _bucket_key("pair", "198.51.100.36\0local-ip@example.com")
    with SessionLocal() as db:
        assert db.get(LoginRateLimit, expected_pair) is not None


@pytest.mark.parametrize("forwarded", [None, "203.0.113.3, not-an-ip", ""])
def test_invalid_render_forwarded_ip_is_rejected_without_socket_fallback(monkeypatch, forwarded):
    monkeypatch.setattr("app.client_ip.get_settings", lambda: SimpleNamespace(client_ip_source="render"))
    c = TestClient(app, client=("198.51.100.33", 12345))
    headers = {} if forwarded is None else {"X-Forwarded-For": forwarded}
    response = c.post(
        "/api/auth/login",
        headers=headers,
        json={"email": "invalid-ip@example.com", "password": "bad-password"},
    )
    assert response.status_code == 400
    with SessionLocal() as db:
        assert db.query(LoginRateLimit).count() == 0


def test_ip_rate_limit_applies_across_distinct_emails(monkeypatch):
    monkeypatch.setattr("app.routers.auth.burn_time", lambda _password: None)
    c = TestClient(app, client=("198.51.100.34", 12345))
    for index in range(get_settings().login_rate_limit_ip_max_attempts):
        response = c.post(
            "/api/auth/login",
            json={"email": f"spray-{index}@example.com", "password": "bad-password"},
        )
        assert response.status_code == 401
    limited = c.post(
        "/api/auth/login",
        json={"email": "spray-final@example.com", "password": "bad-password"},
    )
    assert limited.status_code == 429
    assert int(limited.headers["retry-after"]) > 0


def test_concurrent_login_attempts_cannot_exceed_pair_limit(monkeypatch):
    monkeypatch.setattr("app.routers.auth.burn_time", lambda _password: None)

    def attempt(_index):
        with TestClient(app, client=("198.51.100.35", 12345)) as c:
            return c.post(
                "/api/auth/login",
                json={"email": "parallel@example.com", "password": "bad-password"},
            ).status_code

    with ThreadPoolExecutor(max_workers=8) as pool:
        statuses = list(pool.map(attempt, range(8)))
    assert statuses.count(401) == get_settings().login_rate_limit_pair_max_attempts
    assert statuses.count(429) == 8 - get_settings().login_rate_limit_pair_max_attempts


def test_csrf_required_for_changes(client):
    token = client.headers.pop("X-CSRF-Token")
    assert client.post("/api/lists", json={"name": "Home"}).status_code == 403
    client.headers["X-CSRF-Token"] = "wrong"
    assert client.post("/api/lists", json={"name": "Home"}).status_code == 403
    client.headers["X-CSRF-Token"] = token
    assert client.post("/api/lists", json={"name": "Home"}).status_code == 201
    client.headers.pop("X-CSRF-Token")
    assert client.get("/api/lists").status_code == 200  # reads don't need it


# ---------- lists and tasks ----------
def test_full_list_and_task_flow(client):
    r = client.post("/api/lists", json={"name": "  School  "})
    assert r.status_code == 201 and r.json()["name"] == "School"
    lid = r.json()["id"]

    assert client.post("/api/lists", json={"name": "   "}).status_code == 422
    assert client.patch(f"/api/lists/{lid}", json={"name": "Uni"}).json()["name"] == "Uni"

    ids = [client.post(f"/api/lists/{lid}/tasks", json={"title": t}).json()["id"] for t in ("Read", "Write", "Code")]
    assert client.post(f"/api/lists/{lid}/tasks", json={"title": ""}).status_code == 422

    assert client.patch(f"/api/tasks/{ids[0]}", json={"is_completed": True}).json()["is_completed"] is True
    assert client.patch(f"/api/tasks/{ids[1]}", json={"title": "Write essay"}).json()["title"] == "Write essay"

    dash = client.get("/api/lists").json()
    assert (dash["total_tasks"], dash["completed_tasks"], dash["open_tasks"]) == (3, 1, 2)
    assert dash["lists"][0]["open_tasks"] == 2

    client.patch(f"/api/tasks/{ids[0]}", json={"is_completed": False})  # reopen
    assert client.get(f"/api/lists/{lid}").json()["open_tasks"] == 3

    assert client.delete(f"/api/tasks/{ids[2]}").status_code == 204
    assert client.get(f"/api/lists/{lid}").json()["open_tasks"] == 2
    assert len(client.get(f"/api/lists/{lid}/tasks").json()) == 2

    assert client.delete(f"/api/lists/{lid}").status_code == 204
    assert client.get("/api/lists").json()["lists"] == []
    assert client.patch(f"/api/tasks/{ids[0]}", json={"is_completed": True}).status_code == 404  # cascaded


# ---------- data isolation (the big one for judges) ----------
def test_users_cannot_touch_each_others_data():
    ama = make_user("ama@example.com")
    kojo = make_user("kojo@example.com")
    lid = ama.post("/api/lists", json={"name": "Private"}).json()["id"]
    tid = ama.post(f"/api/lists/{lid}/tasks", json={"title": "Secret"}).json()["id"]

    assert kojo.get("/api/lists").json()["lists"] == []
    assert kojo.get(f"/api/lists/{lid}").status_code == 404
    assert kojo.get(f"/api/lists/{lid}/tasks").status_code == 404
    assert kojo.post(f"/api/lists/{lid}/tasks", json={"title": "x"}).status_code == 404
    assert kojo.patch(f"/api/lists/{lid}", json={"name": "hacked"}).status_code == 404
    assert kojo.delete(f"/api/lists/{lid}").status_code == 404
    assert kojo.patch(f"/api/tasks/{tid}", json={"title": "hacked"}).status_code == 404
    assert kojo.delete(f"/api/tasks/{tid}").status_code == 404

    # Ama's data is untouched
    assert ama.get(f"/api/lists/{lid}").json()["name"] == "Private"
    assert ama.get(f"/api/lists/{lid}/tasks").json()[0]["title"] == "Secret"


def test_signed_out_cannot_read_anything():
    owner = make_user()
    lid = owner.post("/api/lists", json={"name": "Mine"}).json()["id"]
    anon = TestClient(app)
    for path in ("/api/lists", f"/api/lists/{lid}", f"/api/lists/{lid}/tasks", "/api/auth/me"):
        assert anon.get(path).status_code == 401
