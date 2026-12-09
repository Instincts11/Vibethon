"""The health score's flags read naturally: "1 anomaly", "2 anomalies"."""

from decimal import Decimal
from types import SimpleNamespace

from app.services.finance import _health_score


def _open_anomalies(count: int) -> list:
    return [SimpleNamespace(status=SimpleNamespace(value="open")) for _ in range(count)]


def _labels(count: int) -> list[str]:
    result = _health_score(Decimal("100000"), Decimal("60000"), Decimal("4"), _open_anomalies(count))
    return [flag["label"] for flag in result["flags"]]


def test_one_open_anomaly_is_singular():
    assert "1 anomaly to review" in _labels(1)


def test_several_open_anomalies_are_plural():
    assert "3 anomalies to review" in _labels(3)


def test_no_open_anomalies():
    assert "No major anomalies" in _labels(0)
