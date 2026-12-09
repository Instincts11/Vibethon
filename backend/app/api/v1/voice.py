"""Voice configuration and LiveKit session tokens."""

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session

from app.api.v1.schemas import VoiceSessionRequest
from app.core import metrics
from app.core.config import get_settings
from app.core.dependencies import get_current_user
from app.database.session import get_db
from app.models.user import User
from app.services import voice as voice_service
from app.services.audit import write_audit

router = APIRouter()


@router.get("/voice/config")
def voice_config() -> dict:
    """Whether voice chat is available, and the voices the UI may offer."""
    return voice_service.voice_config(get_settings())


@router.post("/voice/session")
def voice_session(
    payload: VoiceSessionRequest,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict:
    """Mint a LiveKit token for a private room with the FinTwin voice agent dispatched."""
    try:
        session = voice_service.create_voice_session(
            get_settings(), user, voice=payload.voice, conversation_id=payload.conversation_id
        )
    except voice_service.VoiceNotConfigured as exc:
        raise HTTPException(
            status_code=503, detail={"code": "voice_not_configured", "message": str(exc)}
        ) from exc
    metrics.inc("fintwin_voice_sessions_total", {"voice": session.voice})
    write_audit(
        db,
        action="voice.session_start",
        resource_type="voice_session",
        resource_id=session.room_name,
        user_id=user.id,
        metadata={"voice": session.voice},
        request_id=getattr(request.state, "request_id", None),
        commit=True,
    )
    return session.as_dict()
