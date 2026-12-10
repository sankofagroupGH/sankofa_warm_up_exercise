from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_session
from app.models import User, UserSession
from app.schemas import AuthOut, Credentials, RegisterIn, UserOut
from app.security import burn_time, clear_cookie, create_session, hash_password, verify_password

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post("/register", response_model=AuthOut, status_code=status.HTTP_201_CREATED)
def register(body: RegisterIn, response: Response, db: Session = Depends(get_db)):
    if db.query(User).filter(User.email == body.email).first():
        raise HTTPException(status.HTTP_409_CONFLICT, "An account with this email already exists")
    user = User(email=body.email, password_hash=hash_password(body.password))
    db.add(user)
    try:
        db.commit()
    except IntegrityError:  # two sign-ups racing for the same email
        db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, "An account with this email already exists")
    db.refresh(user)
    sess = create_session(db, user, response)
    return AuthOut(user=UserOut.model_validate(user), csrf_token=sess.csrf_token)


@router.post("/login", response_model=AuthOut)
def login(body: Credentials, response: Response, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == body.email).first()
    if user is None:
        burn_time(body.password)
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Incorrect email or password")
    if not verify_password(user.password_hash, body.password):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Incorrect email or password")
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
