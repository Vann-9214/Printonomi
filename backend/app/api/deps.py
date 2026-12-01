"""Shared FastAPI dependency helpers."""

from __future__ import annotations

from typing import Any

from fastapi import HTTPException, Request

from ..config import AppConfig
from ..db.repository import PrintonomiRepository
from .ws import LiveConnectionHub


def get_config(request: Request) -> AppConfig:
    return request.app.state.config


def get_repo(request: Request) -> PrintonomiRepository:
    return request.app.state.repo


def get_ws_hub(request: Request) -> LiveConnectionHub:
    return request.app.state.ws_hub


def get_optional_user(request: Request) -> dict[str, Any] | None:
    config = get_config(request)
    repo = get_repo(request)
    raw_token = request.cookies.get(config.session_cookie_name)
    return repo.get_user_by_session_token(raw_token)


def require_authenticated_user(request: Request) -> dict[str, Any]:
    user = get_optional_user(request)
    if not user:
        raise HTTPException(status_code=401, detail={"code": "UNAUTHENTICATED", "message": "Sign in required."})
    return user


def require_operator_user(request: Request) -> dict[str, Any]:
    user = require_authenticated_user(request)
    if user.get("role") != "operator":
        raise HTTPException(
            status_code=403,
            detail={"code": "OPERATOR_REQUIRED", "message": "Operator permissions are required."},
        )
    return user
