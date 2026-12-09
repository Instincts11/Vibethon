"""Copilot grounding: answer only questions about the user's own finances, route each
one to the tool that computes it, and never fall back to a guess.

This is the golden set the voice agent relies on. Every in-scope question must get
an answer built from the ledger or the calculated health score; every off-topic
question must be refused without touching the database or the language model.
"""

from collections.abc import Iterator

import pytest
from sqlalchemy import create_engine, func, select
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import get_settings
from app.database.session import Base
from app.models.user import User
from app.services import intelligence
from app.services.finance import compute_overview
from app.services.intelligence import OUT_OF_SCOPE_ANSWER, chat, detect_intent, is_in_scope
from app.services.seed import seed_demo

IN_SCOPE = [
    "How much did I spend on food last month?",
    # Household phrasing: "we" and "our" are the user too.
    "What bills are due next?",
    "Can we afford a 50000 vacation?",
    "Are we on track for our goals?",
    "Did we pay the electricity bill?",
    "How much did I save last month?",
    "What is my net worth?",
    "What's my health score?",
    "Any anomalies?",
    "What is my runway?",
    "Should I stop my Netflix subscription?",
    "Which merchants drove dining spend?",
    "Why did my expenses increase versus the previous period?",
    "Which category increased the most?",
    "Will I have enough savings in 3 months?",
    "What happens if my salary is delayed by 30 days?",
    "How can I reach my ₹5 lakh goal in 1 year?",
    "Food spend this month?",
    "Compare last month versus this month",
    "Show my spending breakup",
    "Generate my monthly report",
    "How much money do I have?",
    "Did I pay my bills?",
    "Is anything unusual in my account?",
    "What if I lose my job?",
    "Give me a category breakdown",
    "How much on food?",
    "Salary delayed 30 days?",
    "Savings in 3 months?",
    "what's my score",
    "How healthy are my finances?",
    "Do I have any recurring payments?",
    "How much did I pay Swiggy?",
    "What did I buy on Amazon last month?",
    "How much rent did we pay?",
    "Can I afford a new phone?",
    "How much cash do I have?",
    "What is my balance",
]

OUT_OF_SCOPE = [
    "What's the weather today?",
    "Tell me a joke",
    "Who won the cricket match?",
    "What's the cricket score?",
    "Where can I get good food in Mumbai?",
    "What if it rains tomorrow?",
    "Write a poem about the sea",
    "What is the capital of France?",
    "Who is the prime minister?",
    "Play some music",
    "What time is it?",
    "How do I cook biryani?",
    "Explain quantum physics",
    "What's the price of bitcoin today?",
    "Translate hello to Hindi",
    "Tell me about Amazon the company",
    "What is the risk of a storm?",
    "Recommend a Netflix show",
    "Book an Uber to the airport",
    "How tall is Mount Everest?",
    "Hey",
    "asdf qwer",
    "How much does gold cost?",
    "Should I invest in gold?",
    "What is the best food in Delhi?",
    "How many people live in India?",
    "Did the price of gold rise?",
    "Who has the most followers on Instagram?",
    "Give me a health tip",
    "How do I lose weight?",
    "What's the score in the football game?",
    "",
]

# Each question must reach the tool that actually computes its answer.
ROUTES = {
    "How much did I spend on food last month?": "spending_analysis",
    "How much did I save last month?": "cash_flow",
    "What is my net worth?": "net_worth",
    "What's my health score?": "financial_health",
    "Any anomalies?": "anomaly_investigation",
    "Is anything unusual in my account?": "anomaly_investigation",
    "What is my runway?": "forecast",
    "Can I afford a new phone?": "forecast",
    "Should I stop my Netflix subscription?": "recurring_payments",
    "Did I pay my bills?": "recurring_payments",
    "Which category increased the most?": "expense_change",
    "Why did my expenses increase versus the previous period?": "expense_change",
    "What happens if my salary is delayed by 30 days?": "scenario_simulation",
    "What if I lose my job?": "scenario_simulation",
    "How can I reach my ₹5 lakh goal in 1 year?": "goal_progress",
    "Compare last month versus this month": "period_comparison",
    "Show my spending breakup": "category_breakdown",
    "Generate my monthly report": "report_generation",
    "How much money do I have?": "net_worth",
    "What is my balance": "net_worth",
    "How much rent did we pay?": "spending_analysis",
    "How much did I spend on transport?": "spending_analysis",
    "What did I buy on Amazon last month?": "merchant_analysis",
    "How much did I spend on Netflix?": "merchant_analysis",
    "How much did I spend on Flipkart?": "merchant_analysis",
    "How much did I pay Swiggy?": "spending_analysis",
}


