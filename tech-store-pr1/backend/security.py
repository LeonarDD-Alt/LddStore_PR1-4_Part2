import os
import secrets
from pwdlib import PasswordHash

SECRET_KEY = os.getenv("SECRET_KEY", "dev-secret-change-in-env")
AUTH_TOKEN_TTL_SECONDS = int(os.getenv("AUTH_TOKEN_TTL_SECONDS", "86400"))

password_hasher = PasswordHash.recommended()
ACTIVE_SESSIONS: dict[str, int] = {}


def hash_password(password: str) -> str:
    return password_hasher.hash(password)


def verify_password(plain_password: str, password_hash: str) -> bool:
    return password_hasher.verify(plain_password, password_hash)


def create_session_token(user_id: int) -> str:
    token = secrets.token_urlsafe(32)
    ACTIVE_SESSIONS[token] = user_id
    return token


def get_user_id_by_token(token: str | None) -> int | None:
    if not token:
        return None
    return ACTIVE_SESSIONS.get(token)


def revoke_session_token(token: str | None) -> None:
    if token and token in ACTIVE_SESSIONS:
        del ACTIVE_SESSIONS[token]