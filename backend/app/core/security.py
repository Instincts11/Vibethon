import base64
import hashlib
import hmac
import json
import time
from uuid import uuid4

from app.core.config import get_settings

TOKEN_TTL_SECONDS = 60 * 60 * 24 * 7
_PBKDF2_ROUNDS = 200_000


class TokenError(Exception):
    def __init__(self, message: str) -> None:
        super().__init__(message)
        self.message = message


def hash_password(password: str) -> str:
    salt = uuid4().hex
    digest = hashlib.pbkdf2_hmac("sha256", password.encode(), bytes.fromhex(salt), _PBKDF2_ROUNDS)
    return f"pbkdf2_sha256${_PBKDF2_ROUNDS}${salt}${digest.hex()}"


def verify_password(password: str, stored: str | None) -> bool:
    if not stored:
        return False
    try:
        algorithm, rounds, salt, digest = stored.split("$", 3)
        if algorithm != "pbkdf2_sha256":
            return False
        candidate = hashlib.pbkdf2_hmac("sha256", password.encode(), bytes.fromhex(salt), int(rounds))
    except (ValueError, TypeError):
        return False
    return hmac.compare_digest(candidate.hex(), digest)


#: Scope of the short-lived token handed to the voice agent. It may only ask the
#: copilot questions (see ``get_chat_user``); every other route refuses it.
VOICE_SCOPE = "voice"


def create_access_token(
    user_id: str, *, ttl_seconds: int = TOKEN_TTL_SECONDS, scope: str | None = None
) -> str:
    header = _b64({"alg": "HS256", "typ": "JWT"})
    claims: dict = {"sub": user_id, "exp": int(time.time()) + ttl_seconds}
    if scope:
        claims["scp"] = scope
    payload = _b64(claims)
    signature = _sign(f"{header}.{payload}")
    return f"{header}.{payload}.{signature}"


def decode_access_token(token: str) -> str:
    return decode_access_claims(token)["sub"]


def decode_access_claims(token: str) -> dict:
    """Verify signature and expiry; return the claims (``sub`` is guaranteed)."""
    try:
        header, payload, signature = token.split(".")
    except ValueError as exc:
        raise TokenError("Sign in required.") from exc
    expected = _sign(f"{header}.{payload}")
    if len(expected) != len(signature) or not hmac.compare_digest(expected, signature):
        raise TokenError("Sign in required.")
    try:
        claims = json.loads(_b64decode(payload))
    except (ValueError, json.JSONDecodeError) as exc:
        raise TokenError("Sign in required.") from exc
    if not isinstance(claims, dict) or claims.get("exp", 0) < time.time():
        raise TokenError("Session expired. Sign in again.")
    subject = claims.get("sub")
    if not isinstance(subject, str) or not subject:
        raise TokenError("Sign in required.")
    return claims


def _sign(message: str) -> str:
    secret = get_settings().secret_key.encode()
    digest = hmac.new(secret, message.encode(), hashlib.sha256).digest()
    return base64.urlsafe_b64encode(digest).rstrip(b"=").decode()


def _b64(value: dict) -> str:
    raw = json.dumps(value, separators=(",", ":")).encode()
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode()


def _b64decode(value: str) -> bytes:
    padding = "=" * (-len(value) % 4)
    return base64.urlsafe_b64decode(value + padding)
