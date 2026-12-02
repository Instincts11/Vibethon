from app.ingestion.csv_parser import parse_csv_text


def test_detects_debit_credit_indian_statement() -> None:
    raw = """Date,Narration,Debit,Credit,Balance
01-11-2026,SWIGGY BANGALORE,549.00,,120000.00
28-11-2026,SALARY CREDIT,,125000.00,245000.00
"""
    parsed = parse_csv_text(raw)
    assert parsed["row_count"] == 2
    assert parsed["records"][0]["debit"] == "549.00"
    assert parsed["records"][1]["credit"] == "125000.00"
    assert parsed["uncertain"] == []


def test_keeps_uncertain_rows() -> None:
    raw = """Date,Description,Amount
not-a-date,Mystery,abc
"""
    parsed = parse_csv_text(raw)
    assert parsed["row_count"] == 1
    assert parsed["uncertain"]
