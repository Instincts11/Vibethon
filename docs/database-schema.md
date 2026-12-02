# Database schema

SQLAlchemy models in `backend/app/models`.

Core tables: users, user_financial_preferences, financial_accounts, transactions, transaction_categories, merchants, merchant_aliases, income_sources, assets, liabilities, budgets, budget_categories, financial_goals, recurring_payments, anomaly_events, conversations, conversation_messages, financial_scenarios, scenario_results, financial_reports, household_groups, household_members, import_batches, financial_snapshots.

Money columns are `Numeric(18, 2)`.
