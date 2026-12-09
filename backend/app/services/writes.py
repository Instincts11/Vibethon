from datetime import date, datetime
from decimal import Decimal, InvalidOperation

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.money import money
from app.models.enums import AccountType, AnomalyStatus, DataProvenance, TransactionSource, TransactionType
from app.models.finance import (
    Asset,
    Budget,
    BudgetCategory,
    FinancialAccount,
    FinancialGoal,
    IncomeSource,
    Liability,
    Merchant,
    RecurringPayment,
    Transaction,
    TransactionCategory,
)
from app.models.intelligence import AnomalyEvent, ImportBatch
from app.models.user import User
from app.services.finance import _account_payload, _txn_payload
from app.services.seed import CATEGORY_DEFS

# Description keyword → (merchant display name, category name)
_IMPORT_HINTS: list[tuple[tuple[str, ...], str, str]] = [
    (("SALARY", "PAYROLL", "NEFT - COMPANY", "NEFT - TECH"), "Company Payroll", "Income"),
    (("SWIGGY",), "Swiggy", "Food & Dining"),
    (("ZOMATO",), "Zomato", "Food & Dining"),
    (("RESTAURANT", "DINING"), "Restaurant Dining", "Food & Dining"),
    (("AMAZON",), "Amazon.in", "Shopping"),
    (("BIGBASKET", "GROCERIES"), "BigBasket", "Groceries"),
    (("NETFLIX",), "Netflix", "Subscriptions"),
    (("SPOTIFY",), "Spotify", "Subscriptions"),
    (("BSES", "ELECTRICITY"), "BSES Electricity", "Utilities"),
    (("JIO",), "Jio Fiber", "Utilities"),
    (("METRO",), "Delhi Metro", "Transport"),
    (("UBER",), "Uber", "Transport"),
    (("RENT",), "Rent", "Rent"),
    (("HEALTHCARE", "CLINIC", "HOSPITAL"), "Healthcare", "Healthcare"),
]


def create_account(
    db: Session,
    user: User,
    *,
    name: str,
    institution: str | None = None,
    account_type: str = "savings",
    current_balance: str | Decimal = "0",
) -> dict:
    try:
        kind = AccountType(account_type)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=f"Unsupported account_type: {account_type}") from exc

    account = FinancialAccount(
        user_id=user.id,
        name=name.strip(),
        institution=(institution or "").strip() or None,
        account_type=kind,
        current_balance=_as_money(current_balance),
        is_liquid=kind not in {AccountType.credit_card, AccountType.investment},
        provenance=DataProvenance.manual,
    )
    db.add(account)
    db.commit()
    db.refresh(account)
    return _account_payload(account)


def ensure_import_account(db: Session, user: User, account_id: str | None) -> FinancialAccount:
    if account_id:
        account = db.scalar(
            select(FinancialAccount).where(
                FinancialAccount.id == account_id, FinancialAccount.user_id == user.id
            )
        )
        if account is None:
            raise HTTPException(status_code=404, detail="Account not found.")
        return account

    existing = db.scalar(
        select(FinancialAccount)
        .where(FinancialAccount.user_id == user.id)
        .order_by(FinancialAccount.created_at.asc())
    )
    if existing:
        return existing

    account = FinancialAccount(
        user_id=user.id,
        name="Cash wallet",
        institution="Cash",
        account_type=AccountType.cash,
        current_balance=Decimal("0.00"),
        is_liquid=True,
        provenance=DataProvenance.manual,
    )
    db.add(account)
    db.flush()
    return account


