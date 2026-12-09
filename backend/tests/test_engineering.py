"""Platform engineering & intelligence: rate limits, idempotency, locking,
audit immutability, resilience, LLM validation, detectors, jobs, access control.

Isolated in-memory database; the dev database is never touched.
"""

from __future__ import annotations

import json
from collections.abc import Iterator
from datetime import date, timedelta
from decimal import Decimal

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import joinedload, sessionmaker
from sqlalchemy.orm.exc import StaleDataError
from sqlalchemy.pool import StaticPool

import app.models
from app.core import login_guard, metrics
from app.core.config import get_settings
from app.core.dependencies import get_current_user
from app.core.rate_limit import limiter
from app.core.resilience import CircuitBreaker, CircuitOpenError, backoff_delay, retry_call
from app.database.session import Base, get_db
from app.main import app
from app.models.enums import AccountType, TransactionType
from app.models.finance import FinancialAccount, Merchant, Transaction
from app.models.platform import AuditEvent, AuditImmutableError, JobRecord
from app.models.user import User
from app.services import copilot_ai, jobs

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
    "admin": {"id": "u-admin", "external_id": "ext-admin", "email": "ops@example.com", "full_name": "Ops"},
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
def client(monkeypatch: pytest.MonkeyPatch) -> Iterator[TestClient]:
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    with TestingSession() as db:
        db.add_all(User(**data) for data in USERS.values())
        db.commit()
    monkeypatch.setattr(get_settings(), "admin_emails", "ops@example.com")
    app.dependency_overrides[get_db] = _db
    app.dependency_overrides[get_current_user] = _user
    limiter.reset()
    login_guard.reset()
    _current["name"] = "alice"
    yield TestClient(app)
    app.dependency_overrides.clear()
    limiter.reset()
    login_guard.reset()


def as_user(name: str) -> None:
    _current["name"] = name


def seed_ledger(user_id: str, rows: list[tuple[date, str, str]], *, balance: str = "100000") -> str:
    """rows: (date, merchant, debit amount). Returns the account id."""
    with TestingSession() as db:
        account = FinancialAccount(
            user_id=user_id,
            name="Savings",
            account_type=AccountType.savings,
            current_balance=Decimal(balance),
        )
        db.add(account)
        db.flush()
        merchants: dict[str, Merchant] = {}
        for when, name, amount in rows:
            merchant = merchants.get(name)
            if merchant is None:
                merchant = Merchant(user_id=user_id, canonical_name=name)
                db.add(merchant)
                db.flush()
                merchants[name] = merchant
            value = Decimal(amount)
            db.add(
                Transaction(
                    user_id=user_id,
                    account_id=account.id,
                    txn_date=when,
                    description=f"{name.upper()} PAYMENT",
                    original_description=f"{name.upper()} PAYMENT",
                    merchant_id=merchant.id,
                    debit=value,
                    credit=Decimal("0"),
                    signed_amount=-value,
                    transaction_type=TransactionType.debit,
                )
            )
        db.commit()
        return account.id


def typical_month(user_id: str, *, spike: str | None = None) -> str:
    start = date(2026, 6, 1)
    rows: list[tuple[date, str, str]] = []
    for month in range(6):
        base = start + timedelta(days=30 * month)
        rows += [
            (base + timedelta(days=2), "Netflix", "649" if month < 5 else "799"),
            (base + timedelta(days=4), "BigBasket", str(1800 + month * 40)),
            (base + timedelta(days=9), "Swiggy", str(420 + month * 15)),
            (base + timedelta(days=15), "Uber", str(260 + month * 10)),
            (base + timedelta(days=21), "BigBasket", str(1900 + month * 30)),
        ]
    if spike:
        rows.append((date(2026, 11, 20), "Electronics Store", spike))
    return seed_ledger(user_id, rows)


# ── Rate limiting & brute force ────────────────────────────────────────────


