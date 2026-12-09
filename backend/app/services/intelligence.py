import json
import math
import re
from datetime import UTC, datetime
from decimal import Decimal

from sqlalchemy.orm import Session

from app.core.periods import resolve_period
from app.models.enums import TransactionType
from app.models.intelligence import Conversation, ConversationMessage
from app.models.user import User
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


# Scope guard. The copilot answers only questions about the user's own ledger and
# score; anything else is refused instead of guessed at (it used to fall back to a
# health overview for anything it didn't recognise).
#
# STRONG terms only ever mean personal finance. WEAK terms also appear in everyday
# talk ("cricket score", "good food in Mumbai", "what if it rains"), so they count
# only when the question is about the user (my, I, we, last month...) or continues
# a conversation that is already about their money.
_STRONG_SCOPE_TERMS = (
    "spend",
    "spent",
    "expense",
    "income",
    "salary",
    "salaries",
    "budget",
    "net worth",
    "asset",
    "liabilit",
    " emi",
    "debt",
    "transaction",
    "subscription",
    "recurring",
    "merchant",
    "breakup",
    "break-up",
    "breakdown",
    "break down",
    "swiggy",
    "zomato",
    "runway",
    "forecast",
    "health score",
    "financial health",
    "fintwin",
    "anomal",
    "mutual fund",
    " sip ",
    " sips",
    " epf",
    " ppf",
    "job loss",
    "lose my job",
    "laid off",
    " upi",
    "ledger",
    "inflow",
    "outflow",
    "overspen",
    "₹",
    "rupee",
    "cash flow",
    "cashflow",
    "savings",
    "saved",
    "finances",
    "financial",
)
_WEAK_SCOPE_TERMS = (
    "save",
    "saving",
    "earn",
    "money",
    "cash",
    "balance",
    "worth",
    "cost",
    "loan",
    "credit",
    "bank",
    "account",
    "payment",
    "paid",
    "pay ",
    "bill",
    "category",
    "categories",
    "food",
    "dining",
    "grocer",
    "rent",
    "transport",
    "fuel",
    "shopping",
    "amazon",
    "flipkart",
    "netflix",
    "spotify",
    "uber",
    "finance",
    "score",
    "health",
    "unusual",
    "fraud",
    "suspicious",
    "risk",
    "invest",
    "gold",
    "insurance",
    "tax",
    "goal",
    "report",
    "delay",
    "what happens if",
    "what if",
    "afford",
    "lakh",
    "crore",
    "household",
    "statement",
    "profit",
    "loss",
    "surplus",
    "deficit",
    "buy",
    "bought",
    "purchase",
    "charge",
    "fee",
)
# Self-references and periods: "my score", "did I pay", "food last month".
_ABOUT_USER = (
    " my ",
    " mine ",
    " our ",
    " ours ",
    " did i ",
    " have i ",
    " do i ",
    " am i ",
    " will i ",
    " can i afford",
    " i have ",
    " i've ",
    " i paid",
    " i spent",
    " i spend",
    " i saved",
    " i save",
    " i earn",
    " i bought",
    " i owe",
    " cost me",
    " costing me",
    " we spent",
    " we spend",
    " we saved",
    " we paid",
    " can we afford",
    " do we ",
    " did we ",
    " have we ",
    " are we ",
    " will we ",
    " we have",
    " we owe",
    " we earn",
    " we bought",
    " due ",
    " due?",
    "last month",
    "this month",
    "last week",
    "this week",
    "this year",
    "last year",
    " days ",
    " months ",
    "quarter",
    "lately",
    "so far",
)
# Ledger nouns that are about the user's books when asked as an amount or a change:
# "How much on food?", "Which category increased the most?".
_LEDGER_NOUNS = (
    "category",
    "categories",
    "bill",
    "rent",
    "food",
    "dining",
    "grocer",
    "transport",
    "fuel",
    "shopping",
    "payment",
    "cash",
    "balance",
    "saving",
)
_AMOUNT_OR_CHANGE = (
    "how much",
    "how many",
    "increase",
    "went up",
    "rose",
    "rise",
    "higher",
    "drop",
    "fell",
    "decrease",
    "trend",
    "biggest",
    "most",
    "top ",
)
OUT_OF_SCOPE_ANSWER = (
    "I can only answer questions about your FinTwin finances: spending, savings, income, "
    "bills, net worth, your health score, anomalies, subscriptions or what-if scenarios."
)