def commit_import(
    db: Session,
    user: User,
    *,
    account_id: str | None,
    records: list[dict],
    filename: str | None = None,
    kind: str | None = None,
) -> dict:
    pack_like = kind == "twin_pack" or any(str(row.get("record_type") or "") for row in records)
    if pack_like:
        return commit_twin_pack(db, user, records=records, filename=filename)

    account = ensure_import_account(db, user, account_id)
    batch = ImportBatch(
        user_id=user.id,
        filename=(filename or "statement.csv")[:255],
        status="committed",
        source_type="csv",
        row_count=0,
        notes="Committed from Finances Import panel.",
    )
    db.add(batch)
    db.flush()

    inserted = 0
    skipped = 0
    sample: list[dict] = []
    recurring_touch: dict[str, tuple[Merchant | None, Decimal, date]] = {}
    healthcare_hits: list[tuple[Decimal, date]] = []

    for raw in records:
        parsed_date = _parse_record_date(raw.get("date"))
        description = str(raw.get("description") or "").strip() or "Imported row"
        debit = _as_money(raw.get("debit") or "0")
        credit = _as_money(raw.get("credit") or "0")
        if debit == 0 and credit == 0:
            signed_raw = raw.get("signed_amount")
            if signed_raw is not None:
                signed = _as_money(signed_raw)
                if signed < 0:
                    debit = abs(signed)
                elif signed > 0:
                    credit = signed
        if parsed_date is None or (debit == 0 and credit == 0):
            skipped += 1
            continue
        if _is_duplicate(db, user.id, parsed_date, description, debit, credit):
            skipped += 1
            continue

        merchant_name, category_name = _infer_merchant_and_category(description)
        category = _resolve_category(db, category_name)
        merchant = _ensure_merchant(db, user, merchant_name, category)

        signed = credit - debit
        is_debit = debit > 0 and credit == 0
        needs_review = bool(raw.get("warnings")) or category_name == "Healthcare"
        txn = Transaction(
            user_id=user.id,
            account_id=account.id,
            txn_date=parsed_date,
            description=description[:512],
            original_description=description.upper()[:512],
            merchant_id=merchant.id if merchant else None,
            category_id=category.id if category else None,
            debit=debit,
            credit=credit,
            signed_amount=signed,
            currency="INR",
            transaction_type=TransactionType.debit if is_debit or signed < 0 else TransactionType.credit,
            source=TransactionSource.csv_import,
            provenance=DataProvenance.imported,
            import_batch_id=batch.id,
            is_verified=not needs_review,
            needs_review=needs_review,
            categorization_confidence=Decimal("0.9200") if category_name != "Others" else Decimal("0.5500"),
        )
        account.current_balance = (account.current_balance or Decimal("0.00")) + signed
        db.add(txn)
        inserted += 1
        if len(sample) < 5:
            db.flush()
            sample.append(_txn_payload(txn))

        if merchant_name in {"Netflix", "Jio Fiber", "BSES Electricity", "Rent", "Spotify"} and debit > 0:
            recurring_touch[merchant_name] = (merchant, debit, parsed_date)
        if category_name == "Healthcare" and debit >= Decimal("5000"):
            healthcare_hits.append((debit, parsed_date))

    _ensure_recurring_from_import(db, user, recurring_touch)
    _ensure_healthcare_anomaly(db, user, healthcare_hits)

    batch.row_count = inserted
    db.commit()
    return {
        "batch_id": batch.id,
        "account_id": account.id,
        "account": _account_payload(account),
        "inserted": inserted,
        "skipped": skipped,
        "status": "committed",
        "sample": sample,
    }


