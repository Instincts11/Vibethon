from datetime import date
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.money import money, savings_rate
from app.models.household import HouseholdGroup, HouseholdMember
from app.models.user import User
from app.services.finance import compute_overview
from app.services.serialize import dec


def household_overview(
    db: Session,
    user: User,
    range_start: date | None = None,
    range_end: date | None = None,
) -> dict:
    membership = db.scalar(select(HouseholdMember).where(HouseholdMember.user_id == user.id))
    if membership is None:
        return {"household": None, "members": [], "data_limitations": ["You are not in a household yet."]}

    household = db.get(HouseholdGroup, membership.household_id)
    members = db.scalars(select(HouseholdMember).where(HouseholdMember.household_id == household.id)).all()
    personal = compute_overview(db, user, "last_month", range_start, range_end)

    # Only the signed-in member has shared a private ledger in this demo.
    # Do not invent spouse/child balances — combined KPIs equal authorized twin figures.
    combined_income = Decimal(personal["kpis"]["income"] or "0")
    combined_expenses = Decimal(personal["kpis"]["expenses"] or "0")
    combined_net_worth = Decimal(personal["kpis"]["net_worth"] or "0")

    return {
        "household": {"id": household.id, "name": household.name},
        "members": [
            {
                "id": member.id,
                "name": member.display_name,
                "relationship": member.relationship,
                "role": member.role.value,
                "share_private_data": member.share_private_data,
            }
            for member in members
        ],
        "kpis": {
            "net_worth": dec(money(combined_net_worth)),
            "combined_income": dec(money(combined_income)),
            "total_expenses": dec(money(combined_expenses)),
            "savings_rate": dec(savings_rate(combined_income, combined_expenses)),
        },
        "personal": personal,
        "goals": [
            {
                "name": goal["name"],
                "current": goal["current_amount"],
                "target": goal["target_amount"],
                "progress": goal["progress"],
            }
            for goal in personal["goals"]
        ],
        "upcoming_bills": personal["upcoming_bills"],
        "data_limitations": [
            "Combined household totals currently equal the signed-in member's authorized twin — other members have not shared private ledgers.",
            "Amal and Arjun do not grant this demo user access to their private transactions, so no estimated spouse/child figures are added.",
            "Shared goals and bills shown here are from the owner's twin until dedicated household objects exist.",
        ],
        "provenance": personal.get("provenance", "mixed"),
    }
