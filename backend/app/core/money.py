from decimal import Decimal, ROUND_HALF_UP
from typing import Optional

ZERO = Decimal("0.00")
HUNDRED = Decimal("100")
MONEY_QUANT = Decimal("0.01")
RATE_QUANT = Decimal("0.1")


def money(value: object) -> Decimal:
    if value is None:
        return ZERO
    if isinstance(value, Decimal):
        amount = value
    else:
        amount = Decimal(str(value))
    return amount.quantize(MONEY_QUANT, rounding=ROUND_HALF_UP)


def ratio(value: object) -> Decimal:
    return Decimal(str(value)).quantize(RATE_QUANT, rounding=ROUND_HALF_UP)


def net_worth(total_assets: object, total_liabilities: object) -> Decimal:
    return money(total_assets) - money(total_liabilities)


def net_cash_flow(total_income: object, total_expenses: object) -> Decimal:
    return money(total_income) - money(total_expenses)


def savings_rate(total_income: object, total_expenses: object) -> Optional[Decimal]:
    income = money(total_income)
    if income == ZERO:
        return None
    return ratio(((income - money(total_expenses)) / income) * HUNDRED)


def coverage_months(available: object, monthly_need: object) -> Optional[Decimal]:
    need = money(monthly_need)
    if need == ZERO:
        return None
    return ratio(money(available) / need)


def emergency_fund_coverage(emergency_savings: object, essential_monthly: object) -> Optional[Decimal]:
    return coverage_months(emergency_savings, essential_monthly)


def financial_runway(liquid_savings: object, essential_monthly: object) -> Optional[Decimal]:
    return coverage_months(liquid_savings, essential_monthly)


def as_string(value: Optional[Decimal]) -> Optional[str]:
    if value is None:
        return None
    return format(money(value), "f")
