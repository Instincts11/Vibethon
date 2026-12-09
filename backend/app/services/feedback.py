"""Feedback & support threads between users and FinTwin admins.

Production concerns handled here:
- moderation: length limits, control-char stripping, link/spam heuristics,
  sensitive-data redaction (card numbers, PAN, Aadhaar, OTP/password lines)
- abuse limits: per-user hourly caps and duplicate-submission detection
- ownership: users only ever see their own threads; admins see all
- workflow: open → in_review → resolved | closed, unread flags on both sides
"""

from __future__ import annotations

import re
from datetime import UTC, datetime, timedelta

from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.core.config import get_settings
from app.models.feedback import FeedbackMessage, FeedbackThread
from app.models.user import User

CATEGORIES = ("bug", "feature", "data", "account", "billing", "other")
STATUSES = ("open", "in_review", "resolved", "closed")
PRIORITIES = ("low", "normal", "high", "urgent")

SUBJECT_MIN, SUBJECT_MAX = 4, 140
BODY_MIN, BODY_MAX = 10, 4000
REPLY_MIN = 2
MAX_LINKS = 3
DUPLICATE_WINDOW = timedelta(minutes=10)

_CONTROL = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")
_URL = re.compile(r"https?://|www\.", re.IGNORECASE)
_REPEAT = re.compile(r"(.)\1{14,}")
_CARD = re.compile(r"(?<!\d)(?:\d[ -]?){13,19}(?!\d)")
_AADHAAR = re.compile(r"(?<!\d)\d{4}[ -]?\d{4}[ -]?\d{4}(?!\d)")
_PAN = re.compile(r"\b[A-Z]{5}\d{4}[A-Z]\b")
_SECRET_LINE = re.compile(r"(?im)^.*\b(otp|password|passcode|cvv|upi pin|pin)\b\s*(is|:|=)\s*\S+.*$")
_ABUSIVE = re.compile(r"\b(idiot|stupid|scam(?:mer)?s?|f+u+c+k+\w*|shit\w*|bastard)\b", re.IGNORECASE)


def utcnow() -> datetime:
    return datetime.now(UTC)


def _iso(value: datetime | None) -> str | None:
    if value is None:
        return None
    if value.tzinfo is None:
        value = value.replace(tzinfo=UTC)
    return value.isoformat()


def is_admin(user: User) -> bool:
    return user.email.strip().lower() in get_settings().admin_email_set


def _luhn_ok(digits: str) -> bool:
    total, parity = 0, len(digits) % 2
    for index, char in enumerate(digits):
        number = int(char)
        if index % 2 == parity:
            number *= 2
            if number > 9:
                number -= 9
        total += number
    return total % 10 == 0


def _redact(text: str, flags: set[str]) -> str:
    def card(match: re.Match[str]) -> str:
        digits = re.sub(r"\D", "", match.group(0))
        if 13 <= len(digits) <= 19 and _luhn_ok(digits):
            flags.add("pii_redacted")
            return f"[card ending {digits[-4:]}]"
        return match.group(0)

    text = _CARD.sub(card, text)

    def aadhaar(match: re.Match[str]) -> str:
        flags.add("pii_redacted")
        return "[ID number redacted]"

    text = _AADHAAR.sub(aadhaar, text)
    if _PAN.search(text):
        flags.add("pii_redacted")
        text = _PAN.sub("[PAN redacted]", text)
    if _SECRET_LINE.search(text):
        flags.add("secret_redacted")
        text = _SECRET_LINE.sub("[a line containing a password/OTP was removed for your safety]", text)
    return text


