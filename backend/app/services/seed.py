from datetime import date
from decimal import Decimal

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.money import money
from app.models.enums import (
    AccountType,
    AnomalyStatus,
    DataProvenance,
    HouseholdRole,
    TransactionSource,
    TransactionType,
)
from app.models.finance import (
    Asset,
    Budget,
    BudgetCategory,
    FinancialAccount,
    FinancialGoal,
    IncomeSource,
    Liability,
    Merchant,
    MerchantAlias,
    RecurringPayment,
    Transaction,
    TransactionCategory,
)
from app.models.household import HouseholdGroup, HouseholdMember
from app.models.intelligence import AnomalyEvent
from app.models.user import User, UserFinancialPreference

DEMO_EMAIL = "amalvr090@gmail.com"
DEMO_FULL_NAME = "Bhanu Priya"

CATEGORY_DEFS = [
    ("Food & Dining", "expense", "#7c3aed", False),
    ("Groceries", "expense", "#22c55e", True),
    ("Shopping", "expense", "#f97316", False),
    ("Transport", "expense", "#0ea5e9", True),
    ("Utilities", "expense", "#06b6d4", True),
    ("Subscriptions", "expense", "#a855f7", False),
    ("Rent", "expense", "#6366f1", True),
    ("Income", "income", "#10b981", False),
    ("Healthcare", "expense", "#ef4444", True),
    ("Others", "expense", "#94a3b8", False),
]

MERCHANT_DEFS = [
    ("Swiggy", "Swiggy", "Food & Dining", ["SWIGGY", "SWIGGY INSTAMART", "SWIGGY FOOD"]),
    ("Zomato", "Zomato", "Food & Dining", ["ZOMATO"]),
    ("Restaurant Dining", "Dining", "Food & Dining", ["RESTAURANT"]),
    ("Amazon.in", "Amazon", "Shopping", ["AMAZON", "AMAZON.IN"]),
    ("BigBasket", "BigBasket", "Groceries", ["BIGBASKET", "BIG BASKET"]),
    ("Netflix", "Netflix", "Subscriptions", ["NETFLIX"]),
    ("Spotify", "Spotify", "Subscriptions", ["SPOTIFY"]),
    ("BSES Electricity", "BSES", "Utilities", ["BSES", "ELECTRICITY"]),
    ("Jio Fiber", "Jio", "Utilities", ["JIO FIBER", "JIO"]),
    ("Delhi Metro", "DMRC", "Transport", ["DMRC", "METRO"]),
    ("Uber", "Uber", "Transport", ["UBER"]),
    ("Company Payroll", "Employer", "Income", ["SALARY CREDIT", "ACME PAYROLL"]),
]


def _txn_count(db: Session, user_id: str) -> int:
    return int(
        db.scalar(select(func.count()).select_from(Transaction).where(Transaction.user_id == user_id)) or 0
    )


def user_needs_static_twin(db: Session, user: User) -> bool:
    return _txn_count(db, user.id) == 0


def _ensure_global_categories(db: Session) -> dict[str, TransactionCategory]:
    # One query, then one batched insert for any missing: each statement is a
    # network round trip on a hosted database, and every demo click runs this.
    names = [name for name, *_ in CATEGORY_DEFS]
    categories = {
        category.name: category
        for category in db.scalars(
            select(TransactionCategory).where(
                TransactionCategory.user_id.is_(None),
                TransactionCategory.name.in_(names),
            )
        )
    }
    missing = [
        TransactionCategory(user_id=None, name=name, kind=kind, color=color, is_essential=essential)
        for name, kind, color, essential in CATEGORY_DEFS
        if name not in categories
    ]
    if missing:
        db.add_all(missing)
        db.flush()
        categories.update({category.name: category for category in missing})
    return categories


