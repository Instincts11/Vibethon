from datetime import date
from decimal import Decimal

from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

from app.database.session import Base
from app.services.finance import compute_overview
from app.services.seed import seed_demo


def test_seeded_overview_uses_decimal_totals() -> None:
    engine = create_engine("sqlite:///:memory:", connect_args={"check_same_thread": False})
    Base.metadata.create_all(engine)
    db: Session = sessionmaker(bind=engine, future=True)()
    user = seed_demo(db)
    overview = compute_overview(db, user, "last_month")
    assert overview["provenance"] == "synthetic"
    assert overview["kpis"]["income"] is not None
    assert overview["kpis"]["expenses"] is not None
    assert (
        "Savings rate is unavailable" not in " ".join(overview["data_limitations"])
        or overview["kpis"]["savings_rate"] is None
    )
    db.close()


def test_custom_date_range_filters_overview() -> None:
    engine = create_engine("sqlite:///:memory:", connect_args={"check_same_thread": False})
    Base.metadata.create_all(engine)
    db: Session = sessionmaker(bind=engine, future=True)()
    user = seed_demo(db)
    narrow = compute_overview(db, user, "auto", date(2026, 12, 1), date(2026, 12, 1))
    wide = compute_overview(db, user, "auto", date(2026, 11, 1), date(2026, 11, 30))
    assert narrow["period"]["key"] == "custom"
    assert narrow["period"]["start"] == "2026-12-01"
    assert narrow["period"]["end"] == "2026-12-01"
    assert wide["period"]["label"] == "1–30 Nov 2026"
    assert Decimal(narrow["kpis"]["expenses"]) < Decimal(wide["kpis"]["expenses"])
    assert narrow["recent_transactions"]
    assert all(txn["date"] == "2026-12-01" for txn in narrow["recent_transactions"])
    assert len(narrow["cashflow_trend"]) == 1
    db.close()


def test_auto_period_skips_a_month_that_has_barely_started(monkeypatch) -> None:
    """On 9 December, with one row and no salary yet, the dashboard opens on November."""
    import app.core.periods as periods
    from app.services.finance import _month_too_early

    engine = create_engine("sqlite:///:memory:", connect_args={"check_same_thread": False})
    Base.metadata.create_all(engine)
    db: Session = sessionmaker(bind=engine, future=True)()
    user = seed_demo(db)
    monkeypatch.setattr(periods, "today_in_tz", lambda _tz="Asia/Kolkata": date(2026, 12, 9))
    early = compute_overview(db, user, "auto")
    assert early["period"]["label"] == "Last month"
    assert early["period"]["start"] == "2026-11-01"
    assert Decimal(early["kpis"]["income"]) > 0
    assert early["kpis"]["savings_rate"] is not None
    explicit = compute_overview(db, user, "this_month")
    assert explicit["period"]["label"] == "This month"  # choosing it by hand still works
    db.close()

    one_row = [object()]
    assert _month_too_early(date(2026, 12, 1), date(2026, 12, 9), Decimal("0"), one_row * 20)
    assert _month_too_early(date(2026, 12, 1), date(2026, 12, 9), Decimal("5000"), one_row * 3)
    assert not _month_too_early(date(2026, 12, 1), date(2026, 12, 20), Decimal("90000"), one_row * 25)
    assert not _month_too_early(
        date(2026, 9, 10), date(2026, 12, 9), Decimal("0"), one_row
    )  # not a calendar month
