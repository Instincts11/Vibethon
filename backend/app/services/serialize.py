from datetime import date, datetime
from decimal import Decimal
from typing import Any


def dec(value: Decimal | None) -> str | None:
    if value is None:
        return None
    return format(value, "f")


def json_safe(value: Any) -> Any:
    if isinstance(value, Decimal):
        return format(value, "f")
    if isinstance(value, (date, datetime)):
        return value.isoformat()
    if isinstance(value, dict):
        return {str(key): json_safe(item) for key, item in value.items()}
    if isinstance(value, list):
        return [json_safe(item) for item in value]
    return value