def moderate(text: str, *, minimum: int, maximum: int, field: str) -> tuple[str, set[str]]:
    """Normalize and screen user-supplied text. Raises 422 for hard failures."""
    flags: set[str] = set()
    cleaned = _CONTROL.sub("", (text or "").replace("\r\n", "\n")).strip()
    cleaned = re.sub(r"\n{3,}", "\n\n", cleaned)
    cleaned = re.sub(r"[ \t]{2,}", " ", cleaned)
    if len(cleaned) < minimum:
        raise HTTPException(422, detail=f"{field} must be at least {minimum} characters.")
    if len(cleaned) > maximum:
        raise HTTPException(422, detail=f"{field} must be at most {maximum} characters.")
    if len(_URL.findall(cleaned)) > MAX_LINKS:
        raise HTTPException(422, detail=f"Please include at most {MAX_LINKS} links.")
    if _REPEAT.search(cleaned):
        raise HTTPException(
            422, detail=f"{field} looks like repeated characters. Please describe the issue in words."
        )
    letters = [char for char in cleaned if char.isalpha()]
    if len(letters) >= 40 and sum(char.isupper() for char in letters) / len(letters) > 0.8:
        flags.add("all_caps")
    if _ABUSIVE.search(cleaned):
        flags.add("abusive_language")
    cleaned = _redact(cleaned, flags)
    return cleaned, flags


def _merge_flags(existing: str | None, new: set[str]) -> str | None:
    merged = set(filter(None, (existing or "").split(","))) | new
    return ",".join(sorted(merged))[:200] or None


def _enforce_hourly(db: Session, user: User, *, threads: bool) -> None:
    settings = get_settings()
    since = utcnow() - timedelta(hours=1)
    if threads:
        count = db.scalar(
            select(func.count())
            .select_from(FeedbackThread)
            .where(FeedbackThread.user_id == user.id, FeedbackThread.created_at >= since)
        )
        limit, noun = settings.feedback_threads_per_hour, "new conversations"
    else:
        count = db.scalar(
            select(func.count())
            .select_from(FeedbackMessage)
            .where(FeedbackMessage.author_id == user.id, FeedbackMessage.created_at >= since)
        )
        limit, noun = settings.feedback_messages_per_hour, "messages"
    if (count or 0) >= limit:
        raise HTTPException(
            429,
            detail={
                "code": "feedback_rate_limited",
                "message": f"You've sent the maximum {noun} for this hour. Please try again later.",
            },
        )


def _reject_duplicate(db: Session, user: User, body: str) -> None:
    since = utcnow() - DUPLICATE_WINDOW
    recent = db.scalars(
        select(FeedbackMessage.body).where(
            FeedbackMessage.author_id == user.id, FeedbackMessage.created_at >= since
        )
    ).all()
    if any(item.strip().lower() == body.strip().lower() for item in recent):
        raise HTTPException(409, detail="You already sent this message a moment ago.")


def _summary(thread: FeedbackThread, *, viewer_admin: bool) -> dict:
    last = thread.messages[-1] if thread.messages else None
    payload = {
        "id": thread.id,
        "category": thread.category,
        "subject": thread.subject,
        "status": thread.status,
        "priority": thread.priority,
        "sentiment": thread.sentiment,
        "resolution_rating": thread.resolution_rating,
        "created_at": _iso(thread.created_at),
        "last_activity_at": _iso(thread.last_activity_at),
        "message_count": len(thread.messages),
        "last_message_preview": (last.body[:140] if last else ""),
        "last_author_role": last.author_role if last else None,
        "unread": thread.unread_for_admin if viewer_admin else thread.unread_for_user,
    }
    if viewer_admin:
        payload.update(
            {
                "moderation_flags": [flag for flag in (thread.moderation_flags or "").split(",") if flag],
                "allow_contact": thread.allow_contact,
                "page_context": thread.page_context,
                "client_info": thread.client_info,
            }
        )
    return payload


def _detail(db: Session, thread: FeedbackThread, *, viewer_admin: bool) -> dict:
    payload = _summary(thread, viewer_admin=viewer_admin)
    payload["messages"] = [
        {
            "id": message.id,
            "author_role": message.author_role,
            "author_name": "FinTwin team"
            if message.author_role == "admin"
            else "You"
            if not viewer_admin
            else None,
            "body": message.body,
            "created_at": _iso(message.created_at),
        }
        for message in thread.messages
    ]
    if viewer_admin:
        owner = db.get(User, thread.user_id)
        payload["user"] = {
            "id": thread.user_id,
            "name": owner.full_name if owner else "Unknown",
            "email": owner.email if owner else None,
        }
        for message in payload["messages"]:
            if message["author_role"] == "user":
                message["author_name"] = payload["user"]["name"]
    return payload


