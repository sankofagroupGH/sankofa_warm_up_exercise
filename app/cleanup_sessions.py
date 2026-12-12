"""Remove expired server-side sessions; suitable for a daily scheduled command."""

from datetime import datetime, timezone

from sqlalchemy import delete

from app.database import SessionLocal
from app.models import UserSession


def cleanup_expired_sessions() -> int:
    now = datetime.now(timezone.utc)
    with SessionLocal.begin() as db:
        result = db.execute(delete(UserSession).where(UserSession.expires_at <= now))
        return result.rowcount or 0


if __name__ == "__main__":
    print(f"Removed {cleanup_expired_sessions()} expired session(s).")
