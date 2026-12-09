from decimal import ROUND_HALF_UP, Decimal

ZERO = Decimal("0.00")
HUNDRED = Decimal("100")
MONEY_QUANT = Decimal("0.01")
RATE_QUANT = Decimal("0.1")


def money(value: object) -> Decimal:
    if value is None:
        return ZERO
    amount = value if isinstance(value, Decimal) else Decimal(str(value))
    return amount.quantize(MONEY_QUANT, rounding=ROUND_HALF_UP)


def ratio(value: object) -> Decimal:
    return Decimal(str(value)).quantize(RATE_QUANT, rounding=ROUND_HALF_UP)


def net_worth(total_assets: object, total_liabilities: object) -> Decimal:
    return money(total_assets) - money(total_liabilities)


def net_cash_flow(total_income: object, total_expenses: object) -> Decimal:
    return money(total_income) - money(total_expenses)


def savings_rate(total_income: object, total_expenses: object) -> Decimal | None:
    income = money(total_income)
    if income == ZERO:
        return None
    return ratio(((income - money(total_expenses)) / income) * HUNDRED)


def coverage_months(available: object, monthly_need: object) -> Decimal | None:
    need = money(monthly_need)
    if need == ZERO:
        return None
    return ratio(money(available) / need)


def emergency_fund_coverage(emergency_savings: object, essential_monthly: object) -> Decimal | None:
    return coverage_months(emergency_savings, essential_monthly)


def financial_runway(liquid_savings: object, essential_monthly: object) -> Decimal | None:
    return coverage_months(liquid_savings, essential_monthly)


def as_string(value: Decimal | None) -> str | None:
    if value is None:
        return None
    return format(money(value), "f")
