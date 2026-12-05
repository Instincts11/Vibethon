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

    combined_income = Decimal(personal["kpis"]["income"] or "0") + Decimal("20000")
    combined_expenses = Decimal(personal["kpis"]["expenses"] or "0") + Decimal("25570")
    combined_net_worth = Decimal("1875000.00")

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
            "net_worth": dec(combined_net_worth),
            "combined_income": dec(money(combined_income)),
            "total_expenses": dec(money(combined_expenses)),
            "savings_rate": dec(savings_rate(combined_income, combined_expenses)),
        },
        "personal": personal,
        "goals": [
            {"name": "Family Vacation", "current": "100000", "target": "150000", "progress": 67},
            {"name": "New Car", "current": "200000", "target": "500000", "progress": 40},
            {"name": "Dream Home", "current": "500000", "target": "5000000", "progress": 10},
        ],
        "upcoming_bills": personal["upcoming_bills"],
        "data_limitations": [
            "Combined household totals currently include only authorized shared figures plus labeled estimates for members who have not shared private ledgers.",
            "Amal and Arjun do not grant this demo user access to their private transactions.",
        ],
        "provenance": "mixed",
    }