def populate_static_twin(db: Session, user: User, *, commit: bool = True) -> User:
    """Attach the hackathon static twin ledger to an existing user."""
    if not user_needs_static_twin(db, user):
        return user

    pref = db.scalar(select(UserFinancialPreference).where(UserFinancialPreference.user_id == user.id))
    if pref is None:
        db.add(
            UserFinancialPreference(
                user_id=user.id,
                currency="INR",
                timezone="Asia/Kolkata",
                financial_year_start_month=4,
            )
        )

    categories = _ensure_global_categories(db)

    merchants: dict[str, Merchant] = {
        merchant.canonical_name: merchant
        for merchant in db.scalars(select(Merchant).where(Merchant.user_id == user.id))
    }
    new_merchants = [
        (
            Merchant(
                user_id=user.id,
                canonical_name=name,
                brand=brand,
                default_category_id=categories[category_name].id,
            ),
            aliases,
        )
        for name, brand, category_name, aliases in MERCHANT_DEFS
        if name not in merchants
    ]
    if new_merchants:
        db.add_all([merchant for merchant, _ in new_merchants])
        db.flush()  # one batched insert assigns every id
        db.add_all(
            [
                MerchantAlias(merchant_id=merchant.id, alias=alias)
                for merchant, aliases in new_merchants
                for alias in aliases
            ]
        )
        merchants.update({merchant.canonical_name: merchant for merchant, _ in new_merchants})

    savings = FinancialAccount(
        user_id=user.id,
        name="HDFC Savings",
        institution="HDFC Bank",
        account_type=AccountType.savings,
        current_balance=Decimal("285000.00"),
        is_liquid=True,
        provenance=DataProvenance.synthetic,
    )
    current = FinancialAccount(
        user_id=user.id,
        name="HDFC Current",
        institution="HDFC Bank",
        account_type=AccountType.current,
        current_balance=Decimal("95000.00"),
        is_liquid=True,
        provenance=DataProvenance.synthetic,
    )
    cash = FinancialAccount(
        user_id=user.id,
        name="Cash wallet",
        institution="Cash",
        account_type=AccountType.cash,
        current_balance=Decimal("18500.00"),
        is_liquid=True,
        provenance=DataProvenance.manual,
    )
    sbi = FinancialAccount(
        user_id=user.id,
        name="SBI Savings",
        institution="SBI",
        account_type=AccountType.savings,
        current_balance=Decimal("30150.00"),
        is_liquid=True,
        provenance=DataProvenance.synthetic,
    )
    credit = FinancialAccount(
        user_id=user.id,
        name="ICICI Credit Card",
        institution="ICICI Bank",
        account_type=AccountType.credit_card,
        current_balance=Decimal("-18420.00"),
        is_liquid=False,
        provenance=DataProvenance.synthetic,
    )
    db.add_all([savings, current, cash, sbi, credit])
    db.flush()

    db.add(
        IncomeSource(
            user_id=user.id,
            name="Monthly salary",
            monthly_amount=Decimal("125000.00"),
            provenance=DataProvenance.synthetic,
        )
    )
    db.add_all(
        [
            Asset(
                user_id=user.id,
                name="Equity mutual funds",
                asset_type="investments",
                current_value=Decimal("521350.00"),
                provenance=DataProvenance.estimated,
            ),
            Asset(
                user_id=user.id,
                name="Gold",
                asset_type="precious_metal",
                current_value=Decimal("150000.00"),
                provenance=DataProvenance.estimated,
            ),
            Asset(
                user_id=user.id,
                name="EPFO",
                asset_type="retirement",
                current_value=Decimal("150000.00"),
                provenance=DataProvenance.estimated,
            ),
            Liability(
                user_id=user.id,
                name="Credit card outstanding",
                liability_type="credit_card",
                outstanding_amount=Decimal("18420.00"),
                provenance=DataProvenance.imported,
            ),
            Liability(
                user_id=user.id,
                name="Personal loan",
                liability_type="loan",
                outstanding_amount=Decimal("231580.00"),
                emi_amount=Decimal("12500.00"),
                provenance=DataProvenance.manual,
            ),
        ]
    )

    budget = Budget(user_id=user.id, name="November essentials", provenance=DataProvenance.manual)
    db.add(budget)
    db.flush()
    for name, limit in [
        ("Food & Dining", "20000"),
        ("Groceries", "15000"),
        ("Transport", "10000"),
        ("Subscriptions", "6000"),
    ]:
        db.add(
            BudgetCategory(budget_id=budget.id, category_id=categories[name].id, limit_amount=Decimal(limit))
        )

    db.add_all(
        [
            FinancialGoal(
                user_id=user.id,
                name="Emergency Fund",
                current_amount=Decimal("30000"),
                target_amount=Decimal("60000"),
                icon="shield",
                provenance=DataProvenance.manual,
            ),
            FinancialGoal(
                user_id=user.id,
                name="Laptop Upgrade",
                current_amount=Decimal("12000"),
                target_amount=Decimal("20000"),
                icon="laptop",
                provenance=DataProvenance.manual,
            ),
            FinancialGoal(
                user_id=user.id,
                name="Goa Trip",
                current_amount=Decimal("15000"),
                target_amount=Decimal("50000"),
                icon="palm",
                provenance=DataProvenance.manual,
            ),
        ]
    )

    _add_transactions(db, user, merchants, categories, savings, credit)
    _add_recurring(db, user, merchants)
    _add_anomalies(db, user)
    _add_household(db, user)

    if commit:
        db.commit()
        db.refresh(user)
    return user


