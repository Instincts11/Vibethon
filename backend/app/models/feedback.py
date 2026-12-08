"""User ↔ admin feedback threads (support, bug reports, feature requests)."""

from datetime import datetime
from uuid import uuid4

from sqlalchemy import Boolean, DateTime, ForeignKey, Index, Integer, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.session import Base


class FeedbackThread(Base):
    __tablename__ = "feedback_threads"
    __table_args__ = (
        Index("ix_feedback_user_activity", "user_id", "last_activity_at"),
        Index("ix_feedback_status_activity", "status", "last_activity_at"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    category: Mapped[str] = mapped_column(String(24))
    subject: Mapped[str] = mapped_column(String(140))
    # open → in_review → resolved | closed (users can reopen by replying)
    status: Mapped[str] = mapped_column(String(16), default="open", index=True)
    priority: Mapped[str] = mapped_column(String(16), default="normal")
    # 1–5 "how is FinTwin working for you" pulse captured with the first message
    sentiment: Mapped[int | None] = mapped_column(Integer, nullable=True)
    # 1–5 rating of the support answer, given once the thread is resolved
    resolution_rating: Mapped[int | None] = mapped_column(Integer, nullable=True)
    allow_contact: Mapped[bool] = mapped_column(Boolean, default=True)
    page_context: Mapped[str | None] = mapped_column(String(200), nullable=True)
    client_info: Mapped[str | None] = mapped_column(String(300), nullable=True)
    moderation_flags: Mapped[str | None] = mapped_column(String(200), nullable=True)
    unread_for_user: Mapped[bool] = mapped_column(Boolean, default=False)
    unread_for_admin: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    last_activity_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    messages: Mapped[list["FeedbackMessage"]] = relationship(
        back_populates="thread", order_by="FeedbackMessage.created_at", cascade="all, delete-orphan"
    )


class FeedbackMessage(Base):
    __tablename__ = "feedback_messages"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    thread_id: Mapped[str] = mapped_column(ForeignKey("feedback_threads.id"), index=True)
    author_id: Mapped[str | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    author_role: Mapped[str] = mapped_column(String(8))  # "user" | "admin"
    body: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    thread: Mapped[FeedbackThread] = relationship(back_populates="messages")