def commit_twin_pack(
    db: Session,
    user: User,
    *,
    records: list[dict],
    filename: str | None = None,
) -> dict:
    batch = ImportBatch(
        user_id=user.id,
        filename=(filename or "twin-pack.csv")[:255],
        status="committed",
        source_type="twin_pack",
        row_count=0,
        notes="Committed goals/assets/liabilities/budgets twin pack.",
    )
    db.add(batch)
    db.flush()

    inserted = 0
    skipped = 0
    counts = {"goal": 0, "asset": 0, "liability": 0, "budget": 0, "budget_line": 0, "income": 0}
    active_budget: Budget | None = None

    for raw in records:
        record_type = str(raw.get("record_type") or "").strip().lower()
        name = str(raw.get("name") or "").strip()
        if not record_type or (record_type != "budget" and not name):
            skipped += 1
            continue
        if raw.get("warnings") and any("Unknown RecordType" in str(w) for w in (raw.get("warnings") or [])):
            skipped += 1
            continue

        if record_type == "goal":
            if db.scalar(
                select(FinancialGoal).where(FinancialGoal.user_id == user.id, FinancialGoal.name == name)
            ):
                skipped += 1
                continue
            current = _as_money(raw.get("value") or "0")
            target = _as_money(raw.get("extra") or "0")
            if target <= 0:
                skipped += 1
                continue
            db.add(
                FinancialGoal(
                    user_id=user.id,
                    name=name[:128],
                    current_amount=current,
                    target_amount=target,
                    icon=(str(raw.get("icon") or "target").strip() or "target")[:32],
                    provenance=DataProvenance.manual,
                )
            )
            counts["goal"] += 1
            inserted += 1
        elif record_type == "asset":
            if db.scalar(select(Asset).where(Asset.user_id == user.id, Asset.name == name)):
                skipped += 1
                continue
            db.add(
                Asset(
                    user_id=user.id,
                    name=name[:128],
                    asset_type=(str(raw.get("category_or_type") or "investments").strip() or "investments")[
                        :64
                    ],
                    current_value=_as_money(raw.get("value") or "0"),
                    is_liquid=False,
                    provenance=DataProvenance.manual,
                )
            )
            counts["asset"] += 1
            inserted += 1
        elif record_type == "liability":
            if db.scalar(select(Liability).where(Liability.user_id == user.id, Liability.name == name)):
                skipped += 1
                continue
            emi_raw = str(raw.get("extra") or "").strip()
            db.add(
                Liability(
                    user_id=user.id,
                    name=name[:128],
                    liability_type=(str(raw.get("category_or_type") or "loan").strip() or "loan")[:64],
                    outstanding_amount=_as_money(raw.get("value") or "0"),
                    emi_amount=_as_money(emi_raw) if emi_raw else None,
                    provenance=DataProvenance.manual,
                )
            )
            counts["liability"] += 1
            inserted += 1
        elif record_type == "budget":
            budget_name = name or "Monthly essentials"
            existing = db.scalar(select(Budget).where(Budget.user_id == user.id, Budget.name == budget_name))
            if existing:
                active_budget = existing
                skipped += 1
                continue
            active_budget = Budget(user_id=user.id, name=budget_name[:128], provenance=DataProvenance.manual)
            db.add(active_budget)
            db.flush()
            counts["budget"] += 1
            inserted += 1
        elif record_type == "budget_line":
            if active_budget is None:
                active_budget = db.scalar(
                    select(Budget).where(Budget.user_id == user.id).order_by(Budget.id.desc())
                )
            if active_budget is None:
                active_budget = Budget(
                    user_id=user.id, name="Monthly essentials", provenance=DataProvenance.manual
                )
                db.add(active_budget)
                db.flush()
                counts["budget"] += 1
                inserted += 1
            category = _resolve_category(db, name)
            if category is None:
                skipped += 1
                continue
            already = db.scalar(
                select(BudgetCategory).where(
                    BudgetCategory.budget_id == active_budget.id,
                    BudgetCategory.category_id == category.id,
                )
            )
            if already:
                skipped += 1
                continue
            db.add(
                BudgetCategory(
                    budget_id=active_budget.id,
                    category_id=category.id,
                    limit_amount=_as_money(raw.get("value") or "0"),
                )
            )
            counts["budget_line"] += 1
            inserted += 1
        elif record_type == "income":
            if db.scalar(
                select(IncomeSource).where(IncomeSource.user_id == user.id, IncomeSource.name == name)
            ):
                skipped += 1
                continue
            db.add(
                IncomeSource(
                    user_id=user.id,
                    name=name[:128],
                    monthly_amount=_as_money(raw.get("value") or "0"),
                    provenance=DataProvenance.manual,
                )
            )
            counts["income"] += 1
            inserted += 1
        else:
            skipped += 1

    batch.row_count = inserted
    db.commit()
    return {
        "batch_id": batch.id,
        "account_id": None,
        "inserted": inserted,
        "skipped": skipped,
        "status": "committed",
        "kind": "twin_pack",
        "counts": counts,
        "sample": [],
    }


def _infer_merchant_and_category(description: str) -> tuple[str | None, str]:
    upper = description.upper()
    for keywords, merchant, category in _IMPORT_HINTS:
        if any(keyword in upper for keyword in keywords):
            return merchant, category
    return None, "Others"