def ensure_static_twin(db: Session, user: User) -> User:
    """Give Bhanu Priya (and the seeded demo twin) the previous static UI ledger."""
    if user.email.strip().lower() != DEMO_EMAIL and not user.is_demo:
        return user
    if user.email.strip().lower() == DEMO_EMAIL:
        user.full_name = DEMO_FULL_NAME
    return populate_static_twin(db, user)


def seed_demo(db: Session, force: bool = False) -> User:
    settings = get_settings()
    by_email = db.scalar(select(User).where(User.email == DEMO_EMAIL))
    by_ext = db.scalar(select(User).where(User.external_id == settings.demo_user_external_id))
    # Prefer the signed-in Bhanu account when both an old demo twin and her email exist.
    existing = by_email or by_ext

    if existing and not force:
        if existing.email.strip().lower() == DEMO_EMAIL:
            existing.full_name = DEMO_FULL_NAME
        elif existing.is_demo and by_email is None:
            existing.email = DEMO_EMAIL
            existing.full_name = DEMO_FULL_NAME
        if user_needs_static_twin(db, existing):
            return populate_static_twin(db, existing)
        db.commit()
        db.refresh(existing)
        return existing

    if existing and force:
        if existing.is_demo and existing.email.strip().lower() != DEMO_EMAIL and by_email is None:
            db.query(Transaction).filter(Transaction.user_id == existing.id).delete()
            db.delete(existing)
            db.flush()
            existing = None
        elif not user_needs_static_twin(db, existing):
            if existing.email.strip().lower() == DEMO_EMAIL:
                existing.full_name = DEMO_FULL_NAME
            db.commit()
            db.refresh(existing)
            return existing

    if existing is None:
        user = User(
            external_id=settings.demo_user_external_id,
            email=DEMO_EMAIL,
            full_name=DEMO_FULL_NAME,
            is_demo=True,
        )
        db.add(user)
        db.flush()
        return populate_static_twin(db, user)

    if existing.email.strip().lower() == DEMO_EMAIL:
        existing.full_name = DEMO_FULL_NAME
    elif existing.is_demo:
        existing.email = DEMO_EMAIL
        existing.full_name = DEMO_FULL_NAME
        existing.external_id = settings.demo_user_external_id
    return populate_static_twin(db, existing)


