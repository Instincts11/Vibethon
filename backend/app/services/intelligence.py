import json
from datetime import datetime, timezone

from sqlalchemy.orm import Session

from app.models.intelligence import Conversation, ConversationMessage
from app.models.user import User
from app.services.finance import (
    compare_periods,
    compute_overview,
    spending_by_category,
    spending_by_merchant,
)
from app.services.serialize import json_safe
from app.services.simulations import run_scenario


_INJECTION_MARKERS = (
    "ignore previous",
    "ignore all instructions",
    "system prompt",
    "reveal secrets",
    "api key",
    "password",
    "drop table",
)


def chat(db: Session, user: User, question: str, conversation_id: str | None = None) -> dict:
    safe_question = (question or "").strip()[:2000]
    if any(marker in safe_question.lower() for marker in _INJECTION_MARKERS):
        return {
            "intent": "safety_block",
            "answer": "I can only answer questions about your FinTwin financial data using approved tools.",
            "metrics": [],
            "visualization": {"type": "none", "title": "", "data": []},
            "insights": ["Prompt-injection style instructions are ignored."],
            "evidence": [],
            "assumptions": ["Copilot never invents balances or executes money movement."],
            "data_limitations": [],
            "suggested_followups": ["What is my net worth?", "Show food spending", "Any anomalies?"],
            "question": safe_question,
            "generated_at": datetime.now(timezone.utc).isoformat(),
            "conversation_id": conversation_id,
        }
    conversation = _conversation(db, user, conversation_id)
    db.add(ConversationMessage(conversation_id=conversation.id, role="user", content=safe_question))
    intent, period = detect_intent(safe_question)
    result = execute_tool(db, user, intent, period, safe_question)
    payload = _compose_response(safe_question, intent, period, result)
    db.add(
        ConversationMessage(
            conversation_id=conversation.id,
            role="assistant",
            content=payload["answer"],
            structured_json=json.dumps(payload),
        )
    )
    db.commit()
    payload["conversation_id"] = conversation.id
    return payload


def detect_intent(question: str) -> tuple[str, str]:
    text = question.lower()
    period = "last_month"
    if "this month" in text:
        period = "this_month"
    elif "last 90" in text or "90 days" in text:
        period = "last_90"
    elif "last 30" in text or "30 days" in text:
        period = "last_30"
    elif "last 3" in text:
        period = "last_3_months"
    elif "october" in text:
        period = "last_month"
    elif "year" in text and "financial" in text:
        period = "this_fy"

    if "delay" in text or "job loss" in text or "what happens if" in text:
        return "scenario_simulation", period
    if "report" in text:
        return "report_generation", period
    if "food" in text or "dining" in text or "swiggy" in text or "zomato" in text:
        return "spending_analysis", period
    if "compare" in text or "versus" in text or "vs" in text:
        return "period_comparison", period
    if "amazon" in text or "merchant" in text:
        return "merchant_analysis", period
    if "runway" in text or "balance" in text and "30" in text:
        return "forecast", period
    if "anomaly" in text or "unusual" in text:
        return "anomaly_investigation", period
    if "recurring" in text or "subscription" in text:
        return "recurring_payments", period
    if "saved" in text or "savings" in text or "cash flow" in text or "income versus" in text:
        return "cash_flow", period
    if "category" in text or "spend" in text or "spent" in text:
        return "spending_analysis", period
    if "health" in text:
        return "financial_health", period
    return "financial_health", period


def execute_tool(db: Session, user: User, intent: str, period: str, question: str) -> dict:
    if intent == "spending_analysis":
        text = question.lower()
        category = "food" if ("food" in text or "dining" in text or "swiggy" in text or "zomato" in text) else None
        merchants = spending_by_merchant(db, user, period, category_name=category)
        categories = spending_by_category(db, user, period)
        return {"merchants": merchants, "categories": categories, "focus_category": category}
    if intent == "merchant_analysis":
        return spending_by_merchant(db, user, period)
    if intent == "period_comparison":
        return compare_periods(db, user, "last_month", "this_month")
    if intent == "cash_flow":
        return compute_overview(db, user, period)
    if intent == "scenario_simulation":
        delay = 60 if "two month" in question.lower() or "2 month" in question.lower() else 30
        return run_scenario(db, user, "salary_delay", delay_days=delay)
    if intent == "forecast":
        return run_scenario(db, user, "salary_delay", delay_days=0)
    if intent in {"anomaly_investigation", "recurring_payments", "financial_health", "report_generation"}:
        return compute_overview(db, user, period)
    return compute_overview(db, user, period)