def _load(db: Session, thread_id: str) -> FeedbackThread:
    thread = db.scalar(
        select(FeedbackThread)
        .options(selectinload(FeedbackThread.messages))
        .where(FeedbackThread.id == thread_id)
    )
    if thread is None:
        raise HTTPException(404, detail="Conversation not found.")
    return thread


def _owned(db: Session, user: User, thread_id: str) -> FeedbackThread:
    thread = _load(db, thread_id)
    if thread.user_id != user.id:
        # Same response as "missing" so thread ids cannot be probed.
        raise HTTPException(404, detail="Conversation not found.")
    return thread


# ── user side ──────────────────────────────────────────────────────────────


def create_thread(
    db: Session,
    user: User,
    *,
    category: str,
    subject: str,
    body: str,
    sentiment: int | None,
    allow_contact: bool,
    page_context: str | None,
    client_info: str | None,
) -> dict:
    if category not in CATEGORIES:
        raise HTTPException(422, detail="Choose a valid topic.")
    if sentiment is not None and not 1 <= sentiment <= 5:
        raise HTTPException(422, detail="Rating must be between 1 and 5.")
    clean_subject, subject_flags = moderate(
        subject, minimum=SUBJECT_MIN, maximum=SUBJECT_MAX, field="Subject"
    )
    clean_body, body_flags = moderate(body, minimum=BODY_MIN, maximum=BODY_MAX, field="Message")
    _enforce_hourly(db, user, threads=True)
    _reject_duplicate(db, user, clean_body)

    now = utcnow()
    priority = (
        "high"
        if category in {"account", "billing"} or (sentiment is not None and sentiment <= 2)
        else "normal"
    )
    thread = FeedbackThread(
        user_id=user.id,
        category=category,
        subject=clean_subject.replace("\n", " "),
        sentiment=sentiment,
        allow_contact=allow_contact,
        priority=priority,
        page_context=(page_context or "")[:200] or None,
        client_info=(client_info or "")[:300] or None,
        moderation_flags=_merge_flags(None, subject_flags | body_flags),
        unread_for_admin=True,
        unread_for_user=False,
        created_at=now,
        last_activity_at=now,
    )
    thread.messages.append(
        FeedbackMessage(author_id=user.id, author_role="user", body=clean_body, created_at=now)
    )
    db.add(thread)
    db.flush()
    return _detail(db, thread, viewer_admin=False) | {
        "redacted": bool({"pii_redacted", "secret_redacted"} & (subject_flags | body_flags))
    }


def list_threads(db: Session, user: User) -> dict:
    threads = db.scalars(
        select(FeedbackThread)
        .options(selectinload(FeedbackThread.messages))
        .where(FeedbackThread.user_id == user.id)
        .order_by(FeedbackThread.last_activity_at.desc())
        .limit(100)
    ).all()
    items = [_summary(thread, viewer_admin=False) for thread in threads]
    return {"items": items, "unread": sum(1 for item in items if item["unread"])}


def get_thread(db: Session, user: User, thread_id: str) -> dict:
    thread = _owned(db, user, thread_id)
    if thread.unread_for_user:
        thread.unread_for_user = False
        db.flush()
    return _detail(db, thread, viewer_admin=False)


def user_reply(db: Session, user: User, thread_id: str, body: str) -> dict:
    thread = _owned(db, user, thread_id)
    if thread.status == "closed":
        raise HTTPException(409, detail="This conversation is closed. Start a new one and we'll pick it up.")
    clean_body, flags = moderate(body, minimum=REPLY_MIN, maximum=BODY_MAX, field="Message")
    _enforce_hourly(db, user, threads=False)
    _reject_duplicate(db, user, clean_body)
    now = utcnow()
    thread.messages.append(
        FeedbackMessage(author_id=user.id, author_role="user", body=clean_body, created_at=now)
    )
    if thread.status == "resolved":
        thread.status = "open"
        thread.resolution_rating = None
    thread.moderation_flags = _merge_flags(thread.moderation_flags, flags)
    thread.unread_for_admin = True
    thread.last_activity_at = now
    db.flush()
    return _detail(db, thread, viewer_admin=False) | {
        "redacted": bool({"pii_redacted", "secret_redacted"} & flags)
    }


