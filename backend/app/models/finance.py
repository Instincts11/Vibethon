from datetime import date, datetime
from decimal import Decimal
from typing import ClassVar
from uuid import uuid4

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    Enum,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    Text,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.session import Base
from app.models.enums import AccountType, DataProvenance, TransactionSource, TransactionType


class FinancialAccount(Base):
    __tablename__ = "financial_accounts"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    name: Mapped[str] = mapped_column(String(128))
    institution: Mapped[str | None] = mapped_column(String(128), nullable=True)
    account_type: Mapped[AccountType] = mapped_column(Enum(AccountType))
    currency: Mapped[str] = mapped_column(String(8), default="INR")
    current_balance: Mapped[Decimal] = mapped_column(Numeric(18, 2), default=Decimal("0.00"))
    is_liquid: Mapped[bool] = mapped_column(Boolean, default=True)
    provenance: Mapped[DataProvenance] = mapped_column(Enum(DataProvenance), default=DataProvenance.manual)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    # Optimistic lock: every UPDATE checks and bumps this, so two writers that
    # read the same balance can't both commit (the loser gets StaleDataError → 409).
    version: Mapped[int] = mapped_column(Integer, nullable=False, default=1, server_default="1")

    __mapper_args__: ClassVar[dict] = {"version_id_col": version}


class TransactionCategory(Base):
    __tablename__ = "transaction_categories"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    user_id: Mapped[str | None] = mapped_column(ForeignKey("users.id"), nullable=True, index=True)
    name: Mapped[str] = mapped_column(String(64))
    kind: Mapped[str] = mapped_column(String(16), default="expense")
    color: Mapped[str] = mapped_column(String(16), default="#7c3aed")
    is_essential: Mapped[bool] = mapped_column(Boolean, default=False)


class Merchant(Base):
    __tablename__ = "merchants"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    canonical_name: Mapped[str] = mapped_column(String(128), index=True)
    brand: Mapped[str | None] = mapped_column(String(128), nullable=True)
    default_category_id: Mapped[str | None] = mapped_column(
        ForeignKey("transaction_categories.id"), nullable=True
    )


class MerchantAlias(Base):
    __tablename__ = "merchant_aliases"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    merchant_id: Mapped[str] = mapped_column(ForeignKey("merchants.id"), index=True)
    alias: Mapped[str] = mapped_column(String(255), index=True)