@pytest.mark.parametrize("question", IN_SCOPE)
def test_finance_questions_are_in_scope(question: str) -> None:
    assert is_in_scope(question)


@pytest.mark.parametrize("question", OUT_OF_SCOPE)
def test_off_topic_questions_are_refused(question: str) -> None:
    assert not is_in_scope(question)


def test_a_short_follow_up_counts_inside_a_conversation() -> None:
    assert not is_in_scope("And what about transport?")
    assert is_in_scope("And what about transport?", follow_up=True)
    # A follow-up still has to be about money: chit-chat stays out.
    assert not is_in_scope("Tell me a joke", follow_up=True)
    assert is_in_scope("What about rent?", follow_up=True)
    assert is_in_scope("Transport?", follow_up=True)
    # A full new question gets no benefit of the doubt from the conversation.
    assert not is_in_scope("Where can I get good food in Mumbai?", follow_up=True)
    assert not is_in_scope("Recommend a Netflix show for tonight", follow_up=True)


@pytest.mark.parametrize(("question", "intent"), sorted(ROUTES.items()))
def test_questions_route_to_the_tool_that_computes_them(question: str, intent: str) -> None:
    assert detect_intent(question)[0] == intent


@pytest.fixture()
def db() -> Iterator[Session]:
    engine = create_engine("sqlite:///:memory:", connect_args={"check_same_thread": False})
    Base.metadata.create_all(engine)
    session = sessionmaker(bind=engine, future=True)()
    yield session
    session.close()
    engine.dispose()


@pytest.fixture()
def demo(db: Session, monkeypatch: pytest.MonkeyPatch) -> User:
    monkeypatch.setattr(get_settings(), "ai_provider", "none")
    return seed_demo(db)


def _conversation_rows(db: Session) -> int:
    from app.models.intelligence import ConversationMessage

    return db.scalar(select(func.count()).select_from(ConversationMessage)) or 0


def test_off_topic_chat_is_refused_without_storing_or_calling_the_model(
    db: Session, demo: User, monkeypatch: pytest.MonkeyPatch
) -> None:
    def no_llm(*_args, **_kwargs):
        raise AssertionError("an off-topic question must never reach the language model")

    monkeypatch.setattr("app.services.copilot_ai.narrate", no_llm)
    before = _conversation_rows(db)
    reply = chat(db, demo, "What's the weather in Mumbai today?")
    assert reply["intent"] == "out_of_scope"
    assert reply["answer"] == OUT_OF_SCOPE_ANSWER
    assert reply["ai"]["mode"] == "out_of_scope"
    assert reply["metrics"] == [] and reply["insights"] == []
    assert _conversation_rows(db) == before


@pytest.mark.parametrize("question", IN_SCOPE)
def test_every_in_scope_answer_is_computed_not_generic(db: Session, demo: User, question: str) -> None:
    reply = chat(db, demo, question)
    assert reply["intent"] not in ("out_of_scope", "safety_block")
    assert reply["answer"] and "deterministic services" not in reply["answer"]
    # Grounded: every answer quotes a figure (₹ amount, %, score or count) from the data.
    assert any(ch.isdigit() for ch in reply["answer"]), reply["answer"]


def test_health_answer_quotes_the_calculated_score(db: Session, demo: User) -> None:
    health = compute_overview(db, demo, "last_month")["health"]
    reply = chat(db, demo, "What's my health score?")
    assert f"{health['score']} out of 100" in reply["answer"]
    assert health["label"] in reply["answer"]


