"""Offline-first local authentication routes (/api/auth/*)."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, Field

from ..core.auth import is_valid_email
from ..db.repository import PrintonomiRepository, RepoError
from .deps import get_config, get_optional_user, get_repo

router = APIRouter(prefix="/api/auth", tags=["auth"])


class RegisterRequest(BaseModel):
    display_name: str = Field(..., min_length=1, max_length=80)
    email: str = Field(..., min_length=3, max_length=160)
    password: str = Field(..., min_length=8, max_length=128)


class LoginRequest(BaseModel):
    email: str = Field(..., min_length=3, max_length=160)
    password: str = Field(..., min_length=1, max_length=128)


@router.post("/register", status_code=201)
def register(
    body: RegisterRequest,
    request: Request,
    response: Response,
    repo: PrintonomiRepository = Depends(get_repo),
):
    if not is_valid_email(body.email):
        raise HTTPException(
            status_code=422,
            detail={"code": "INVALID_EMAIL", "message": "Please enter a valid email address."},
        )
    config = get_config(request)
    try:
        user, raw_token = repo.register_user(
            display_name=body.display_name,
            email=body.email,
            password=body.password,
            ttl_days=config.session_ttl_days,
        )
    except RepoError as exc:
        raise HTTPException(status_code=exc.status_code, detail={"code": exc.code, "message": exc.message}) from exc

    response.set_cookie(
        key=config.session_cookie_name,
        value=raw_token,
        httponly=True,
        samesite="lax",
        path="/",
        max_age=config.session_ttl_days * 86400,
    )
    return {"user": user}


@router.post("/login")
def login(
    body: LoginRequest,
    request: Request,
    response: Response,
    repo: PrintonomiRepository = Depends(get_repo),
):
    config = get_config(request)
    try:
        user, raw_token = repo.login_user(
            email=body.email,
            password=body.password,
            ttl_days=config.session_ttl_days,
        )
    except RepoError as exc:
        raise HTTPException(status_code=exc.status_code, detail={"code": exc.code, "message": exc.message}) from exc

    response.set_cookie(
        key=config.session_cookie_name,
        value=raw_token,
        httponly=True,
        samesite="lax",
        path="/",
        max_age=config.session_ttl_days * 86400,
    )
    return {"user": user}


@router.post("/logout")
def logout(
    request: Request,
    response: Response,
    repo: PrintonomiRepository = Depends(get_repo),
):
    config = get_config(request)
    raw_token = request.cookies.get(config.session_cookie_name)
    repo.logout_session(raw_token)
    response.delete_cookie(key=config.session_cookie_name, path="/")
    return {"ok": True}


@router.get("/me")
def me(user=Depends(get_optional_user)):
    return {"authenticated": user is not None, "user": user}
