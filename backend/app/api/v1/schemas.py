"""Request bodies for the v1 API. Responses are plain dicts built by the services."""

from typing import Any

from pydantic import BaseModel, Field


class ChatRequest(BaseModel):
    question: str = Field(min_length=2)
    conversation_id: str | None = None


class VoiceSessionRequest(BaseModel):
    voice: str | None = Field(default=None, max_length=20)
    conversation_id: str | None = Field(default=None, max_length=64)


class ScenarioRequest(BaseModel):
    scenario_type: str = Field(
        description="salary_delay | job_loss | emergency_expense | rent_increase | salary_increase | income_reduction | expense_increase | new_emi | major_purchase"
    )
    delay_days: int = Field(default=30, ge=0, le=180)
    expense_amount: str | None = Field(default=None, pattern=r"^\d{1,10}(\.\d{1,2})?$")
    change_pct: float | None = Field(default=None, ge=0, le=100)


class ScenarioCompareRequest(BaseModel):
    scenarios: list[ScenarioRequest] = Field(min_length=1, max_length=4)


class JobRequest(BaseModel):
    job_type: str = Field(description="anomaly_scan | risk_scan | subscription_scan | report")
    params: dict[str, Any] = Field(default_factory=dict)


class ReportRequest(BaseModel):
    report_type: str = "monthly"


class ImportCommitRequest(BaseModel):
    account_id: str | None = None
    records: list[dict[str, Any]] = Field(default_factory=list)
    filename: str | None = None
    kind: str | None = None


class AnomalyReviewRequest(BaseModel):
    status: str = Field(description="confirmed | dismissed | open")


class FeedbackCreateRequest(BaseModel):
    category: str = Field(description="bug | feature | data | account | billing | other")
    subject: str = Field(max_length=300)
    message: str = Field(max_length=8000)
    sentiment: int | None = Field(default=None, ge=1, le=5)
    allow_contact: bool = True
    page_context: str | None = Field(default=None, max_length=400)


class FeedbackReplyRequest(BaseModel):
    message: str = Field(max_length=8000)


class FeedbackRatingRequest(BaseModel):
    rating: int = Field(ge=1, le=5)


class AdminFeedbackReplyRequest(BaseModel):
    message: str = Field(max_length=8000)
    status: str | None = None


class AdminFeedbackUpdateRequest(BaseModel):
    status: str | None = None
    priority: str | None = None