def test_rate_limit_returns_429_with_retry_after(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(get_settings(), "rate_limit_general", 3)
    codes = [client.get("/api/v1/health").status_code for _ in range(5)]
    assert codes[:3] == [200, 200, 200]
    assert codes[3] == 429
    blocked = client.get("/api/v1/health")
    assert blocked.headers["Retry-After"].isdigit()
    assert blocked.json()["error"]["code"] == "rate_limited"


def test_auth_bucket_is_separate_from_general(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(get_settings(), "rate_limit_general", 1)
    assert client.get("/api/v1/health").status_code == 200
    assert client.get("/api/v1/health").status_code == 429
    # auth endpoints have their own budget
    assert (
        client.post("/api/v1/auth/login", json={"email": "x@example.com", "password": "nope"}).status_code
        == 401
    )


def test_login_lockout_after_repeated_failures(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(get_settings(), "login_max_failures", 3)
    body = {"email": "alice@example.com", "password": "wrong-password"}
    for _ in range(3):
        assert client.post("/api/v1/auth/login", json=body).status_code == 401
    locked = client.post("/api/v1/auth/login", json=body)
    assert locked.status_code == 429
    assert locked.json()["error"]["code"] == "login_locked"
    # Same answer for an unknown account: lockout can't be used to probe emails.
    with TestingSession() as db:
        failures = db.scalars(select(AuditEvent).where(AuditEvent.action == "auth.login_failed")).all()
        assert len(failures) == 3
        assert all("wrong-password" not in (event.metadata_json or "") for event in failures)


def test_request_size_limit(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(get_settings(), "max_request_bytes", 100)
    response = client.post(
        "/api/v1/scenarios", content=b"x" * 500, headers={"content-type": "application/json"}
    )
    assert response.status_code == 413
    assert response.json()["error"]["code"] == "payload_too_large"


# ── Idempotency, locking, audit ────────────────────────────────────────────


def test_import_commit_idempotent_replay(client: TestClient) -> None:
    account_id = seed_ledger("u-alice", [])
    records = [
        {
            "date": "2026-11-01",
            "description": "SWIGGY ORDER",
            "debit": "500",
            "credit": "0",
            "signed_amount": "-500",
        }
    ]
    headers = {"Idempotency-Key": "import-123"}
    first = client.post(
        "/api/v1/imports/commit", json={"account_id": account_id, "records": records}, headers=headers
    )
    second = client.post(
        "/api/v1/imports/commit", json={"account_id": account_id, "records": records}, headers=headers
    )
    assert first.status_code == second.status_code == 200
    assert first.json() == second.json()
    with TestingSession() as db:
        rows = db.scalars(select(Transaction).where(Transaction.user_id == "u-alice")).all()
        assert len(rows) == 1  # the retry did not insert a duplicate


def test_concurrent_duplicate_idempotency_key_is_rejected_while_pending(client: TestClient) -> None:
    from app.services.idempotency import lookup_or_start

    with TestingSession() as db:
        user = db.get(User, "u-alice")
        mode, _record = lookup_or_start(db, user, key="same-key", method="POST", path="/imports/commit")  # type: ignore[misc]
        db.commit()
        assert mode == "new"
    account_id = seed_ledger("u-alice", [])
    response = client.post(
        "/api/v1/imports/commit",
        json={
            "account_id": account_id,
            "records": [
                {"date": "2026-11-01", "description": "X", "debit": "1", "credit": "0", "signed_amount": "-1"}
            ],
        },
        headers={"Idempotency-Key": "same-key"},
    )
    assert response.status_code == 409


def test_optimistic_lock_blocks_lost_update() -> None:
    account_id = seed_ledger("u-alice", [], balance="1000")
    first, second = TestingSession(), TestingSession()
    try:
        a = first.get(FinancialAccount, account_id)
        b = second.get(FinancialAccount, account_id)
        assert a is not None and b is not None and a.version == b.version == 1
        a.current_balance += Decimal("100")
        first.commit()
        b.current_balance += Decimal("50")
        with pytest.raises(StaleDataError):
            second.commit()
        second.rollback()
        final = second.get(FinancialAccount, account_id)
        second.refresh(final)
        assert final.current_balance == Decimal("1100.00")
        assert final.version == 2
    finally:
        first.close()
        second.close()


def test_audit_events_are_append_only() -> None:
    from app.services.audit import write_audit

    with TestingSession() as db:
        event = write_audit(
            db,
            action="test.event",
            resource_type="test",
            user_id="u-alice",
            metadata={"password": "x"},
            commit=True,
        )
        assert json.loads(event.metadata_json)["password"] == "[redacted]"
        event.action = "tampered"
        with pytest.raises(AuditImmutableError):
            db.commit()
        db.rollback()
        with pytest.raises(AuditImmutableError):
            db.delete(db.get(AuditEvent, event.id))
            db.commit()


# ── Resilience ─────────────────────────────────────────────────────────────


def test_circuit_breaker_opens_and_recovers() -> None:
    breaker = CircuitBreaker("test", failure_threshold=2, recovery_seconds=0.0)

    def boom() -> None:
        raise RuntimeError("down")

    for _ in range(2):
        with pytest.raises(RuntimeError):
            breaker.call(boom)
    assert breaker.state == "open"
    breaker.recovery_seconds = 60
    with pytest.raises(CircuitOpenError):
        breaker.call(lambda: "never")
    breaker.recovery_seconds = 0.0
    assert breaker.call(lambda: "ok") == "ok"  # half-open trial succeeds
    assert breaker.state == "closed"


def test_retry_is_bounded_with_backoff() -> None:
    calls, sleeps = {"n": 0}, []

    def flaky() -> str:
        calls["n"] += 1
        if calls["n"] < 3:
            raise ConnectionError("blip")
        return "done"

    assert retry_call(flaky, attempts=3, retry_on=(ConnectionError,), sleep=sleeps.append) == "done"
    assert len(sleeps) == 2
    assert all(0 <= delay <= 4.0 for delay in sleeps)
    with pytest.raises(ConnectionError):
        retry_call(
            lambda: (_ for _ in ()).throw(ConnectionError()),
            attempts=2,
            retry_on=(ConnectionError,),
            sleep=lambda _: None,
        )
    assert all(0 <= backoff_delay(n, base=0.25, cap=4.0) <= 4.0 for n in range(10))


# ── AI copilot validation ──────────────────────────────────────────────────

FACTS_PAYLOAD = {
    "answer": "You spent ₹18,969 on Food & Dining last month, 43.7% of total spend (₹43,384).",
    "metrics": [{"label": "This period", "value": "18969.00"}, {"label": "Share", "value": "43.7%"}],
    "evidence": [{"label": "Swiggy", "value": "7420.00"}],
    "insights": [],
    "assumptions": [],
}


@pytest.fixture
def llm_on(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(get_settings(), "ai_provider", "openai")
    monkeypatch.setattr(get_settings(), "openai_api_key", "test-key")
    from app.core import resilience

    resilience._breakers.clear()


def test_llm_grounded_answer_is_accepted(llm_on, monkeypatch: pytest.MonkeyPatch) -> None:
    reply = json.dumps(
        {
            "answer": "Food & Dining took ₹18,969 last month — 43.7% of your ₹43,384 spend.",
            "highlights": ["Swiggy led at ₹7,420."],
        }
    )
    monkeypatch.setattr(copilot_ai, "_call", lambda *a, **k: (reply, 120, 40))
    result = copilot_ai.narrate("How much on food?", FACTS_PAYLOAD)
    assert result["mode"] == "llm"
    assert result["usage"]["input_tokens"] == 120


def test_llm_invented_number_is_rejected(llm_on, monkeypatch: pytest.MonkeyPatch) -> None:
    reply = json.dumps({"answer": "You spent ₹25,000 on food and could save ₹9,000.", "highlights": []})
    monkeypatch.setattr(copilot_ai, "_call", lambda *a, **k: (reply, 100, 30))
    result = copilot_ai.narrate("How much on food?", FACTS_PAYLOAD)
    assert result["mode"] == "deterministic"
    assert "figures" in result["reason"]


def test_llm_malformed_output_falls_back(llm_on, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(copilot_ai, "_call", lambda *a, **k: ("Sure! Here you go", 10, 5))
    assert copilot_ai.narrate("food?", FACTS_PAYLOAD)["reason"] == "output failed schema validation"


def test_llm_outage_opens_circuit_then_short_circuits(llm_on, monkeypatch: pytest.MonkeyPatch) -> None:
    calls = {"n": 0}

    def down(*_a, **_k):
        calls["n"] += 1
        raise copilot_ai.LLMUnavailable("503")

    monkeypatch.setattr(copilot_ai, "_call", down)
    monkeypatch.setattr("app.core.resilience.time.sleep", lambda _s: None)
    for _ in range(3):
        assert copilot_ai.narrate("food?", FACTS_PAYLOAD)["mode"] == "deterministic"
    before = calls["n"]
    result = copilot_ai.narrate("food?", FACTS_PAYLOAD)
    assert result["reason"].startswith("circuit open")
    assert calls["n"] == before  # no call made while open


def test_llm_disabled_by_default() -> None:
    assert copilot_ai.narrate("food?", FACTS_PAYLOAD)["mode"] == "deterministic"


# ── Detectors ──────────────────────────────────────────────────────────────


def test_anomaly_methods_flag_the_spike(client: TestClient) -> None:
    typical_month("u-alice", spike="62999")
    for method in ("mad", "zscore", "ensemble"):
        body = client.post(f"/api/v1/anomalies/detect?method={method}").json()
        flagged = {item["amount"] for item in body["items"]}
        assert "62999.00" in flagged, method
    ensemble = client.post("/api/v1/anomalies/detect?method=ensemble").json()
    top = ensemble["items"][0]
    assert top["severity"] == "high" and top["votes"]["mad"] and top["votes"]["zscore"]
    assert "not a fraud determination" in top["explanation"]


def test_isolation_forest_runs_and_is_deterministic(client: TestClient) -> None:
    typical_month("u-alice", spike="62999")
    first = client.post("/api/v1/anomalies/detect?method=isolation_forest").json()
    second = client.post("/api/v1/anomalies/detect?method=isolation_forest").json()
    assert first["sample_size"] >= 20
    assert [i["transaction_id"] for i in first["items"]] == [i["transaction_id"] for i in second["items"]]


def test_anomaly_review_and_ownership(client: TestClient) -> None:
    typical_month("u-alice", spike="62999")
    client.post("/api/v1/anomalies/detect")
    anomaly_id = client.get("/api/v1/anomalies?status=open").json()["items"][0]["id"]
    as_user("bob")
    assert (
        client.post(f"/api/v1/anomalies/{anomaly_id}/review", json={"status": "dismissed"}).status_code == 404
    )
    as_user("alice")
    reviewed = client.post(f"/api/v1/anomalies/{anomaly_id}/review", json={"status": "dismissed"})
    assert reviewed.json()["status"] == "dismissed"
    assert client.get("/api/v1/anomalies?status=open").json()["items"] == []


def test_risk_engine_signals(client: TestClient) -> None:
    today = date(2026, 11, 10)
    rows = [(today - timedelta(days=30 * i), "Swiggy", "450") for i in range(1, 6)]
    rows += [
        (today, "Swiggy", "450"),
        (today, "Swiggy", "450"),
        (today, "Swiggy", "450"),
    ]  # velocity + duplicate
    rows += [(today, "Jewellers", "48000")]  # new merchant, large, round
    seed_ledger("u-alice", rows)
    body = client.get("/api/v1/risk/transactions?limit=50").json()
    by_merchant: dict[str, set[str]] = {}
    for item in body["items"]:
        by_merchant.setdefault(item["merchant"], set()).update(signal["signal"] for signal in item["signals"])
        assert item["fraud_confirmed"] is False
    assert {"velocity", "duplicate"} <= by_merchant["Swiggy"]
    assert {"new_merchant_large", "amount_vs_history", "round_amount"} <= by_merchant["Jewellers"]
    jewellers = next(item for item in body["items"] if item["merchant"] == "Jewellers")
    assert jewellers["risk_score"] == sum(signal["points"] for signal in jewellers["signals"])
    elevated = client.get("/api/v1/risk/transactions?min_band=medium").json()["items"]
    assert elevated and all(item["risk_band"] in ("medium", "high") for item in elevated)
    assert any(item["merchant"] == "Jewellers" for item in elevated)


def test_subscription_detection_and_price_rise(client: TestClient) -> None:
    typical_month("u-alice")
    body = client.get("/api/v1/subscriptions/intelligence").json()
    netflix = next(item for item in body["detected"] if item["name"] == "Netflix")
    assert netflix["cadence"] == "monthly"
    assert any(item["name"] == "Netflix" and item["increase_pct"] > 20 for item in body["price_increases"])
    assert any(item["name"] == "Netflix" and item["source"] == "detected" for item in body["upcoming"])


# ── Simulations, jobs, API ─────────────────────────────────────────────────


def test_scenario_compare_shares_one_baseline(client: TestClient) -> None:
    typical_month("u-alice")
    body = client.post(
        "/api/v1/scenarios/compare",
        json={
            "scenarios": [
                {"scenario_type": "job_loss"},
                {"scenario_type": "income_reduction", "change_pct": 30},
            ]
        },
    ).json()
    assert [s["key"] for s in body["series"]] == ["baseline", "s0", "s1"]
    assert all(len(s["balances"]) == len(body["months"]) == 6 for s in body["series"])
    assert body["most_stressful"] in {"Job loss (3 months)", "Income falls"}
    assert client.post("/api/v1/scenarios/compare", json={"scenarios": []}).status_code == 422


def test_scenario_input_validation(client: TestClient) -> None:
    assert (
        client.post(
            "/api/v1/scenarios", json={"scenario_type": "emergency_expense", "expense_amount": "-5"}
        ).status_code
        == 422
    )
    assert client.post("/api/v1/scenarios", json={"scenario_type": "made_up"}).status_code == 400


def test_job_succeeds_and_owner_only(client: TestClient) -> None:
    typical_month("u-alice", spike="62999")
    job = client.post("/api/v1/jobs", json={"job_type": "anomaly_scan"}).json()
    with TestingSession() as db:
        assert jobs.run_once(db, sleep_ok=False) == "succeeded"
    done = client.get(f"/api/v1/jobs/{job['id']}").json()
    assert done["status"] == "succeeded" and done["result"]["flagged"] >= 1
    as_user("bob")
    assert client.get(f"/api/v1/jobs/{job['id']}").status_code == 404


def test_interrupted_running_job_is_requeued(client: TestClient) -> None:
    job = client.post("/api/v1/jobs", json={"job_type": "subscription_scan"}).json()
    with TestingSession() as db:
        record = db.get(JobRecord, job["id"])
        record.status = "running"  # simulate a worker killed mid-job
        db.commit()
        assert jobs.recover_interrupted(db) == 1
        assert jobs.run_once(db, sleep_ok=False) == "succeeded"


def test_failing_job_retries_then_dead_letters(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    def broken(*_args):
        raise RuntimeError("downstream exploded")

    monkeypatch.setitem(jobs.JOB_HANDLERS, "risk_scan", broken)
    job = client.post("/api/v1/jobs", json={"job_type": "risk_scan"}).json()
    statuses = []
    with TestingSession() as db:
        for _ in range(job["max_attempts"]):
            statuses.append(jobs.run_once(db, sleep_ok=False))
    assert statuses[:-1] == ["failed"] * (len(statuses) - 1)
    assert statuses[-1] == "dead_letter"
    with TestingSession() as db:
        record = db.get(JobRecord, job["id"])
        assert record.attempts == record.max_attempts and "downstream exploded" in record.last_error
    as_user("admin")
    health = client.get("/api/v1/admin/platform/health").json()
    assert health["jobs"]["counts"]["dead_letter"] == 1
    requeued = client.post(f"/api/v1/admin/jobs/{job['id']}/requeue").json()
    assert requeued["status"] == "queued" and requeued["attempts"] == 0


def test_unknown_job_type_rejected(client: TestClient) -> None:
    assert client.post("/api/v1/jobs", json={"job_type": "transfer_money"}).status_code == 400


def test_admin_endpoints_hidden_from_users(client: TestClient) -> None:
    assert client.get("/api/v1/admin/platform/health").status_code == 404
    as_user("admin")
    body = client.get("/api/v1/admin/platform/health").json()
    assert {"metrics", "circuit_breakers", "jobs", "rate_limit_backend"} <= body.keys()


def test_transactions_pagination_filter_sort(client: TestClient) -> None:
    typical_month("u-alice", spike="62999")
    body = client.get(
        "/api/v1/transactions?start=2026-06-01&end=2026-12-31&page=1&page_size=5&sort=amount_desc"
    ).json()
    assert body["pagination"]["page_size"] == 5 and body["pagination"]["total"] == 31
    assert body["items"][0]["debit"] == "62999.00"
    filtered = client.get("/api/v1/transactions?start=2026-06-01&end=2026-12-31&q=netflix").json()
    assert filtered["pagination"]["total"] == 6
    assert client.get("/api/v1/transactions?sort=random").status_code == 422


def test_metrics_and_headers(client: TestClient) -> None:
    metrics.reset()
    response = client.get("/api/v1/health")
    assert response.headers["Cache-Control"] == "no-store"
    assert "default-src 'none'" in response.headers["Content-Security-Policy"]
    text = client.get("/metrics").text
    assert 'fintwin_http_requests_total{method="GET",route="/api/v1/health",status="200"}' in text
    assert "fintwin_http_request_duration_seconds_bucket" in text


def test_errors_never_leak_internals(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    from app.api.v1 import intelligence as router_module

    def explode(*_a, **_k):
        raise RuntimeError("secret connection string postgres://user:pw@db")

    monkeypatch.setattr(router_module, "subscription_intelligence", explode)
    response = TestClient(app, raise_server_exceptions=False).get("/api/v1/subscriptions/intelligence")
    assert response.status_code == 500
    assert "postgres" not in response.text and response.json()["error"]["code"] == "internal_error"


def test_scenario_history_is_paginated(client: TestClient) -> None:
    typical_month("u-alice")
    for pct in (10, 20, 30):
        assert (
            client.post(
                "/api/v1/scenarios", json={"scenario_type": "income_reduction", "change_pct": pct}
            ).status_code
            == 200
        )
    first = client.get("/api/v1/scenarios/history?page=1&page_size=2").json()
    second = client.get("/api/v1/scenarios/history?page=2&page_size=2").json()
    assert first["pagination"] == {"page": 1, "page_size": 2, "total": 3, "pages": 2, "has_next": True}
    assert len(first["items"]) == 2 and len(second["items"]) == 1
    assert not {item["id"] for item in first["items"]} & {item["id"] for item in second["items"]}
    assert client.get("/api/v1/scenarios/history?page_size=500").status_code == 422
