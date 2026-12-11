"""Database-backed, multi-worker login throttling."""

from hashlib import sha256
import hmac
import math
import time

from sqlalchemy import case, delete
from sqlalchemy.dialects.postgresql import insert as postgres_insert
from sqlalchemy.dialects.sqlite import insert as sqlite_insert
from sqlalchemy.orm import Session

from app.config import get_settings
from app.models import LoginRateLimit


def _now() -> int:
    return int(time.time())


def _bucket_key(kind: str, value: str, scope: str = "login") -> str:
    secret = get_settings().secret_key.get_secret_value().encode("utf-8")
    message = f"daymark-{scope}-v1:{kind}:{value}".encode("utf-8")
    return hmac.new(secret, message, sha256).hexdigest()


def _increment_bucket(db: Session, key: str, now: int, window_seconds: int) -> tuple[int, int]:
    """Atomically start/reset a fixed window or increment its counter."""
    dialect = db.get_bind().dialect.name
    if dialect == "sqlite":
        insert = sqlite_insert
    elif dialect == "postgresql":
        insert = postgres_insert
    else:
        raise RuntimeError(f"Login rate limiting does not support database dialect {dialect!r}")

    expired = LoginRateLimit.window_started_at <= now - window_seconds
    statement = insert(LoginRateLimit).values(
        bucket_key=key,
        attempt_count=1,
        window_started_at=now,
        expires_at=now + window_seconds,
    )
    statement = statement.on_conflict_do_update(
        index_elements=[LoginRateLimit.bucket_key],
        set_={
            "attempt_count": case((expired, 1), else_=LoginRateLimit.attempt_count + 1),
            "window_started_at": case((expired, now), else_=LoginRateLimit.window_started_at),
            "expires_at": case((expired, now + window_seconds), else_=LoginRateLimit.expires_at),
        },
    ).returning(LoginRateLimit.attempt_count, LoginRateLimit.expires_at)
    count, expires_at = db.execute(statement).one()
    return count, expires_at


def record_login_attempt(db: Session, client_ip: str, normalized_email: str) -> int | None:
    """Return Retry-After seconds when a pair or IP bucket exceeds its limit."""
    settings = get_settings()
    now = _now()
    window = settings.login_rate_limit_window_seconds

    pair_key = _bucket_key("pair", f"{client_ip}\0{normalized_email.strip().lower()}")
    ip_key = _bucket_key("ip", client_ip)
    return _record_buckets(
        db,
        [(pair_key, settings.login_rate_limit_pair_max_attempts),
         (ip_key, settings.login_rate_limit_ip_max_attempts)],
        now,
        window,
    )


def record_registration_attempt(db: Session, client_ip: str, normalized_email: str) -> int | None:
    """Limit registration by IP and IP/email pair without globally locking an email."""
    settings = get_settings()
    now = _now()
    window = settings.registration_rate_limit_window_seconds
    email = normalized_email.strip().lower()
    ip_key = _bucket_key("ip", client_ip, scope="registration")
    pair_key = _bucket_key("email-ip", f"{client_ip}\0{email}", scope="registration")
    return _record_buckets(
        db,
        [(ip_key, settings.registration_rate_limit_ip_max_attempts),
         (pair_key, settings.registration_rate_limit_pair_max_attempts)],
        now,
        window,
    )


def _record_buckets(
    db: Session,
    bucket_limits: list[tuple[str, int]],
    now: int,
    window_seconds: int,
) -> int | None:
    # Prune expired login and registration buckets on auth attempts, not on every API request.
    db.execute(delete(LoginRateLimit).where(LoginRateLimit.expires_at <= now))
    results = [
        (*_increment_bucket(db, key, now, window_seconds), limit)
        for key, limit in bucket_limits
    ]
    db.commit()
    retry_after = [expires_at - now for _count, expires_at, limit in results if _count > limit]
    return max(1, math.ceil(max(retry_after))) if retry_after else None


def clear_login_pair(db: Session, client_ip: str, normalized_email: str) -> None:
    """A successful login clears only its IP/email bucket, not the shared IP bucket."""
    key = _bucket_key("pair", f"{client_ip}\0{normalized_email.strip().lower()}")
    db.execute(delete(LoginRateLimit).where(LoginRateLimit.bucket_key == key))
    db.commit()
