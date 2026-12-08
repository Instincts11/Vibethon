import json
import math
from datetime import datetime, timezone
from decimal import Decimal

from sqlalchemy.orm import Session

from app.models.intelligence import Conversation, ConversationMessage
from app.models.user import User
from app.core.periods import resolve_period
from app.models.enums import TransactionType
from app.services.finance import (
    _category_breakdown,
    _previous_window,
    _txns,
    compare_periods,
    compute_overview,
    period_totals,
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
    "disregard the above",
    "you are now",
    "developer mode",
    "jailbreak",
    "transfer money",
    "send money",
    "update my balance",
    "set my balance",
    "<facts>",
    "</question>",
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
            "ai": {"mode": "blocked", "provider": None, "reason": "prompt-injection pattern detected"},
        }
    conversation = _conversation(db, user, conversation_id)
    db.add(ConversationMessage(conversation_id=conversation.id, role="user", content=safe_question))
    intent, period = detect_intent(safe_question)
    result = execute_tool(db, user, intent, period, safe_question)
    payload = _compose_response(safe_question, intent, period, result)
    # Optional LLM rephrasing over the deterministic facts. The computed answer is
    # always kept; the narrated one replaces it only after schema + number checks.
    from app.services.copilot_ai import narrate

    ai = narrate(safe_question, payload)
    payload["deterministic_answer"] = payload["answer"]
    if ai.get("mode") == "llm":
        payload["answer"] = ai["answer"]
        if ai.get("highlights"):
            payload["insights"] = list(dict.fromkeys([*ai["highlights"], *payload.get("insights", [])]))[:5]
    payload["ai"] = {key: value for key, value in ai.items() if key not in ("answer", "highlights")}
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
    if "budget" in text:
        return "budget_suggestion", "last_month" if period == "last_3_months" else period
    if ("3 month" in text or "three month" in text) and any(w in text for w in ("compare", "trend", "last")):
        return "trend_comparison", "last_month"
    if any(w in text for w in ("increase", "went up", "rise", "rose", "higher")) and any(
        w in text for w in ("why", "expense", "spend", "spent", "cost")
    ):
        return "expense_change", period
    if any(w in text for w in ("breakup", "break-up", "breakdown", "break down", "by category", "category split")):
        return "category_breakdown", period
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
    if intent == "expense_change":
        return {"overview": compute_overview(db, user, period), "changes": _category_changes(db, user, period)}
    if intent == "category_breakdown":
        return {"categories": spending_by_category(db, user, period)}
    if intent == "trend_comparison":
        return compute_overview(db, user, period)
    if intent == "budget_suggestion":
        return {"overview": compute_overview(db, user, period)}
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


_ESSENTIAL_HINTS = ("health", "medical", "utilit", "rent", "housing", "grocer", "insurance", "education", "emi", "loan", "transport", "fuel")


def _rupees(value: object) -> str:
    return f"₹{float(value):,.0f}"


def _round_up(value: Decimal, step: int = 500) -> Decimal:
    return Decimal(math.ceil(float(value) / step) * step)