def _scope_text(question: str) -> str:
    text = " ".join(question.lower().replace("’", "'").split())
    for mark in ',.!?;:"()':
        text = text.replace(mark, f" {mark} " if mark == "?" else " ")
    return f" {' '.join(text.split())} "


_FOLLOW_UP_OPENERS = (
    " and ",
    " what about ",
    " how about ",
    " also ",
    " then ",
    " same for ",
    " now ",
    " what of ",
)


def _is_elliptical(text: str) -> bool:
    """A follow-up that leans on the previous question: "And what about transport?",
    "rent?". A full new question ("Where can I get good food in Mumbai?") is not."""
    words = [w for w in text.split() if w not in ("?",)]
    return text.startswith(_FOLLOW_UP_OPENERS) or len(words) <= 3


def is_in_scope(question: str, *, follow_up: bool = False) -> bool:
    """True when the question is about the user's own finances.

    ``follow_up`` is set when the question continues an existing conversation, so a
    short "And what about transport?" still counts.
    """
    text = _scope_text(question)
    if any(term in text for term in _STRONG_SCOPE_TERMS):
        return True
    weak = any(term in text for term in _WEAK_SCOPE_TERMS)
    if weak and any(term in text for term in _ABOUT_USER):
        return True
    if weak and follow_up and _is_elliptical(text):
        return True
    if any(noun in text for noun in _LEDGER_NOUNS) and any(term in text for term in _AMOUNT_OR_CHANGE):
        return True
    # "Compare last month versus this month": a period comparison of the ledger.
    compares = any(word in text for word in (" compare", " versus ", " vs ", "month on month"))
    return compares and any(word in text for word in ("month", "period", "week", "quarter", "year"))


# Conversation turns that are not finance questions but deserve a friendly reply
# rather than the out-of-scope refusal: greetings and closings.
_THANKS_WORDS = ("thank", "thanks", "thx", "appreciate", "cheers", "dhanyavad", "shukriya")
_BYE_PHRASES = (
    "bye",
    "goodbye",
    "good bye",
    "see you",
    "see ya",
    "take care",
    "good night",
    "goodnight",
    "have a nice day",
    "have a good day",
    "have a great day",
    "that's all",
    "thats all",
    "that is all",
    "that's it",
    "thats it",
    "that will be all",
    "that'll be all",
    "i'm done",
    "im done",
    "i am done",
    "nothing else",
    "no more questions",
    "nothing more",
    "talk later",
    "catch you later",
    "signing off",
    "i'm all set",
    "im all set",
    "all set",
)
_ASKING_WORDS = (
    "what",
    "how",
    "why",
    "which",
    "when",
    "where",
    "show",
    "tell me",
    "give me",
    "compare",
    "can you",
    "could you",
    "would you",
    "explain",
    "now",
    "but",
    "also",
    "and my",
)
_GREETING_TURNS = {
    "hi",
    "hello",
    "hey",
    "hii",
    "hey there",
    "hi there",
    "hello there",
    "good morning",
    "good afternoon",
    "good evening",
    "namaste",
    "hey fintwin",
    "hi fintwin",
    "hello fintwin",
}
THANKS_ANSWER = (
    "You're very welcome! It was a pleasure helping you with your money today. "
    "Come back anytime, I'm always here for you. Take care!"
)
GOODBYE_ANSWER = (
    "Goodbye, and thank you for using FinTwin! Your answers are saved here. "
    "Come back anytime you want to check in on your money. Take care!"
)
GREETING_ANSWER = (
    "Hello! I'm your FinTwin copilot. Ask me about your spending, savings, net worth, "
    "health score, bills, anomalies or a what-if scenario."
)


