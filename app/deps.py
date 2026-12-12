import secrets

from fastapi import Cookie, Depends, Header, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.browser_security import validate_browser_request
from app.database import get_db
from app.models import TaskList, User, UserSession
from app.security import SESSION_COOKIE, find_session

UNSAFE_METHODS = {"POST", "PUT", "PATCH", "DELETE"}


def get_current_session(
    request: Request,
    db: Session = Depends(get_db),
    token: str | None = Cookie(default=None, alias=SESSION_COOKIE),
    csrf: str | None = Header(default=None, alias="X-CSRF-Token"),
) -> UserSession:
    sess = find_session(db, token)
    if sess is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Not signed in")
    # CSRF: every state-changing request must echo the session's CSRF token in a header.
    # A cross-site form can send the cookie but cannot read or set this header.
    if request.method in UNSAFE_METHODS:
        validate_browser_request(request)
        if not csrf or not secrets.compare_digest(csrf, sess.csrf_token):
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Missing or invalid CSRF token")
    return sess


def get_current_user(sess: UserSession = Depends(get_current_session)) -> User:
    return sess.user


def get_owned_list(list_id: int, db: Session, user: User) -> TaskList:
    """Ownership comes from the server-side session, never from the request body.
    Someone else's list returns 404, so IDs don't leak whether they exist."""
    tl = db.query(TaskList).filter(TaskList.id == list_id, TaskList.user_id == user.id).first()
    if tl is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "List not found")
    return tl