def test_net_worth_answer_matches_the_overview(db: Session, demo: User) -> None:
    kpis = compute_overview(db, demo, "last_month")["kpis"]
    reply = chat(db, demo, "What is my net worth?")
    assert intelligence._rupees(kpis["net_worth"]) in reply["answer"]


def test_food_answer_matches_the_ledger(db: Session, demo: User) -> None:
    overview = compute_overview(db, demo, "last_month")
    food = next(item for item in overview["spending_by_category"] if "food" in item["name"].lower())
    reply = chat(db, demo, "How much did I spend on food last month?")
    assert intelligence._rupees(food["amount"]) in reply["answer"]


def test_a_category_with_no_spend_says_so_instead_of_guessing(db: Session, demo: User) -> None:
    reply = chat(db, demo, "How much did I spend on healthcare this month?")
    assert reply["intent"] == "spending_analysis"
    # Either the real figure for Healthcare, or a plain "no healthcare spending".
    assert "Healthcare" in reply["answer"] or "no health spending" in reply["answer"]
    assert "Highest spend category" not in reply["answer"]


def test_a_named_merchant_gets_its_own_figure(db: Session, demo: User) -> None:
    reply = chat(db, demo, "What did I buy on Amazon last month?")
    assert "Amazon" in reply["answer"] and "₹" in reply["answer"]
    swiggy = chat(db, demo, "How much did I pay Swiggy?")
    assert "Swiggy" in swiggy["answer"]


def test_a_merchant_with_no_spend_says_so(db: Session, demo: User) -> None:
    reply = chat(db, demo, "How much did I spend on Flipkart?")
    assert reply["answer"].startswith("There was no Flipkart spending")


def test_a_named_subscription_is_answered_from_recurring_payments(db: Session, demo: User) -> None:
    reply = chat(db, demo, "Should I stop my Netflix subscription?")
    assert reply["answer"].startswith("Netflix costs ₹")
    assert "a year" in reply["answer"]


def test_job_loss_runs_the_job_loss_simulation(db: Session, demo: User) -> None:
    reply = chat(db, demo, "What if I lose my job?")
    assert reply["answer"].startswith("If you lost your job for 3 months")
    assert "not a guarantee" in reply["answer"]


@pytest.mark.parametrize(
    "closing",
    [
        "Thank you",
        "Thanks a lot!",
        "Okay thank you so much for your help",
        "Appreciate it",
        "That's all I needed, thanks",
    ],
)
def test_a_thank_you_gets_a_warm_goodbye_not_a_refusal(db: Session, demo: User, closing: str) -> None:
    reply = chat(db, demo, closing)
    assert reply["intent"] == "thanks"
    assert reply["answer"].startswith("You're very welcome!") and "Come back anytime" in reply["answer"]
    assert reply["ai"]["mode"] == "smalltalk"


@pytest.mark.parametrize(
    "closing", ["Bye", "That's all", "I'm done", "No thanks", "Have a nice day", "Good night"]
)
def test_other_endings_get_a_warm_goodbye(db: Session, demo: User, closing: str) -> None:
    reply = chat(db, demo, closing)
    assert reply["intent"] == "goodbye" and "Come back anytime" in reply["answer"]


def test_greeting_is_welcomed_not_refused(db: Session, demo: User) -> None:
    reply = chat(db, demo, "Hello")
    assert reply["intent"] == "greeting" and reply["suggested_followups"]


@pytest.mark.parametrize(
    "question", ["Thanks, now show my bills", "Thank you, how much did I save last month?"]
)
def test_thanks_followed_by_a_question_is_answered(db: Session, demo: User, question: str) -> None:
    reply = chat(db, demo, question)
    assert reply["intent"] not in ("thanks", "goodbye", "out_of_scope")


def test_off_topic_is_still_refused_after_the_new_turns(db: Session, demo: User) -> None:
    assert chat(db, demo, "Tell me a joke")["intent"] == "out_of_scope"
