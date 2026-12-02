import csv
import io
from datetime import datetime
from decimal import Decimal, InvalidOperation

from app.core.money import ZERO, money


DATE_KEYS = {"date", "txn date", "transaction date", "value date", "posted"}
DESC_KEYS = {"description", "narration", "particulars", "remarks", "details"}
DEBIT_KEYS = {"debit", "withdrawal", "withdrawals", "amount debit", "dr"}
CREDIT_KEYS = {"credit", "deposit", "deposits", "amount credit", "cr"}
AMOUNT_KEYS = {"amount", "txn amount", "transaction amount"}
BALANCE_KEYS = {"balance", "running balance", "closing balance"}


def parse_csv_text(raw: str) -> dict:
    sample = raw[:4096]
    dialect = csv.Sniffer().sniff(sample, delimiters=",|\t;")
    rows = list(csv.reader(io.StringIO(raw), dialect))
    header_index, headers = _find_header(rows)
    mapping = _map_columns(headers)
    records = []
    uncertain = []
    for index, row in enumerate(rows[header_index + 1 :], start=header_index + 2):
        if not any(cell.strip() for cell in row):
            continue
        parsed, warnings = _parse_row(row, mapping)
        parsed["row_number"] = index
        parsed["warnings"] = warnings
        if warnings:
            uncertain.append(parsed)
        records.append(parsed)
    return {
        "delimiter": dialect.delimiter,
        "headers": headers,
        "mapping": mapping,
        "records": records,
        "uncertain": uncertain,
        "row_count": len(records),
    }


def _find_header(rows: list[list[str]]) -> tuple[int, list[str]]:
    for index, row in enumerate(rows[:30]):
        joined = " ".join(cell.lower() for cell in row)
        if any(key in joined for key in DATE_KEYS) and any(key in joined for key in DESC_KEYS | AMOUNT_KEYS | DEBIT_KEYS):
            return index, [cell.strip() for cell in row]
    if not rows:
        return 0, []
    return 0, [cell.strip() for cell in rows[0]]


def _map_columns(headers: list[str]) -> dict[str, int]:
    mapping: dict[str, int] = {}
    for index, header in enumerate(headers):
        key = header.lower().strip()
        if key in DATE_KEYS and "date" not in mapping:
            mapping["date"] = index
        elif key in DESC_KEYS and "description" not in mapping:
            mapping["description"] = index
        elif key in DEBIT_KEYS and "debit" not in mapping:
            mapping["debit"] = index
        elif key in CREDIT_KEYS and "credit" not in mapping:
            mapping["credit"] = index
        elif key in AMOUNT_KEYS and "amount" not in mapping:
            mapping["amount"] = index
        elif key in BALANCE_KEYS and "balance" not in mapping:
            mapping["balance"] = index
    return mapping


def _parse_row(row: list[str], mapping: dict[str, int]) -> tuple[dict, list[str]]:
    warnings: list[str] = []
    date_value = _cell(row, mapping.get("date"))
    description = _cell(row, mapping.get("description")) or "Unknown"
    debit = _number(_cell(row, mapping.get("debit")))
    credit = _number(_cell(row, mapping.get("credit")))
    amount = _number(_cell(row, mapping.get("amount")))
    if debit == ZERO and credit == ZERO and amount != ZERO:
        if amount < ZERO:
            debit = abs(amount)
        else:
            credit = amount
    parsed_date = _parse_date(date_value)
    if parsed_date is None:
        warnings.append("Uncertain date")
    if debit == ZERO and credit == ZERO:
        warnings.append("Uncertain amount")
    if description == "Unknown":
        warnings.append("Uncertain description")
    signed = credit - debit
    return (
        {
            "date": parsed_date,
            "description": description,
            "debit": format(debit, "f"),
            "credit": format(credit, "f"),
            "signed_amount": format(signed, "f"),
            "balance": _cell(row, mapping.get("balance")),
        },
        warnings,
    )


def _cell(row: list[str], index: int | None) -> str:
    if index is None or index >= len(row):
        return ""
    return row[index].strip()


def _number(value: str) -> Decimal:
    if not value:
        return ZERO
    cleaned = value.replace(",", "").replace("₹", "").replace("INR", "").strip()
    if cleaned.startswith("(") and cleaned.endswith(")"):
        cleaned = f"-{cleaned[1:-1]}"
    try:
        return money(cleaned)
    except (InvalidOperation, ValueError):
        return ZERO


def _parse_date(value: str) -> str | None:
    if not value:
        return None
    for fmt in ("%Y-%m-%d", "%d-%m-%Y", "%d/%m/%Y", "%d %b %Y", "%d-%b-%Y"):
        try:
            return datetime.strptime(value, fmt).date().isoformat()
        except ValueError:
            continue
    return None