class Transaction(Base):
    __tablename__ = "transactions"
    __table_args__ = (
        Index("ix_txn_user_date", "user_id", "txn_date"),
        Index("ix_txn_user_merchant", "user_id", "merchant_id"),
        Index("ix_txn_user_category", "user_id", "category_id"),
        CheckConstraint("debit >= 0", name="ck_txn_debit_non_negative"),
        CheckConstraint("credit >= 0", name="ck_txn_credit_non_negative"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    account_id: Mapped[str] = mapped_column(ForeignKey("financial_accounts.id"), index=True)
    txn_date: Mapped[date] = mapped_column(Date, index=True)
    description: Mapped[str] = mapped_column(String(512))
    original_description: Mapped[str] = mapped_column(String(512))
    merchant_id: Mapped[str | None] = mapped_column(ForeignKey("merchants.id"), nullable=True)
    counterparty: Mapped[str | None] = mapped_column(String(255), nullable=True)
    category_id: Mapped[str | None] = mapped_column(ForeignKey("transaction_categories.id"), nullable=True)
    debit: Mapped[Decimal] = mapped_column(Numeric(18, 2), default=Decimal("0.00"))
    credit: Mapped[Decimal] = mapped_column(Numeric(18, 2), default=Decimal("0.00"))
    signed_amount: Mapped[Decimal] = mapped_column(Numeric(18, 2))
    currency: Mapped[str] = mapped_column(String(8), default="INR")
    account_balance: Mapped[Decimal | None] = mapped_column(Numeric(18, 2), nullable=True)
    transaction_type: Mapped[TransactionType] = mapped_column(Enum(TransactionType))
    source: Mapped[TransactionSource] = mapped_column(
        Enum(TransactionSource), default=TransactionSource.manual
    )
    import_batch_id: Mapped[str | None] = mapped_column(ForeignKey("import_batches.id"), nullable=True)
    categorization_confidence: Mapped[Decimal | None] = mapped_column(Numeric(5, 4), nullable=True)
    needs_review: Mapped[bool] = mapped_column(Boolean, default=False)
    is_duplicate: Mapped[bool] = mapped_column(Boolean, default=False)
    is_verified: Mapped[bool] = mapped_column(Boolean, default=False)
    provenance: Mapped[DataProvenance] = mapped_column(Enum(DataProvenance), default=DataProvenance.manual)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    account: Mapped[FinancialAccount] = relationship()
    merchant: Mapped[Merchant | None] = relationship()
    category: Mapped[TransactionCategory | None] = relationship()


class IncomeSource(Base):
    __tablename__ = "income_sources"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    name: Mapped[str] = mapped_column(String(128))
    monthly_amount: Mapped[Decimal] = mapped_column(Numeric(18, 2))
    cadence: Mapped[str] = mapped_column(String(32), default="monthly")
    provenance: Mapped[DataProvenance] = mapped_column(Enum(DataProvenance), default=DataProvenance.manual)


class Asset(Base):
    __tablename__ = "assets"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    name: Mapped[str] = mapped_column(String(128))
    asset_type: Mapped[str] = mapped_column(String(64))
    current_value: Mapped[Decimal] = mapped_column(Numeric(18, 2))
    is_liquid: Mapped[bool] = mapped_column(Boolean, default=False)
    provenance: Mapped[DataProvenance] = mapped_column(Enum(DataProvenance), default=DataProvenance.manual)


class Liability(Base):
    __tablename__ = "liabilities"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    name: Mapped[str] = mapped_column(String(128))
    liability_type: Mapped[str] = mapped_column(String(64))
    outstanding_amount: Mapped[Decimal] = mapped_column(Numeric(18, 2))
    emi_amount: Mapped[Decimal | None] = mapped_column(Numeric(18, 2), nullable=True)
    interest_rate: Mapped[Decimal | None] = mapped_column(Numeric(7, 4), nullable=True)
    provenance: Mapped[DataProvenance] = mapped_column(Enum(DataProvenance), default=DataProvenance.manual)


class Budget(Base):
    __tablename__ = "budgets"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    name: Mapped[str] = mapped_column(String(128))
    period: Mapped[str] = mapped_column(String(32), default="monthly")
    provenance: Mapped[DataProvenance] = mapped_column(Enum(DataProvenance), default=DataProvenance.manual)

    categories: Mapped[list["BudgetCategory"]] = relationship(back_populates="budget")


class BudgetCategory(Base):
    __tablename__ = "budget_categories"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    budget_id: Mapped[str] = mapped_column(ForeignKey("budgets.id"), index=True)
    category_id: Mapped[str] = mapped_column(ForeignKey("transaction_categories.id"))
    limit_amount: Mapped[Decimal] = mapped_column(Numeric(18, 2))

    budget: Mapped[Budget] = relationship(back_populates="categories")
    category: Mapped[TransactionCategory] = relationship()


class FinancialGoal(Base):
    __tablename__ = "financial_goals"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    name: Mapped[str] = mapped_column(String(128))
    target_amount: Mapped[Decimal] = mapped_column(Numeric(18, 2))
    current_amount: Mapped[Decimal] = mapped_column(Numeric(18, 2), default=Decimal("0.00"))
    target_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    icon: Mapped[str | None] = mapped_column(String(32), nullable=True)
    provenance: Mapped[DataProvenance] = mapped_column(Enum(DataProvenance), default=DataProvenance.manual)


class RecurringPayment(Base):
    __tablename__ = "recurring_payments"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    merchant_id: Mapped[str | None] = mapped_column(ForeignKey("merchants.id"), nullable=True)
    name: Mapped[str] = mapped_column(String(128))
    expected_amount: Mapped[Decimal] = mapped_column(Numeric(18, 2))
    frequency: Mapped[str] = mapped_column(String(32))
    next_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    annualized_cost: Mapped[Decimal] = mapped_column(Numeric(18, 2), default=Decimal("0.00"))
    confidence: Mapped[Decimal] = mapped_column(Numeric(5, 4), default=Decimal("0.80"))
    is_confirmed: Mapped[bool] = mapped_column(Boolean, default=False)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
