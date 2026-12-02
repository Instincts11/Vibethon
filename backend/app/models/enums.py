import enum


class DataProvenance(str, enum.Enum):
    imported = "imported"
    manual = "manual"
    verified = "verified"
    estimated = "estimated"
    forecasted = "forecasted"
    synthetic = "synthetic"


class AccountType(str, enum.Enum):
    savings = "savings"
    current = "current"
    cash = "cash"
    credit_card = "credit_card"
    investment = "investment"
    other = "other"


class TransactionType(str, enum.Enum):
    debit = "debit"
    credit = "credit"


class TransactionSource(str, enum.Enum):
    manual = "manual"
    csv_import = "csv_import"
    pdf_import = "pdf_import"
    synthetic = "synthetic"


class AnomalyStatus(str, enum.Enum):
    open = "open"
    confirmed = "confirmed"
    dismissed = "dismissed"


class HouseholdRole(str, enum.Enum):
    owner = "owner"
    member = "member"
    viewer = "viewer"


class ScenarioType(str, enum.Enum):
    salary_delay = "salary_delay"
    job_loss = "job_loss"
    emergency_expense = "emergency_expense"
    rent_increase = "rent_increase"
    salary_increase = "salary_increase"
    new_emi = "new_emi"
    major_purchase = "major_purchase"
    income_reduction = "income_reduction"
    expense_increase = "expense_increase"