def conversation_turn(question: str) -> tuple[str, str] | None:
    """(intent, answer) for a greeting, thank-you or goodbye; None for anything else.

    A thank-you followed by a question ("thanks, now show my bills") is a question.
    """
    text = " ".join("".join(ch if ch.isalnum() or ch in " '" else " " for ch in question.lower()).split())
    if not text:
        return None
    padded = f" {text} "
    if text in _GREETING_TURNS:
        return "greeting", GREETING_ANSWER
    if len(text.split()) > 14 or any(f" {word} " in padded for word in _ASKING_WORDS):
        return None
    if text.startswith(("no thank", "no thanks", "nope", "nah")) or text in ("no", "done", "stop"):
        return "goodbye", GOODBYE_ANSWER
    if any(word in text for word in _THANKS_WORDS):
        return "thanks", THANKS_ANSWER
    if any(f" {phrase} " in padded for phrase in _BYE_PHRASES):
        return "goodbye", GOODBYE_ANSWER
    return None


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
            "generated_at": datetime.now(UTC).isoformat(),
            "conversation_id": conversation_id,
            "ai": {"mode": "blocked", "provider": None, "reason": "prompt-injection pattern detected"},
        }
    turn = conversation_turn(safe_question)
    if turn:
        intent, answer = turn
        return {
            "intent": intent,
            "answer": answer,
            "metrics": [],
            "visualization": {"type": "none", "title": "", "data": []},
            "insights": [],
            "evidence": [],
            "assumptions": [],
            "data_limitations": [],
            "suggested_followups": []
            if intent != "greeting"
            else [
                "What is my net worth?",
                "How much did I spend on food last month?",
                "What's my health score?",
            ],
            "question": safe_question,
            "generated_at": datetime.now(UTC).isoformat(),
            "conversation_id": conversation_id,
            "ai": {"mode": "smalltalk", "provider": None, "reason": f"{intent}: answered without your data"},
        }
    if not is_in_scope(safe_question, follow_up=bool(conversation_id)):
        return {
            "intent": "out_of_scope",
            "answer": OUT_OF_SCOPE_ANSWER,
            "metrics": [],
            "visualization": {"type": "none", "title": "", "data": []},
            "insights": [],
            "evidence": [],
            "assumptions": [],
            "data_limitations": [],
            "suggested_followups": [
                "How much did I spend on food last month?",
                "What is my net worth?",
                "What's my health score?",
            ],
            "question": safe_question,
            "generated_at": datetime.now(UTC).isoformat(),
            "conversation_id": conversation_id,
            "ai": {
                "mode": "out_of_scope",
                "provider": None,
                "reason": "question is not about the user's finances",
            },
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

    salary_shock = any(w in text for w in ("lose my job", "lost my job", "laid off", "job loss")) or (
        any(w in text for w in ("what if", "what happens if"))
        and any(w in text for w in ("salary", "income", "job", "paycheck"))
    )
    if "delay" in text or salary_shock or "what happens if" in text:
        return "scenario_simulation", period
    if "budget" in text:
        return "budget_suggestion", "last_month" if period == "last_3_months" else period
    if ("3 month" in text or "three month" in text) and any(w in text for w in ("compare", "trend", "last")):
        return "trend_comparison", "last_month"
    if any(w in text for w in ("anomal", "unusual", "fraud", "suspicious", "odd charge", "strange")):
        return "anomaly_investigation", period
    if any(w in text for w in ("increase", "went up", "rise", "rose", "higher")) and any(
        w in text for w in ("why", "expense", "spend", "spent", "cost", "category")
    ):
        return "expense_change", period
    if any(
        w in text for w in ("breakup", "break-up", "breakdown", "break down", "by category", "category split")
    ):
        return "category_breakdown", period
    if "report" in text or "summary" in text or "summarise" in text or "summarize" in text:
        return "report_generation", period
    if _focus_category(text) == "food":
        return "spending_analysis", period
    if "compare" in text or "versus" in text or " vs" in text:
        return "period_comparison", period
    if "amazon" in text or "merchant" in text or "flipkart" in text:
        return "merchant_analysis", period
    if "runway" in text or ("balance" in text and "30" in text) or "last me" in text or "afford" in text:
        return "forecast", period
    spend_verb = any(w in text for w in ("spend", "spent", "pay ", "paid", "cost me", "buy", "bought"))
    if (
        spend_verb
        and any(brand in f"{text} " for brand in _BRANDS)
        and not any(w in text for w in ("subscription", "recurring"))
    ):
        return "merchant_analysis", period
    if any(w in text for w in ("recurring", "subscription", "netflix", "spotify", " emi")):
        return "recurring_payments", period
    if _focus_category(text):
        return "spending_analysis", period
    if "bill" in text or "due" in text:
        return "recurring_payments", period
    if "goal" in text:
        return "goal_progress", period
    if any(
        w in text
        for w in ("save", "saving", "cash flow", "cashflow", "income versus", "income", "earn", "salary")
    ):
        return "cash_flow", period
    if _focus_category(text) or "category" in text or "spend" in text or "spent" in text or "expense" in text:
        return "spending_analysis", period
    if any(
        w in text
        for w in (
            "net worth",
            "worth",
            "balance",
            "asset",
            "liabilit",
            "debt",
            "loan",
            "money do i",
            "cash do i",
            "how much money",
            "how much cash",
        )
    ):
        return "net_worth", period
    # Anything else that passed the scope guard is a question about overall
    # financial health: answer it from the calculated health score.
    return "financial_health", period


# Spoken or typed words -> the seeded category they mean (matched against category
# names, so "transport" finds "Transport" and "food" finds "Food & Dining").
_CATEGORY_WORDS = (
    ("food", ("food", "dining", "swiggy", "zomato", "restaurant", "eating out", "takeaway")),
    ("grocer", ("grocer", "bigbasket", "big basket", "blinkit", "zepto", "vegetable")),
    (
        "transport",
        ("transport", "uber", "ola", "cab", "taxi", "fuel", "petrol", "travel", "commute", "metro"),
    ),
    ("shopping", ("shopping", "clothes", "myntra")),
    ("utilit", ("utilit", "electricity", "water bill", "internet", "broadband", "phone bill", "mobile bill")),
    ("rent", ("rent", "housing")),
    ("health", ("healthcare", "medical", "medicine", "doctor", "hospital", "pharmacy")),
)


def _focus_category(text: str) -> str | None:
    text = text.lower()
    for needle, words in _CATEGORY_WORDS:
        if any(word in text for word in words):
            return needle
    return None


def execute_tool(db: Session, user: User, intent: str, period: str, question: str) -> dict:
    if intent == "spending_analysis":
        category = _focus_category(question)
        merchants = spending_by_merchant(db, user, period, category_name=category)
        categories = spending_by_category(db, user, period)
        return {"merchants": merchants, "categories": categories, "focus_category": category}
    if intent == "merchant_analysis":
        return spending_by_merchant(db, user, period)
    if intent == "expense_change":
        return {
            "overview": compute_overview(db, user, period),
            "changes": _category_changes(db, user, period),
        }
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
        text = question.lower()
        if any(w in text for w in ("lose my job", "lost my job", "laid off", "job loss")) or (
            "job" in text and any(w in text for w in ("what if", "what happens if"))
        ):
            return run_scenario(db, user, "job_loss")
        delay = 60 if "two month" in text or "2 month" in text else 30
        return run_scenario(db, user, "salary_delay", delay_days=delay)
    if intent in {
        "forecast",
        "anomaly_investigation",
        "recurring_payments",
        "financial_health",
        "report_generation",
        "net_worth",
        "goal_progress",
    }:
        return compute_overview(db, user, period)
    return compute_overview(db, user, period)


_ESSENTIAL_HINTS = (
    "health",
    "medical",
    "utilit",
    "rent",
    "housing",
    "grocer",
    "insurance",
    "education",
    "emi",
    "loan",
    "transport",
    "fuel",
)


def _rupees(value: object) -> str:
    return f"₹{float(value):,.0f}"


def _during(label: str) -> str:
    """'last month' / 'this month' read on their own; a date range needs 'in'."""
    text = label.lower()
    return text if text.startswith(("last ", "this ", "past ")) else f"in {text}"


_BRANDS = (
    "amazon",
    "flipkart",
    "swiggy",
    "zomato",
    "netflix",
    "spotify",
    "uber",
    "ola ",
    "bigbasket",
    "myntra",
    "zepto",
    "blinkit",
)


def _named_merchant(question: str, merchants: list[dict]) -> tuple[str | None, dict | None]:
    """The merchant the question names, and its ledger row (None if it had no spend)."""
    text = f" {question.lower()} "
    for item in merchants:
        first = re.split(r"[^a-z0-9]+", item["name"].lower())[0]
        if (
            len(first) >= 4
            and f" {first}" in text
            and first not in ("unknown", "restaurant", "dining", "food")
        ):
            return item["name"], item
    brand = next((b.strip() for b in _BRANDS if b in text), None)
    return (brand.title(), None) if brand else (None, None)


def _round_up(value: Decimal, step: int = 500) -> Decimal:
    return Decimal(math.ceil(float(value) / step) * step)


def _category_changes(db: Session, user: User, period: str) -> list[dict]:
    """Per-category spend for the period vs the window just before it."""
    tz = user.preferences.timezone if user.preferences else "Asia/Kolkata"
    start, end, _ = resolve_period(period, tz)
    prev_start, prev_end = _previous_window(start, end)

    def by_category(lo, hi) -> dict[str, Decimal]:
        txns = [
            t for t in db.scalars(_txns(db, user.id, lo, hi)) if t.transaction_type == TransactionType.debit
        ]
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
        label = result["categories"]["period"]["label"]
        top = categories[0] if categories else None
        focused = (
            next((item for item in categories if focus and focus in item["name"].lower()), None)
            if focus
            else None
        )
        named, row = _named_merchant(question, merchants)
        if named and row:
            answer = f"You spent {_rupees(row['amount'])} at {row['name']} {_during(label)}."
            if focused:
                answer += f" That's part of {_rupees(focused['amount'])} on {focused['name']}."
            metrics = [
                {"label": row["name"], "value": row["amount"]},
                {"label": "Total spend", "value": total},
            ]
            evidence = [{"label": m["name"], "value": m["amount"]} for m in merchants[:4]]
        elif named:
            answer = f"There was no {named} spending recorded {_during(label)}."
            metrics = [{"label": "Total spend", "value": total}]
        elif focus and not focused:
            answer = (
                f"There was no {focus} spending recorded {_during(label)}. Total spend was {_rupees(total)}."
            )
            metrics = [{"label": "Total spend", "value": total}]
        elif focused:
            top_merchant = merchants[0]["name"] if merchants else None
            answer = (
                f"You spent {_rupees(focused['amount'])} on {focused['name']} {_during(label)}, "
                f"{focused['share']}% of total spend ({_rupees(total)})."
            )
            metrics = [
                {"label": "This period", "value": focused["amount"]},
                {"label": "Share of spend", "value": f"{focused['share']}%"},
                {"label": "Total spend", "value": total},
            ]
            visualization = {
                "type": "bar",
                "title": f"Top {focused['name']} merchants",
                "data": merchants[:5],
            }
            evidence = [
                {"label": merchant["name"], "value": merchant["amount"]} for merchant in merchants[:4]
            ]
            if top_merchant:
                share = merchants[0].get("share")
                share_text = f" ({float(share):.0f}% of this category)" if share is not None else ""
                insights = [
                    f"Top merchant is {top_merchant}{share_text}.",
                    *(
                        [f"Next is {merchants[1]['name']} at {_rupees(merchants[1]['amount'])}."]
                        if len(merchants) > 1
                        else []
                    ),
                ]
            else:
                insights = ["No merchant split available for this period."]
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
                f"Top merchant overall is {merchants[0]['name']}."
                if merchants
                else "No merchant split available.",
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
                names = " and ".join(f"{c['name']} (+{_rupees(c['delta'])})" for c in risers[:2])
                answer += f" The biggest increases came from {names}."
        insights = [
            f"{c['name']}: {_rupees(c['previous'])} → {_rupees(c['current'])} (+{_rupees(c['delta'])})"
            for c in risers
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
            answer = f"You spent {_rupees(categories['total'])} across {len(items)} {'category' if len(items) == 1 else 'categories'} in {label}. Here's the breakup:"
            insights = [
                f"{item['name']} — {_rupees(item['amount'])} ({item['share']}%)" for item in items[:6]
            ]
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
            metrics = [{"label": "Avg monthly spend", "value": str(avg.quantize(Decimal("1")))}]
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
        if result.get("scenario_type") == "job_loss":
            lead = "If you lost your job for 3 months"
        else:
            lead = f"If your salary is delayed by {result.get('delay_days') or 30} days"
        answer = (
            f"{lead}, your projected lowest balance is {_rupees(result['lowest_balance'])} "
            f"with a {result['risk_level'].lower()} risk level. This is a simulation, not a guarantee."
        )
        metrics = [
            {"label": "Lowest balance", "value": result["lowest_balance"]},
            {"label": "Runway after", "value": result["runway_after"]},
            {"label": "Risk", "value": result["risk_level"]},
        ]
        visualization = {"type": "line", "title": "Projected balance", "data": result["projection"]}
    elif intent == "period_comparison":
        left, right = result["left"], result["right"]
        before, after = Decimal(left["total"]), Decimal(right["total"])
        answer = (
            f"You spent {_rupees(before)} {_during(left['period']['label'])} and "
            f"{_rupees(after)} {_during(right['period']['label'])} so far."
        )
        risers = [c for c in result["changes"] if Decimal(c["delta"]) > 0][:2]
        if risers:
            answer += (
                " Biggest increase: "
                + " and ".join(f"{c['name']} (+{_rupees(c['delta'])})" for c in risers)
                + "."
            )
        insights = [
            f"{c['name']}: {_rupees(c['previous'])} → {_rupees(c['current'])}" for c in result["changes"][:5]
        ]
        metrics = [
            {"label": left["period"]["label"], "value": left["total"]},
            {"label": right["period"]["label"], "value": right["total"]},
        ]
        visualization = {
            "type": "bar",
            "title": "Category change",
            "data": [{"name": c["name"], "delta": c["delta"]} for c in result["changes"][:6]],
        }
        result = right
    elif intent == "merchant_analysis":
        items = result["items"]
        label = result["period"]["label"]
        named, row = _named_merchant(question, items)
        if named and row:
            answer = f"You spent {_rupees(row['amount'])} at {row['name']} {_during(label)}, {row['share']:.0f}% of your spending."
            insights = [f"{item['name']} — {_rupees(item['amount'])}" for item in items[:5]]
        elif named:
            answer = f"There was no {named} spending recorded {_during(label)}."
        elif items:
            top = items[0]
            answer = f"Your top merchant {_during(label)} was {top['name']} at {_rupees(top['amount'])} ({top['share']:.0f}% of spend)."
            insights = [f"{item['name']} — {_rupees(item['amount'])}" for item in items[:5]]
        else:
            answer = f"No merchant spending recorded {_during(label)}."
        metrics = [{"label": "Total spend", "value": result["total"]}]
        visualization = {"type": "bar", "title": "Top merchants", "data": items[:5]}
    elif "kpis" in result:
        kpis = result["kpis"]
        health = result["health"]
        if intent == "forecast":
            runway = kpis.get("runway_months")
            if runway is None:
                answer = f"Liquid savings are {_rupees(kpis['liquid_savings'])}; runway can't be worked out because there is no essential spend in this period."
            else:
                answer = (
                    f"Your liquid savings of {_rupees(kpis['liquid_savings'])} cover about {float(runway):.1f} months "
                    f"of essential spending."
                )
            if "afford" in question.lower():
                answer += f" Last period you saved {_rupees(kpis['net_cash_flow'])}; keep any big purchase within that so your runway holds."
            metrics = [
                {"label": "Liquid savings", "value": kpis["liquid_savings"]},
                {"label": "Runway (months)", "value": runway},
            ]
        elif intent == "anomaly_investigation":
            alerts = result.get("anomalies", [])
            open_alerts = [a for a in alerts if a.get("status") == "open"]
            if open_alerts:
                first = open_alerts[0]
                answer = (
                    f"You have {len(open_alerts)} unusual {'transaction' if len(open_alerts) == 1 else 'transactions'} to review. "
                    f"The latest is {first['title']}: {_rupees(first['actual_amount'])} against a usual {_rupees(first['baseline_amount'])}."
                )
                insights = [
                    f"{a['title']} — {_rupees(a['actual_amount'])} ({a['severity']})" for a in open_alerts[:5]
                ]
            else:
                answer = "There are no open anomalies on your account right now."
            metrics = [{"label": "Open anomalies", "value": len(open_alerts)}]
        elif intent == "recurring_payments":
            bills = result.get("upcoming_bills", [])
            text = question.lower()
            named_bill = next(
                (
                    b
                    for b in bills
                    if (first := re.split(r"[^a-z0-9]+", b["name"].lower())[0])
                    and len(first) >= 4
                    and first in text
                ),
                None,
            )
            if named_bill:
                answer = (
                    f"{named_bill['name']} costs {_rupees(named_bill['expected_amount'])} {named_bill['frequency']}, "
                    f"about {_rupees(named_bill['annualized_cost'])} a year."
                )
                if named_bill.get("next_date"):
                    answer += f" The next charge is on {named_bill['next_date']}."
                if "stop" in text or "cancel" in text or "should i" in text:
                    answer += " Cancelling it would save that amount; whether to keep it is your call."
                metrics = [
                    {"label": named_bill["name"], "value": named_bill["expected_amount"]},
                    {"label": "Per year", "value": named_bill["annualized_cost"]},
                ]
            elif bills:
                monthly = sum(Decimal(b["expected_amount"]) for b in bills if b.get("frequency") == "monthly")
                answer = f"You have {len(bills)} recurring payments" + (
                    f", about {_rupees(monthly)} a month." if monthly else "."
                )
                nxt = min(
                    (b for b in bills if b.get("next_date")), key=lambda b: b["next_date"], default=None
                )
                if nxt:
                    answer += (
                        f" Next is {nxt['name']} for {_rupees(nxt['expected_amount'])} on {nxt['next_date']}."
                    )
                insights = [
                    f"{b['name']} — {_rupees(b['expected_amount'])} {b['frequency']}" for b in bills[:6]
                ]
            else:
                answer = "No recurring payments were found in your data."
            metrics = [{"label": "Recurring payments", "value": len(bills)}]
        elif intent == "goal_progress":
            goals = result.get("goals", [])
            if goals:
                answer = (
                    "Your goals: "
                    + "; ".join(
                        f"{g['name']} is {g['progress']:.0f}% done ({_rupees(g['current_amount'])} of {_rupees(g['target_amount'])})"
                        for g in goals[:3]
                    )
                    + "."
                )
                answer += f" You saved {_rupees(kpis['net_cash_flow'])} last period towards them."
            else:
                answer = (
                    f"You haven't set any goals yet. Last period you saved {_rupees(kpis['net_cash_flow'])}."
                )
            metrics = [{"label": "Saved", "value": kpis["net_cash_flow"]}]
        elif intent == "net_worth":
            answer = (
                f"Your net worth is {_rupees(kpis['net_worth'])}: assets of {_rupees(kpis['total_assets'])} "
                f"minus liabilities of {_rupees(kpis['total_liabilities'])}. Liquid savings are {_rupees(kpis['liquid_savings'])}."
            )
            metrics = [
                {"label": "Net worth", "value": kpis["net_worth"]},
                {"label": "Assets", "value": kpis["total_assets"]},
                {"label": "Liabilities", "value": kpis["total_liabilities"]},
            ]
        elif intent == "report_generation":
            label = result["period"]["label"]
            answer = (
                f"{_during(label)[0].upper()}{_during(label)[1:]} you earned {_rupees(kpis['income'])}, spent {_rupees(kpis['expenses'])} and saved "
                f"{_rupees(kpis['net_cash_flow'])}. Your health score is {health['score']} ({health['label']}) "
                f"and net worth is {_rupees(kpis['net_worth'])}."
            )
            metrics = [
                {"label": "Income", "value": kpis["income"]},
                {"label": "Expenses", "value": kpis["expenses"]},
                {"label": "Health score", "value": health["score"]},
            ]
        else:
            # financial_health: the calculated score and what drives it.
            answer = f"Your financial health score is {health['score']} out of 100 ({health['label']})."
            good = [f["label"] for f in health.get("flags", []) if f.get("ok")]
            bad = [f["label"] for f in health.get("flags", []) if not f.get("ok")]
            if bad:
                answer += " To improve it: " + ", ".join(bad).lower() + "."
            elif good:
                answer += " " + ", ".join(good[:2]) + "."
            insights = [f"{'✓' if f.get('ok') else '!'} {f['label']}" for f in health.get("flags", [])]
            metrics = [
                {"label": "Health score", "value": health["score"]},
                {"label": "Net worth", "value": kpis["net_worth"]},
                {
                    "label": "Savings rate",
                    "value": f"{kpis['savings_rate']}%" if kpis.get("savings_rate") is not None else "—",
                },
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
            "generated_at": datetime.now(UTC).isoformat(),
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
        "generated_at": datetime.now(UTC).isoformat(),
        "period": overview["period"],
        "kpis": overview["kpis"],
        "health": overview["health"],
        "categories": categories["items"],
        "anomalies": overview["anomalies"],
        "methodology": "Totals are summed from signed transactions with Decimal arithmetic.",
        "assumptions": [
            "Last complete month is the default reporting window when the current month is still short."
        ],
        "data_limitations": overview["data_limitations"],
        "provenance": overview["provenance"],
    }
    return payload
