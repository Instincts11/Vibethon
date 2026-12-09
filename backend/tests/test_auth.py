from datetime import date
from decimal import Decimal

from fastapi import HTTPException
from sqlalchemy import create_engine, func, select
from sqlalchemy.orm import Session, sessionmaker

from app.core.security import (
    TokenError,
    create_access_token,
    decode_access_token,
    hash_password,
    verify_password,
)
from app.database.session import Base
from app.models.enums import AccountType, TransactionType
from app.models.finance import FinancialAccount, Transaction
from app.models.user import User
from app.services.accounts import authenticate, register_account
from app.services.finance import compute_overview


def _db() -> Session:
    engine = create_engine("sqlite:///:memory:", connect_args={"check_same_thread": False})
    Base.metadata.create_all(engine)
    return sessionmaker(bind=engine, future=True)()


def test_password_hash_round_trip() -> None:
    stored = hash_password("correct-horse")
    assert verify_password("correct-horse", stored)
    assert not verify_password("wrong-horse", stored)
    assert not verify_password("correct-horse", None)


def test_access_token_identifies_the_account() -> None:
    token = create_access_token("user-123")
    assert decode_access_token(token) == "user-123"
    try:
        decode_access_token(token + "x")
    except TokenError as exc:
        assert exc.message == "Sign in required."
    else:
        raise AssertionError("tampered token was accepted")


def test_register_and_login_are_scoped_to_that_account() -> None:
    db = _db()
    amal = register_account(db, "Amal V R", "amal@example.com", "password123")
    register_account(db, "Arjun V R", "arjun@example.com", "password123")
    signed_in = authenticate(db, "Amal@Example.com", "password123")
    assert signed_in.id == amal.id
    assert decode_access_token(create_access_token(signed_in.id)) == amal.id

    account = FinancialAccount(
        user_id=amal.id,
        name="Savings",
        account_type=AccountType.savings,
        current_balance=Decimal("1000.00"),
    )
    db.add(account)
    db.flush()
    db.add(
        Transaction(
            user_id=amal.id,
            account_id=account.id,
            txn_date=date(2026, 12, 1),
            description="Only Amal",
            original_description="ONLY AMAL",
            debit=Decimal("100.00"),
            credit=Decimal("0.00"),
            signed_amount=Decimal("-100.00"),
            transaction_type=TransactionType.debit,
        )
    )
    db.commit()
    arjun = db.scalar(select(User).where(User.email == "arjun@example.com"))
    assert arjun is not None
    amal_view = compute_overview(db, amal, "auto", date(2026, 12, 1), date(2026, 12, 5))
    arjun_view = compute_overview(db, arjun, "auto", date(2026, 12, 1), date(2026, 12, 5))
    assert any(item["description"] == "Only Amal" for item in amal_view["recent_transactions"])
    assert all(item["description"] != "Only Amal" for item in arjun_view["recent_transactions"])
    db.close()


def test_duplicate_email_and_bad_password_are_rejected() -> None:
    db = _db()
    register_account(db, "Amal V R", "amal@example.com", "password123")
    try:
        register_account(db, "Amal Again", "amal@example.com", "password123")
    except HTTPException as exc:
        assert exc.status_code == 409
    else:
        raise AssertionError("duplicate email was accepted")
    try:
        authenticate(db, "amal@example.com", "nope-nope")
    except HTTPException as exc:
        assert exc.status_code == 401
    else:
        raise AssertionError("wrong password was accepted")
    db.close()


def test_demo_sessions_are_prefilled_and_private_to_each_visitor() -> None:
    from app.services.accounts import start_demo_session

    db = _db()
    first = start_demo_session(db)
    second = start_demo_session(db)

    assert first.id != second.id
    assert first.is_demo and second.is_demo
    assert first.password_hash is None
    for user in (first, second):
        count = db.scalar(select(func.count()).select_from(Transaction).where(Transaction.user_id == user.id))
        assert count and count > 0

    # Nobody can sign into a demo twin with a password, even an empty one.
    try:
        authenticate(db, first.email, "anything")
    except HTTPException as exc:
        assert exc.status_code == 401
    else:
        raise AssertionError("a demo twin accepted a password")