def _ensure_merchant(
    db: Session,
    user: User,
    merchant_name: str | None,
    category: TransactionCategory | None,
) -> Merchant | None:
    if not merchant_name:
        return None
    existing = db.scalar(
        select(Merchant).where(Merchant.user_id == user.id, Merchant.canonical_name == merchant_name)
    )
    if existing:
        return existing
    merchant = Merchant(
        user_id=user.id,
        canonical_name=merchant_name,
        brand=merchant_name,
        default_category_id=category.id if category else None,
    )
    db.add(merchant)
    db.flush()
    return merchant


def _ensure_recurring_from_import(
    db: Session,
    user: User,
    touches: dict[str, tuple[Merchant | None, Decimal, date]],
) -> None:
    annual = {
        "Netflix": Decimal("7788.00"),
        "Jio Fiber": Decimal("11988.00"),
        "BSES Electricity": Decimal("33600.00"),
        "Rent": Decimal("300000.00"),
        "Spotify": Decimal("1428.00"),
    }
    for name, (merchant, amount, last_date) in touches.items():
        existing = db.scalar(
            select(RecurringPayment).where(RecurringPayment.user_id == user.id, RecurringPayment.name == name)
        )
        if existing:
            continue
        next_month = last_date.month + 1
        next_year = last_date.year + (1 if next_month > 12 else 0)
        next_month = 1 if next_month > 12 else next_month
        day = min(last_date.day, 28)
        db.add(
            RecurringPayment(
                user_id=user.id,
                merchant_id=merchant.id if merchant else None,
                name=name,
                expected_amount=amount,
                frequency="monthly",
                next_date=date(next_year, next_month, day),
                annualized_cost=annual.get(name, amount * 12),
                confidence=Decimal("0.90"),
                is_confirmed=True,
            )
        )


def _ensure_healthcare_anomaly(
    db: Session,
    user: User,
    hits: list[tuple[Decimal, date]],
) -> None:
    if not hits:
        return
    amount, _ = max(hits, key=lambda item: item[0])
    existing = db.scalar(
        select(AnomalyEvent).where(
            AnomalyEvent.user_id == user.id,
            AnomalyEvent.title == "Unusual healthcare charge",
        )
    )
    if existing:
        return
    db.add(
        AnomalyEvent(
            user_id=user.id,
            title="Unusual healthcare charge",
            reason="import_outlier",
            baseline_amount=Decimal("1800.00"),
            actual_amount=amount,
            deviation_amount=amount - Decimal("1800.00"),
            confidence=Decimal("0.82"),
            severity="high",
            status=AnomalyStatus.open,
            explanation=f"A ₹{amount} healthcare charge from import is far above typical clinic spend. Confirm or dismiss after review.",
        )
    )


def _resolve_category(db: Session, category_name: str) -> TransactionCategory | None:
    category = db.scalar(
        select(TransactionCategory).where(
            TransactionCategory.user_id.is_(None),
            TransactionCategory.name == category_name,
        )
    )
    if category:
        return category
    for def_name, kind, color, essential in CATEGORY_DEFS:
        if def_name == category_name:
            category = TransactionCategory(
                user_id=None, name=def_name, kind=kind, color=color, is_essential=essential
            )
            db.add(category)
            db.flush()
            return category
    category = TransactionCategory(
        user_id=None, name="Others", kind="expense", color="#94a3b8", is_essential=False
    )
    db.add(category)
    db.flush()
    return category


def _is_duplicate(
    db: Session,
    user_id: str,
    txn_date: date,
    description: str,
    debit: Decimal,
    credit: Decimal,
) -> bool:
    return (
        db.scalar(
            select(Transaction).where(
                Transaction.user_id == user_id,
                Transaction.txn_date == txn_date,
                Transaction.description == description,
                Transaction.debit == debit,
                Transaction.credit == credit,
            )
        )
        is not None
    )


def _as_money(value: str | Decimal | int | float | None) -> Decimal:
    if value is None or value == "":
        return Decimal("0.00")
    try:
        return money(value)
    except (InvalidOperation, ValueError, TypeError) as exc:
        raise HTTPException(status_code=400, detail=f"Invalid amount: {value}") from exc


def _parse_record_date(value: object) -> date | None:
    if value is None or value == "":
        return None
    if isinstance(value, date) and not isinstance(value, datetime):
        return value
    text = str(value).strip()
    try:
        return date.fromisoformat(text[:10])
    except ValueError:
        return None