def _add_transactions(
    db: Session,
    user: User,
    merchants: dict,
    categories: dict,
    savings: FinancialAccount,
    credit: FinancialAccount,
) -> None:
    rows = [
        ("2026-06-02", "Swiggy", "Swiggy Order", "Food & Dining", "1840", savings, True),
        ("2026-06-08", "Amazon.in", "Amazon Purchase", "Shopping", "3299", credit, True),
        ("2026-06-15", "BigBasket", "BigBasket Groceries", "Groceries", "4120", savings, True),
        ("2026-06-18", "Netflix", "Netflix Subscription", "Subscriptions", "649", savings, True),
        ("2026-06-22", "Uber", "Uber rides", "Transport", "980", savings, True),
        ("2026-06-28", "Company Payroll", "Salary Credit", "Income", "125000", savings, False),
        ("2026-06-30", "BSES Electricity", "Electricity Bill", "Utilities", "2450", savings, True),
        ("2026-07-03", "Zomato", "Zomato Order", "Food & Dining", "1560", savings, True),
        ("2026-07-11", "BigBasket", "BigBasket Groceries", "Groceries", "3880", savings, True),
        ("2026-07-18", "Netflix", "Netflix Subscription", "Subscriptions", "649", savings, True),
        ("2026-07-21", "Delhi Metro", "Metro card", "Transport", "1500", savings, True),
        ("2026-07-28", "Company Payroll", "Salary Credit", "Income", "125000", savings, False),
        ("2026-07-30", "Jio Fiber", "Internet", "Utilities", "999", savings, True),
        ("2026-08-04", "Swiggy", "Swiggy Order", "Food & Dining", "2100", savings, True),
        ("2026-08-12", "Amazon.in", "Amazon Purchase", "Shopping", "4590", credit, True),
        ("2026-08-16", "BigBasket", "BigBasket Groceries", "Groceries", "4020", savings, True),
        ("2026-08-18", "Netflix", "Netflix Subscription", "Subscriptions", "649", savings, True),
        ("2026-08-28", "Company Payroll", "Salary Credit", "Income", "125000", savings, False),
        ("2026-08-31", "BSES Electricity", "Electricity Bill", "Utilities", "2680", savings, True),
        ("2026-09-05", "Zomato", "Zomato Order", "Food & Dining", "1880", savings, True),
        ("2026-09-14", "BigBasket", "BigBasket Groceries", "Groceries", "4210", savings, True),
        ("2026-09-18", "Netflix", "Netflix Subscription", "Subscriptions", "649", savings, True),
        ("2026-09-20", "Spotify", "Spotify Premium", "Subscriptions", "119", savings, True),
        ("2026-09-28", "Company Payroll", "Salary Credit", "Income", "125000", savings, False),
        ("2026-09-30", "Jio Fiber", "Internet", "Utilities", "999", savings, True),
        ("2026-10-06", "Swiggy", "Swiggy Order", "Food & Dining", "2340", savings, True),
        ("2026-10-10", "Restaurant Dining", "Weekend dining", "Food & Dining", "3200", credit, True),
        ("2026-10-15", "BigBasket", "BigBasket Groceries", "Groceries", "3980", savings, True),
        ("2026-10-18", "Netflix", "Netflix Subscription", "Subscriptions", "649", savings, True),
        ("2026-10-22", "Uber", "Airport Uber", "Transport", "1860", savings, True),
        ("2026-10-28", "Company Payroll", "Salary Credit", "Income", "125000", savings, False),
        ("2026-10-31", "BSES Electricity", "Electricity Bill", "Utilities", "2510", savings, True),
        ("2026-11-04", "Swiggy", "Swiggy Order", "Food & Dining", "2680", savings, True),
        ("2026-11-08", "Zomato", "Zomato Order", "Food & Dining", "1980", savings, True),
        ("2026-11-12", "Restaurant Dining", "Restaurant Dining", "Food & Dining", "4200", credit, True),
        ("2026-11-14", "Swiggy", "Instamart restock", "Food & Dining", "1540", savings, True),
        ("2026-11-16", "BigBasket", "BigBasket Groceries", "Groceries", "1540", savings, True),
        ("2026-11-16", "Amazon.in", "Amazon Purchase", "Shopping", "2499", credit, True),
        ("2026-11-18", "Netflix", "Netflix Subscription", "Subscriptions", "649", savings, True),
        ("2026-11-20", "Spotify", "Spotify Premium", "Subscriptions", "119", savings, True),
        ("2026-11-22", "Uber", "Office commute", "Transport", "860", savings, True),
        ("2026-11-24", "Swiggy", "Swiggy Order", "Food & Dining", "549", savings, True),
        ("2026-11-26", "Amazon.in", "Amazon Purchase", "Shopping", "2499", credit, True),
        ("2026-11-28", "Company Payroll", "Salary Credit", "Income", "125000", savings, False),
        ("2026-11-28", "BSES Electricity", "Electricity Bill", "Utilities", "2800", savings, True),
        ("2026-11-29", "Jio Fiber", "Internet", "Utilities", "999", savings, True),
        ("2026-11-30", "Healthcare unknown", "Unknown clinic charge", "Healthcare", "12450", credit, True),
        ("2026-12-01", "Swiggy", "Swiggy Order", "Food & Dining", "720", savings, True),
    ]

    extra_food = [
        ("2026-11-02", "Swiggy", "2750"),
        ("2026-11-09", "Zomato", "2100"),
        ("2026-11-19", "Restaurant Dining", "1850"),
        ("2026-11-23", "Swiggy", "1320"),
        ("2026-10-03", "Swiggy", "1980"),
        ("2026-10-19", "Zomato", "1760"),
        ("2026-10-27", "Restaurant Dining", "2100"),
    ]
    for day, merchant, amount in extra_food:
        rows.append((day, merchant, f"{merchant} Order", "Food & Dining", amount, savings, True))

    for day, merchant_name, description, category_name, amount, account, is_debit in rows:
        value = money(amount)
        merchant = merchants.get(merchant_name)
        category = categories[category_name]
        txn = Transaction(
            user_id=user.id,
            account_id=account.id,
            txn_date=date.fromisoformat(day),
            description=description,
            original_description=description.upper(),
            merchant_id=merchant.id if merchant else None,
            category_id=category.id,
            debit=value if is_debit else Decimal("0.00"),
            credit=Decimal("0.00") if is_debit else value,
            signed_amount=-value if is_debit else value,
            currency="INR",
            transaction_type=TransactionType.debit if is_debit else TransactionType.credit,
            source=TransactionSource.synthetic,
            provenance=DataProvenance.synthetic,
            is_verified=description != "Unknown clinic charge",
            needs_review=description == "Unknown clinic charge",
            categorization_confidence=Decimal("0.4100")
            if description == "Unknown clinic charge"
            else Decimal("0.9800"),
        )
        db.add(txn)


