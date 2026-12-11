from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.browser_security import validate_browser_request
from app.client_ip import get_client_ip
from app.database import get_db
from app.deps import get_current_session
from app.login_rate_limit import clear_login_pair, record_login_attempt, record_registration_attempt
from app.models import User, UserSession
from app.schemas import AuthOut, Credentials, RegisterIn, RegistrationOut, UserOut
from app.security import burn_time, clear_cookie, create_session, hash_password, verify_password

router = APIRouter(prefix="/api/auth", tags=["auth"])
REGISTRATION_MESSAGE = "If this address can be registered, you can sign in now. If you already have an account, log in instead."


@router.post("/register", response_model=RegistrationOut, status_code=status.HTTP_202_ACCEPTED)
def register(body: RegisterIn, request: Request, db: Session = Depends(get_db)):
    validate_browser_request(request)
    client_ip = get_client_ip(request)
    retry_after = record_registration_attempt(db, client_ip, body.email)
    if retry_after is not None:
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS,
            "Too many registration attempts. Please try again later.",
            headers={"Retry-After": str(retry_after)},
        )

    # Hash before checking the unique email so duplicate and new addresses take
    # comparable password-hashing work. The response intentionally stays identical.
    password_hash = hash_password(body.password)
    if db.query(User).filter(User.email == body.email).first():
        return RegistrationOut(message=REGISTRATION_MESSAGE)
    user = User(email=body.email, password_hash=password_hash)
    db.add(user)
    try:
        db.commit()
    except IntegrityError:  # two sign-ups racing for the same email
        db.rollback()
    return RegistrationOut(message=REGISTRATION_MESSAGE)


@router.post("/login", response_model=AuthOut)
def login(body: Credentials, request: Request, response: Response, db: Session = Depends(get_db)):
    validate_browser_request(request)
    client_ip = get_client_ip(request)
    retry_after = record_login_attempt(db, client_ip, body.email)
    if retry_after is not None:
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS,
            "Too many login attempts. Please try again later.",
            headers={"Retry-After": str(retry_after)},
        )

    user = db.query(User).filter(User.email == body.email).first()
    if user is None:
        burn_time(body.password)
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Incorrect email or password")
    if not verify_password(user.password_hash, body.password):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Incorrect email or password")
    clear_login_pair(db, client_ip, body.email)
    sess = create_session(db, user, response)
    return AuthOut(user=UserOut.model_validate(user), csrf_token=sess.csrf_token)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(sess: UserSession = Depends(get_current_session), db: Session = Depends(get_db)):
    db.delete(sess)
    db.commit()
    resp = Response(status_code=status.HTTP_204_NO_CONTENT)
    clear_cookie(resp)
    return resp


@router.get("/me", response_model=AuthOut)
def me(sess: UserSession = Depends(get_current_session)):
    return AuthOut(user=UserOut.model_validate(sess.user), csrf_token=sess.csrf_token)
