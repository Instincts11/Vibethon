from decimal import Decimal

from app.core.money import (
    emergency_fund_coverage,
    financial_runway,
    net_cash_flow,
    net_worth,
    savings_rate,
)


def test_net_worth() -> None:
    assert net_worth("1875000", "0") == Decimal("1875000.00")
    assert net_worth("1250000", "250000") == Decimal("1000000.00")


def test_savings_rate_matches_design_finances() -> None:
    rate = savings_rate("125000", "82430")
    assert rate == Decimal("34.1")


def test_savings_rate_zero_income_is_limitation() -> None:
    assert savings_rate("0", "1000") is None


def test_net_cash_flow() -> None:
    assert net_cash_flow("125000", "82430") == Decimal("42570.00")


def test_runway_uses_essential_expenses() -> None:
    months = financial_runway("428650", "52000")
    assert months == Decimal("8.2")


def test_emergency_fund_coverage() -> None:
    assert emergency_fund_coverage("30000", "60000") == Decimal("0.5")
