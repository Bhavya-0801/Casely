from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from .. import audit, serialize
from ..config import get_settings
from ..db import get_db
from ..models import AuditEntry, AuthSession, User
from ..security import check_login, current_user, end_session, hash_password, limit, sha256, start_session, verify_password, COOKIE
from ..seed import create_sample_case

router = APIRouter(prefix="/api/auth", tags=["auth"])
settings = get_settings()

COMMON = {"password", "password1", "password123", "1234567890", "qwertyuiop", "casely123", "letmein123", "iloveyou12"}


def _check_password(pw: str) -> None:
    if len(pw) < 10:
        raise HTTPException(422, "Use at least 10 characters.")
    if pw.lower() in COMMON or len(set(pw)) < 5:
        raise HTTPException(422, "That password is too easy to guess.")


class RegisterIn(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    email: EmailStr
    password: str = Field(max_length=200)


class LoginIn(BaseModel):
    email: EmailStr
    password: str = Field(max_length=200)


@router.post("/register", status_code=201)
def register(body: RegisterIn, request: Request, response: Response, db: Session = Depends(get_db)):
    if not settings.allow_registration:
        raise HTTPException(403, "Registration is closed on this workspace.")
    limit(request, "register", 5, 3600)
    _check_password(body.password)
    email = body.email.lower().strip()
    if db.scalar(select(User).where(User.email == email)):
        raise HTTPException(409, "An account with this email already exists. Sign in instead.")
    user = User(email=email, name=body.name.strip(), password_hash=hash_password(body.password))
    db.add(user)
    db.flush()
    case = create_sample_case(db, user)
    db.commit()
    audit.record(db, action="account.created", user=user)
    audit.record(db, action="case.created", target=f"{case.ref} · {case.title} (sample)", case_id=case.id, user=user)
    start_session(db, user, request, response)
    return {"user": serialize.user(user)}


@router.post("/login")
def login(body: LoginIn, request: Request, response: Response, db: Session = Depends(get_db)):
    email = body.email.lower().strip()
    limit(request, "login-ip", 20, 900)
    limit(request, "login-email", 8, 900, extra=email)
    user = db.scalar(select(User).where(User.email == email))
    if not check_login(user, body.password):
        raise HTTPException(401, "Email or password is incorrect.")
    start_session(db, user, request, response)
    audit.record(db, action="signed_in", user=user)
    return {"user": serialize.user(user)}


@router.post("/logout")
def logout(request: Request, response: Response, db: Session = Depends(get_db)):
    end_session(db, request, response)
    return {"ok": True}


@router.get("/me")
def me(user: User = Depends(current_user)):
    return {"user": serialize.user(user)}


class ProfileIn(BaseModel):
    name: str = Field(min_length=1, max_length=120)


@router.patch("/me")
def update_me(body: ProfileIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    user.name = body.name.strip()
    db.commit()
    return {"user": serialize.user(user)}


class PasswordIn(BaseModel):
    current: str = Field(max_length=200)
    new: str = Field(max_length=200)


@router.post("/password")
def change_password(body: PasswordIn, request: Request, user: User = Depends(current_user), db: Session = Depends(get_db)):
    limit(request, "password", 10, 900, extra=user.id)
    if not verify_password(user.password_hash, body.current):
        raise HTTPException(401, "Current password is incorrect.")
    _check_password(body.new)
    user.password_hash = hash_password(body.new)
    # Sign out every other browser.
    token_hash = sha256(request.cookies.get(COOKIE, ""))
    db.execute(delete(AuthSession).where(AuthSession.user_id == user.id, AuthSession.token_hash != token_hash))
    db.commit()
    audit.record(db, action="password.changed", user=user)
    return {"ok": True}


@router.get("/sessions")
def sessions(request: Request, user: User = Depends(current_user), db: Session = Depends(get_db)):
    mine = sha256(request.cookies.get(COOKIE, ""))
    rows = db.scalars(select(AuthSession).where(AuthSession.user_id == user.id).order_by(AuthSession.created_at.desc())).all()
    return {
        "sessions": [
            {"id": s.id, "created_at": serialize.iso(s.created_at), "user_agent": s.user_agent, "current": s.token_hash == mine}
            for s in rows
        ]
    }


@router.post("/logout-others")
def logout_others(request: Request, user: User = Depends(current_user), db: Session = Depends(get_db)):
    mine = sha256(request.cookies.get(COOKIE, ""))
    n = db.execute(delete(AuthSession).where(AuthSession.user_id == user.id, AuthSession.token_hash != mine)).rowcount
    db.commit()
    return {"signed_out": n}


class DeleteIn(BaseModel):
    password: str = Field(max_length=200)


@router.post("/delete-account")
def delete_account(body: DeleteIn, request: Request, response: Response, user: User = Depends(current_user), db: Session = Depends(get_db)):
    limit(request, "delete", 5, 900, extra=user.id)
    if not verify_password(user.password_hash, body.password):
        raise HTTPException(401, "Password is incorrect.")
    db.execute(delete(AuditEntry).where(AuditEntry.user_id == user.id, AuditEntry.case_id.is_(None)))
    db.delete(user)
    db.commit()
    response.delete_cookie(COOKIE, path="/")
    return {"ok": True}


@router.get("/activity")
def account_activity(user: User = Depends(current_user), db: Session = Depends(get_db)):
    chain = f"user:{user.id}"
    rows = db.scalars(select(AuditEntry).where(AuditEntry.chain == chain).order_by(AuditEntry.id.desc()).limit(100)).all()
    total = db.scalar(select(func.count()).select_from(AuditEntry).where(AuditEntry.chain == chain))
    return {"entries": [serialize.audit(a) for a in rows], "total": total, "verification": audit.verify(db, chain)}
