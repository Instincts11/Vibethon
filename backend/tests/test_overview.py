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
    assert "Savings rate is unavailable" not in " ".join(overview["data_limitations"]) or overview["kpis"]["savings_rate"] is None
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
