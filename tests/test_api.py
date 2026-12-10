from fastapi.testclient import TestClient

from app.main import app
from tests.conftest import make_user


# ---------- authentication ----------
def test_register_login_me_logout():
    c = TestClient(app)
    r = c.post("/api/auth/register", json={"email": "Kofi@Example.com ", "password": "secret123"})
    assert r.status_code == 201
    body = r.json()
    assert body["user"]["email"] == "kofi@example.com"
    assert "password" not in str(body) and "hash" not in str(body)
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
    assert c.post("/api/auth/register", json={"email": "DUP@example.com", "password": "secret123"}).status_code == 409
    assert c.post("/api/auth/register", json={"email": "", "password": ""}).status_code == 422
    assert c.post("/api/auth/register", json={"email": "not-an-email", "password": "secret123"}).status_code == 422
    assert c.post("/api/auth/register", json={"email": "a@example.com", "password": "short"}).status_code == 422


def test_bad_login_same_message():
    make_user("x@example.com")
    c = TestClient(app)
    wrong_pw = c.post("/api/auth/login", json={"email": "x@example.com", "password": "nope-nope"})
    no_user = c.post("/api/auth/login", json={"email": "ghost@example.com", "password": "nope-nope"})
    assert wrong_pw.status_code == no_user.status_code == 401
    assert wrong_pw.json() == no_user.json()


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