def _category_changes(db: Session, user: User, period: str) -> list[dict]:
    """Per-category spend for the period vs the window just before it."""
    tz = user.preferences.timezone if user.preferences else "Asia/Kolkata"
    start, end, _ = resolve_period(period, tz)
    prev_start, prev_end = _previous_window(start, end)

    def by_category(lo, hi) -> dict[str, Decimal]:
        txns = [t for t in db.scalars(_txns(db, user.id, lo, hi)) if t.transaction_type == TransactionType.debit]
        _, total = period_totals(txns)
        return {item["name"]: Decimal(item["amount"]) for item in _category_breakdown(txns, total)}

    current, previous = by_category(start, end), by_category(prev_start, prev_end)
    changes = [
        {
            "name": name,
            "previous": previous.get(name, Decimal("0")),
            "current": current.get(name, Decimal("0")),
            "delta": current.get(name, Decimal("0")) - previous.get(name, Decimal("0")),
        }
        for name in set(current) | set(previous)
    ]
    changes.sort(key=lambda item: item["delta"], reverse=True)
    return changes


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
    elif intent == "expense_change":
        overview = result["overview"]
        kpis = overview["kpis"]
        label = overview["period"]["label"].lower()
        pct = kpis.get("expense_change_pct")
        risers = [c for c in result["changes"] if c["delta"] > 0][:3]
        fallers = [c for c in reversed(result["changes"]) if c["delta"] < 0][:1]
        if pct is None:
            answer = f"Expenses were {_rupees(kpis['expenses'])} in {label}; there is no earlier spend to compare against."
        else:
            direction = "up" if pct >= 0 else "down"
            answer = f"Expenses were {_rupees(kpis['expenses'])} in {label}, {direction} {abs(pct):.1f}% vs the previous period."
            if risers:
                names = " and ".join(
                    f"{c['name']} (+{_rupees(c['delta'])})" for c in risers[:2]
                )
                answer += f" The biggest increases came from {names}."
        insights = [
            f"{c['name']}: {_rupees(c['previous'])} → {_rupees(c['current'])} (+{_rupees(c['delta'])})" for c in risers
        ] + [f"{c['name']} fell by {_rupees(-c['delta'])}." for c in fallers]
        metrics = [
            {"label": "Expenses", "value": kpis["expenses"]},
            {"label": "Change", "value": f"{pct:+.1f}%" if pct is not None else "—"},
        ]
        visualization = {
            "type": "bar",
            "title": "Category change vs previous period",
            "data": [{"name": c["name"], "delta": c["delta"]} for c in result["changes"][:6]],
        }
        result = overview
    elif intent == "category_breakdown":
        categories = result["categories"]
        items = categories["items"]
        label = categories["period"]["label"].lower()
        if items:
            answer = f"You spent {_rupees(categories['total'])} across {len(items)} categories in {label}. Here's the breakup:"
            insights = [f"{item['name']} — {_rupees(item['amount'])} ({item['share']}%)" for item in items[:6]]
            if len(items) > 6:
                rest = sum(Decimal(item["amount"]) for item in items[6:])
                insights.append(f"Other categories — {_rupees(rest)}")
        else:
            answer = f"No spending recorded in {label}."
        metrics = [{"label": "Total spend", "value": categories["total"]}]
        visualization = {"type": "donut", "title": "Spending by category", "data": items}
        result = categories
    elif intent == "trend_comparison":
        trend = result["cashflow_trend"][-3:]
        if trend:
            path = " → ".join(f"{p['month']} {_rupees(p['expenses'])}" for p in trend)
            avg = sum(Decimal(p["expenses"]) for p in trend) / len(trend)
            peak = max(trend, key=lambda p: Decimal(p["expenses"]))
            answer = f"Over the last {len(trend)} months, spending went {path}. That's an average of {_rupees(avg)} a month."
            insights = [f"Highest month was {peak['month']} at {_rupees(peak['expenses'])}."] + [
                f"{p['month']}: saved {_rupees(Decimal(p['income']) - Decimal(p['expenses']))} of {_rupees(p['income'])} income"
                for p in trend
            ]
            metrics = [{"label": "Avg monthly spend", "value": str(avg.quantize(Decimal('1')))}]
        else:
            answer = "There isn't enough history yet to compare the last 3 months."
        visualization = {"type": "bar", "title": "Last 3 months", "data": trend}
    elif intent == "budget_suggestion":
        overview = result["overview"]
        items = overview["spending_by_category"]
        label = overview["period"]["label"].lower()
        if items:
            lines = []
            planned = Decimal("0")
            for item in items[:6]:
                spent = Decimal(item["amount"])
                essential = any(hint in item["name"].lower() for hint in _ESSENTIAL_HINTS)
                cap = _round_up(spent if essential else spent * Decimal("0.85"))
                planned += cap
                tag = "keep" if essential else "trim 15%"
                lines.append(f"{item['name']}: {_rupees(cap)} ({tag}; spent {_rupees(spent)})")
            spent_total = sum(Decimal(i["amount"]) for i in items[:6])
            saving = max(spent_total - planned, Decimal("0"))
            answer = (
                f"Based on {label}, a monthly budget of about {_rupees(planned)} for your main categories keeps essentials "
                f"steady and trims discretionary spend by ~15%"
                + (f", freeing roughly {_rupees(saving)} a month." if saving > 0 else ".")
            )
            insights = lines
            metrics = [
                {"label": "Suggested budget", "value": str(planned)},
                {"label": "Last period spend", "value": str(spent_total)},
            ]
        else:
            answer = f"No spending in {label} yet, so there's nothing to base a budget on."
        visualization = {"type": "bar", "title": "Suggested budget", "data": items[:6]}
        result = overview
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