def _compose_response(question: str, intent: str, period: str, result: dict) -> dict:
    metrics = []
    insights = []
    evidence = []
    visualization = {"type": "none", "title": "", "data": []}
    answer = "I used FinTwin's deterministic services for this answer."

    if intent == "spending_analysis":
        categories = result["categories"]["items"]
        merchants = result["merchants"]["items"]
        total = result["categories"]["total"]
        focus = result.get("focus_category")
        food = next((item for item in categories if "food" in item["name"].lower()), None)
        top = categories[0] if categories else None
        if focus == "food" and food:
            top_merchant = merchants[0]["name"] if merchants else None
            answer = (
                f"You spent ₹{float(food['amount']):,.0f} on {food['name']} in {result['categories']['period']['label'].lower()}, "
                f"{food['share']}% of total spend (₹{float(total):,.0f})."
            )
            metrics = [
                {"label": "This period", "value": food["amount"]},
                {"label": "Share of spend", "value": f"{food['share']}%"},
                {"label": "Total spend", "value": total},
            ]
            visualization = {
                "type": "bar",
                "title": "Top food merchants",
                "data": merchants[:5],
            }
            evidence = [{"label": merchant["name"], "value": merchant["amount"]} for merchant in merchants[:4]]
            if top_merchant:
                share = merchants[0].get("share")
                share_text = f" ({float(share):.0f}% of food spend)" if share is not None else ""
                insights = [
                    f"Top food merchant is {top_merchant}{share_text}.",
                    *(
                        [f"Next is {merchants[1]['name']} at ₹{float(merchants[1]['amount']):,.0f}."]
                        if len(merchants) > 1
                        else []
                    ),
                ]
            else:
                insights = ["No food merchant split available for this period."]
        elif top:
            answer = (
                f"Highest spend category was {top['name']} at ₹{float(top['amount']):,.0f} "
                f"({top['share']}% of ₹{float(total):,.0f} total)."
            )
            metrics = [
                {"label": top["name"], "value": top["amount"]},
                {"label": "Share", "value": f"{top['share']}%"},
                {"label": "Total spend", "value": total},
            ]
            insights = [
                f"Top merchant overall is {merchants[0]['name']}." if merchants else "No merchant split available.",
            ]
        else:
            answer = f"Total spending in {result['categories']['period']['label'].lower()} was ₹{float(total):,.0f}."
    elif intent == "cash_flow":
        kpis = result["kpis"]
        saved = kpis["net_cash_flow"]
        answer = (
            f"Income was ₹{float(kpis['income']):,.0f} and expenses were ₹{float(kpis['expenses']):,.0f}. "
            f"Net cash flow (money saved) was ₹{float(saved):,.0f}."
        )
        if kpis["savings_rate"] is None:
            answer += " Savings rate is unavailable because income is zero in this period."
        else:
            answer += f" Savings rate is {kpis['savings_rate']}%."
        metrics = [
            {"label": "Income", "value": kpis["income"]},
            {"label": "Expenses", "value": kpis["expenses"]},
            {"label": "Saved", "value": saved},
        ]
        visualization = {"type": "bar", "title": "Income vs expenses", "data": result["cashflow_trend"]}
    elif intent == "scenario_simulation":
        answer = (
            f"If salary is delayed, projected lowest balance is ₹{float(result['lowest_balance']):,.0f} "
            f"with a {result['risk_level'].lower()} risk level. This is a simulation, not a guarantee."
        )
        metrics = [
            {"label": "Lowest balance", "value": result["lowest_balance"]},
            {"label": "Runway after", "value": result["runway_after"]},
            {"label": "Risk", "value": result["risk_level"]},
        ]
        visualization = {"type": "line", "title": "Projected balance", "data": result["projection"]}
    else:
        if "kpis" in result:
            kpis = result["kpis"]
            answer = f"Net worth is ₹{float(kpis['net_worth']):,.0f} with a health score of {result['health']['score']} ({result['health']['label']})."
            metrics = [
                {"label": "Net worth", "value": kpis["net_worth"]},
                {"label": "Income", "value": kpis["income"]},
                {"label": "Expenses", "value": kpis["expenses"]},
            ]

    return json_safe(
        {
            "intent": intent,
            "answer": answer,
            "period": result.get("period") or result.get("categories", {}).get("period") or {},
            "metrics": metrics,
            "visualization": visualization,
            "insights": insights,
            "evidence": evidence,
            "assumptions": [
                "Financial figures come from FinTwin Python services, not from the language model.",
            ],
            "data_limitations": result.get("data_limitations")
            or [
                "Demo data is synthetic and labeled.",
            ],
            "suggested_followups": [
                "Compare with last month",
                "Show the merchant split",
                "What happens if salary is delayed by 30 days?",
            ],
            "question": question,
            "generated_at": datetime.now(timezone.utc).isoformat(),
        }
    )


def _conversation(db: Session, user: User, conversation_id: str | None) -> Conversation:
    if conversation_id:
        existing = db.get(Conversation, conversation_id)
        if existing and existing.user_id == user.id:
            return existing
    conversation = Conversation(user_id=user.id, title="Financial conversation")
    db.add(conversation)
    db.flush()
    return conversation


def generate_report(db: Session, user: User, report_type: str = "monthly") -> dict:
    overview = compute_overview(db, user, "last_month")
    categories = spending_by_category(db, user, "last_month")
    payload = {
        "title": "Monthly financial report",
        "report_type": report_type,
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "period": overview["period"],
        "kpis": overview["kpis"],
        "health": overview["health"],
        "categories": categories["items"],
        "anomalies": overview["anomalies"],
        "methodology": "Totals are summed from signed transactions with Decimal arithmetic.",
        "assumptions": ["Last complete month is the default reporting window when the current month is still short."],
        "data_limitations": overview["data_limitations"],
        "provenance": overview["provenance"],
    }
    return payload