def rate_resolution(db: Session, user: User, thread_id: str, rating: int) -> dict:
    thread = _owned(db, user, thread_id)
    if thread.status not in {"resolved", "closed"}:
        raise HTTPException(409, detail="You can rate the answer once the conversation is resolved.")
    if not 1 <= rating <= 5:
        raise HTTPException(422, detail="Rating must be between 1 and 5.")
    thread.resolution_rating = rating
    db.flush()
    return _detail(db, thread, viewer_admin=False)


def user_close(db: Session, user: User, thread_id: str) -> dict:
    thread = _owned(db, user, thread_id)
    if thread.status != "closed":
        thread.status = "resolved" if thread.status != "resolved" else thread.status
        thread.last_activity_at = utcnow()
        thread.unread_for_admin = True
    db.flush()
    return _detail(db, thread, viewer_admin=False)


# ── admin side ─────────────────────────────────────────────────────────────


def require_admin(user: User) -> None:
    if not is_admin(user):
        raise HTTPException(403, detail="Admin access required.")


def admin_list(db: Session, *, status: str | None, category: str | None, query: str | None) -> dict:
    stmt = (
        select(FeedbackThread)
        .options(selectinload(FeedbackThread.messages))
        .order_by(FeedbackThread.unread_for_admin.desc(), FeedbackThread.last_activity_at.desc())
    )
    if status and status in STATUSES:
        stmt = stmt.where(FeedbackThread.status == status)
    elif status == "active":
        stmt = stmt.where(FeedbackThread.status.in_(("open", "in_review")))
    if category and category in CATEGORIES:
        stmt = stmt.where(FeedbackThread.category == category)
    if query:
        stmt = stmt.where(FeedbackThread.subject.ilike(f"%{query.strip()[:80]}%"))
    threads = db.scalars(stmt.limit(200)).all()
    counts = dict(
        db.execute(select(FeedbackThread.status, func.count()).group_by(FeedbackThread.status)).all()
    )
    rated = db.scalars(
        select(FeedbackThread.resolution_rating).where(FeedbackThread.resolution_rating.is_not(None))
    ).all()
    items = []
    for thread in threads:
        summary = _summary(thread, viewer_admin=True)
        owner = db.get(User, thread.user_id)
        summary["user"] = {
            "name": owner.full_name if owner else "Unknown",
            "email": owner.email if owner else None,
        }
        items.append(summary)
    return {
        "items": items,
        "counts": {name: int(counts.get(name, 0)) for name in STATUSES},
        "unread": sum(1 for item in items if item["unread"]),
        "avg_resolution_rating": round(sum(rated) / len(rated), 2) if rated else None,
    }


def admin_get(db: Session, thread_id: str) -> dict:
    thread = _load(db, thread_id)
    if thread.unread_for_admin:
        thread.unread_for_admin = False
        db.flush()
    return _detail(db, thread, viewer_admin=True)


def admin_reply(db: Session, admin: User, thread_id: str, body: str, new_status: str | None) -> dict:
    thread = _load(db, thread_id)
    clean_body, _ = moderate(body, minimum=REPLY_MIN, maximum=BODY_MAX, field="Reply")
    now = utcnow()
    thread.messages.append(
        FeedbackMessage(author_id=admin.id, author_role="admin", body=clean_body, created_at=now)
    )
    if new_status in STATUSES:
        thread.status = new_status
    elif thread.status == "open":
        thread.status = "in_review"
    thread.unread_for_user = True
    thread.unread_for_admin = False
    thread.last_activity_at = now
    db.flush()
    return _detail(db, thread, viewer_admin=True)


def admin_update(db: Session, thread_id: str, *, status: str | None, priority: str | None) -> dict:
    thread = _load(db, thread_id)
    if status is not None:
        if status not in STATUSES:
            raise HTTPException(422, detail="Unknown status.")
        if status != thread.status:
            thread.status = status
            thread.unread_for_user = True
            thread.last_activity_at = utcnow()
    if priority is not None:
        if priority not in PRIORITIES:
            raise HTTPException(422, detail="Unknown priority.")
        thread.priority = priority
    db.flush()
    return _detail(db, thread, viewer_admin=True)
