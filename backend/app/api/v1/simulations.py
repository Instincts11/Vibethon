"""Forecasts and what-if scenarios."""

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.v1.schemas import ScenarioCompareRequest, ScenarioRequest
from app.core.dependencies import get_current_user
from app.database.session import get_db
from app.models.user import User
from app.services.simulations import compare_scenarios, liquidity_payload, list_scenarios, run_scenario

router = APIRouter()


@router.get("/forecasts")
def forecasts(db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    return liquidity_payload(db, user)


@router.post("/scenarios")
def scenarios(
    payload: ScenarioRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict:
    return run_scenario(
        db, user, payload.scenario_type, payload.delay_days, payload.expense_amount, payload.change_pct
    )


@router.post("/scenarios/compare")
def scenarios_compare(
    payload: ScenarioCompareRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict:
    """Run up to four what-ifs against one shared baseline (not persisted)."""
    return compare_scenarios(db, user, [item.model_dump() for item in payload.scenarios])


@router.get("/scenarios/history")
def scenarios_history(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict:
    return list_scenarios(db, user, page=page, page_size=page_size)
