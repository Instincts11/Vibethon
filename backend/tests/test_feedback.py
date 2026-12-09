"""Feedback & support: ownership, moderation, abuse limits, admin workflow.

Runs against an isolated in-memory database so the dev database is untouched.
"""

from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import joinedload, sessionmaker
from sqlalchemy.pool import StaticPool

import app.models
from app.core.config import get_settings
from app.core.dependencies import get_current_user
from app.core.rate_limit import limiter
from app.database.session import Base, get_db
from app.main import app
from app.models.user import User

engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
TestingSession = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)

USERS = {
    "alice": {
        "id": "u-alice",
        "external_id": "ext-alice",
        "email": "alice@example.com",
        "full_name": "Alice A",
    },
    "bob": {"id": "u-bob", "external_id": "ext-bob", "email": "bob@example.com", "full_name": "Bob B"},
    "admin": {
        "id": "u-admin",
        "external_id": "ext-admin",
        "email": "support@example.com",
        "full_name": "Support",
    },
}
_current = {"name": "alice"}


def _db() -> Iterator:
    db = TestingSession()
    try:
        yield db
    finally:
        db.close()


def _user() -> User:
    db = TestingSession()
    try:
        return db.get(User, USERS[_current["name"]]["id"], options=[joinedload(User.preferences)])
    finally:
        db.close()


@pytest.fixture(autouse=True)
def isolated(monkeypatch: pytest.MonkeyPatch) -> Iterator[TestClient]:
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    with TestingSession() as db:
        db.add_all(User(**data) for data in USERS.values())
        db.commit()
    monkeypatch.setattr(get_settings(), "admin_emails", "support@example.com")
    app.dependency_overrides[get_db] = _db
    app.dependency_overrides[get_current_user] = _user
    limiter._events.clear()
    _current["name"] = "alice"
    yield TestClient(app)
    app.dependency_overrides.clear()
    limiter._events.clear()


def as_user(name: str) -> None:
    _current["name"] = name


def new_thread(client: TestClient, **overrides) -> dict:
    body = {
        "category": "bug",
        "subject": "Chart does not load",
        "message": "The cash flow chart stays blank on the simulations page.",
        "sentiment": 3,
        "page_context": "/dashboard/simulations",
    } | overrides
    response = client.post("/api/v1/feedback", json=body)
    assert response.status_code == 201, response.text
    return response.json()


def test_user_creates_and_lists_own_thread(isolated: TestClient) -> None:
    created = new_thread(isolated)
    assert created["status"] == "open"
    assert created["messages"][0]["author_role"] == "user"
    listed = isolated.get("/api/v1/feedback").json()
    assert [item["id"] for item in listed["items"]] == [created["id"]]


def test_threads_are_private_to_their_owner(isolated: TestClient) -> None:
    created = new_thread(isolated)
    as_user("bob")
    assert isolated.get(f"/api/v1/feedback/{created['id']}").status_code == 404
    assert (
        isolated.post(f"/api/v1/feedback/{created['id']}/messages", json={"message": "hi there"}).status_code
        == 404
    )
    assert isolated.get("/api/v1/feedback").json()["items"] == []


def test_moderation_rejects_short_spam_and_link_floods(isolated: TestClient) -> None:
    base = {"category": "bug", "subject": "Broken"}
    assert isolated.post("/api/v1/feedback", json=base | {"message": "short"}).status_code == 422
    assert isolated.post("/api/v1/feedback", json=base | {"message": "a" * 40}).status_code == 422
    links = " ".join(f"https://spam{i}.example" for i in range(5))
    assert isolated.post("/api/v1/feedback", json=base | {"message": f"see {links}"}).status_code == 422
    assert (
        isolated.post(
            "/api/v1/feedback", json=base | {"category": "nope", "message": "valid message here"}
        ).status_code
        == 422
    )


def test_sensitive_data_is_redacted(isolated: TestClient) -> None:
    created = new_thread(
        isolated,
        message="My card 4111 1111 1111 1111 was charged twice.\nOTP is 482913\nPAN ABCDE1234F",
    )
    body = created["messages"][0]["body"]
    assert "4111 1111 1111 1111" not in body and "[card ending 1111]" in body
    assert "482913" not in body
    assert "ABCDE1234F" not in body
    assert created["redacted"] is True


def test_duplicate_and_hourly_limits(isolated: TestClient) -> None:
    new_thread(isolated)
    dup = isolated.post(
        "/api/v1/feedback",
        json={
            "category": "bug",
            "subject": "Again",
            "message": "The cash flow chart stays blank on the simulations page.",
        },
    )
    assert dup.status_code == 409
    for index in range(4):
        new_thread(isolated, message=f"Distinct report number {index} with enough detail.")
    limited = isolated.post(
        "/api/v1/feedback",
        json={"category": "bug", "subject": "One more", "message": "Yet another distinct report text."},
    )
    assert limited.status_code == 429
    assert limited.json()["error"]["code"] == "feedback_rate_limited"


def test_admin_workflow_and_unread_flags(isolated: TestClient) -> None:
    created = new_thread(isolated)
    assert isolated.get("/api/v1/admin/feedback").status_code == 403

    as_user("admin")
    inbox = isolated.get("/api/v1/admin/feedback").json()
    assert inbox["unread"] == 1 and inbox["items"][0]["user"]["email"] == "alice@example.com"
    reply = isolated.post(
        f"/api/v1/admin/feedback/{created['id']}/messages",
        json={"message": "Thanks, fixed in the next release."},
    ).json()
    assert reply["status"] == "in_review"
    resolved = isolated.patch(
        f"/api/v1/admin/feedback/{created['id']}", json={"status": "resolved", "priority": "high"}
    ).json()
    assert resolved["status"] == "resolved" and resolved["priority"] == "high"

    as_user("alice")
    mine = isolated.get("/api/v1/feedback").json()
    assert mine["unread"] == 1
    detail = isolated.get(f"/api/v1/feedback/{created['id']}").json()
    assert detail["messages"][-1]["author_name"] == "FinTwin team"
    assert isolated.get("/api/v1/feedback").json()["unread"] == 0
    rated = isolated.post(f"/api/v1/feedback/{created['id']}/rating", json={"rating": 5}).json()
    assert rated["resolution_rating"] == 5
    reopened = isolated.post(
        f"/api/v1/feedback/{created['id']}/messages", json={"message": "It broke again"}
    ).json()
    assert reopened["status"] == "open" and reopened["resolution_rating"] is None


def test_closed_threads_reject_replies(isolated: TestClient) -> None:
    created = new_thread(isolated)
    as_user("admin")
    isolated.patch(f"/api/v1/admin/feedback/{created['id']}", json={"status": "closed"})
    as_user("alice")
    assert (
        isolated.post(
            f"/api/v1/feedback/{created['id']}/messages", json={"message": "hello again"}
        ).status_code
        == 409
    )


def test_me_reports_admin_flag(isolated: TestClient) -> None:
    assert isolated.get("/api/v1/users/me").json()["is_admin"] is False
    as_user("admin")
    assert isolated.get("/api/v1/users/me").json()["is_admin"] is True
