from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

from dateutil.relativedelta import relativedelta


def today_in_tz(timezone: str = "Asia/Kolkata") -> date:
    return datetime.now(ZoneInfo(timezone)).date()


def month_bounds(value: date) -> tuple[date, date]:
    start = value.replace(day=1)
    end = (start + relativedelta(months=1)) - timedelta(days=1)
    return start, end


def resolve_period(
    key: str,
    timezone: str = "Asia/Kolkata",
    financial_year_start_month: int = 4,
    as_of: date | None = None,
) -> tuple[date, date, str]:
    current = as_of or today_in_tz(timezone)
    key = (key or "auto").lower()

    if key == "auto":
        key = "last_month" if current.day <= 5 else "this_month"

    if key in {"this_month", "current"}:
        start, end = month_bounds(current)
        return start, min(end, current), "This month"
    if key == "last_month":
        start, end = month_bounds(current.replace(day=1) - timedelta(days=1))
        return start, end, "Last month"
    if key in {"last_30", "last_30_days"}:
        return current - timedelta(days=29), current, "Last 30 days"
    if key in {"last_90", "last_90_days"}:
        return current - timedelta(days=89), current, "Last 90 days"
    if key in {"last_3_months", "last3"}:
        start = (current.replace(day=1) - relativedelta(months=2))
        return start, current, "Last 3 months"
    if key in {"last_6_months", "last6"}:
        start = (current.replace(day=1) - relativedelta(months=5))
        return start, current, "Last 6 months"
    if key in {"ytd", "year_to_date"}:
        return date(current.year, 1, 1), current, "Year to date"
    if key in {"this_fy", "financial_year"}:
        year = current.year if current.month >= financial_year_start_month else current.year - 1
        start = date(year, financial_year_start_month, 1)
        return start, current, "This financial year"
    if key == "previous_quarter":
        q = ((current.month - 1) // 3)
        if q == 0:
            start = date(current.year - 1, 10, 1)
            end = date(current.year - 1, 12, 31)
        else:
            start_month = (q - 1) * 3 + 1
            start = date(current.year, start_month, 1)
            end = (date(current.year, start_month, 1) + relativedelta(months=3)) - timedelta(days=1)
        return start, end, "Previous quarter"

    start, end = month_bounds(current)
    return start, min(end, current), "This month"
