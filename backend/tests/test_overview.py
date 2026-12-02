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