def _add_recurring(db: Session, user: User, merchants: dict) -> None:
    db.add_all(
        [
            RecurringPayment(
                user_id=user.id,
                merchant_id=merchants["Netflix"].id,
                name="Netflix",
                expected_amount=Decimal("649.00"),
                frequency="monthly",
                next_date=date(2026, 12, 18),
                annualized_cost=Decimal("7788.00"),
                confidence=Decimal("0.96"),
                is_confirmed=True,
            ),
            RecurringPayment(
                user_id=user.id,
                merchant_id=merchants["Jio Fiber"].id,
                name="Internet",
                expected_amount=Decimal("999.00"),
                frequency="monthly",
                next_date=date(2026, 12, 7),
                annualized_cost=Decimal("11988.00"),
                confidence=Decimal("0.93"),
                is_confirmed=True,
            ),
            RecurringPayment(
                user_id=user.id,
                merchant_id=merchants["BSES Electricity"].id,
                name="Electricity Bill",
                expected_amount=Decimal("2800.00"),
                frequency="monthly",
                next_date=date(2026, 12, 4),
                annualized_cost=Decimal("33600.00"),
                confidence=Decimal("0.88"),
                is_confirmed=True,
            ),
            RecurringPayment(
                user_id=user.id,
                name="Rent",
                expected_amount=Decimal("25000.00"),
                frequency="monthly",
                next_date=date(2026, 12, 10),
                annualized_cost=Decimal("300000.00"),
                confidence=Decimal("0.99"),
                is_confirmed=True,
            ),
        ]
    )


def _add_anomalies(db: Session, user: User) -> None:
    db.add(
        AnomalyEvent(
            user_id=user.id,
            title="Unusual healthcare charge",
            reason="robust_z_score",
            baseline_amount=Decimal("1800.00"),
            actual_amount=Decimal("12450.00"),
            deviation_amount=Decimal("10650.00"),
            confidence=Decimal("0.82"),
            severity="high",
            status=AnomalyStatus.open,
            explanation="A ₹12,450 healthcare charge is far above the median of similar spend. This is not automatically fraud — confirm or dismiss after review.",
        )
    )


def _add_household(db: Session, user: User) -> None:
    household = HouseholdGroup(name="Priya Family", created_by_user_id=user.id)
    db.add(household)
    db.flush()
    db.add_all(
        [
            HouseholdMember(
                household_id=household.id,
                user_id=user.id,
                display_name=DEMO_FULL_NAME,
                relationship="Primary member",
                role=HouseholdRole.owner,
                share_private_data=True,
            ),
            HouseholdMember(
                household_id=household.id,
                display_name="Amal V R",
                relationship="Spouse",
                role=HouseholdRole.member,
                share_private_data=False,
            ),
            HouseholdMember(
                household_id=household.id,
                display_name="Arjun V R",
                relationship="Child",
                role=HouseholdRole.member,
                share_private_data=False,
            ),
        ]
    )
