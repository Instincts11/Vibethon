export const PRIMARY_NAV = [
  { href: "/dashboard", label: "Overview" },
  { href: "/dashboard/finances", label: "Finances" },
  { href: "/dashboard/intelligence", label: "Intelligence" },
  { href: "/dashboard/simulations", label: "Simulations" },
] as const;

export const FINANCE_TABS = [
  "Transactions",
  "Accounts",
  "Income & Expenses",
  "Merchants",
  "Categories",
  "Budgets",
  "Assets & Liabilities",
  "Goals",
  "Import",
] as const;

export const FINANCE_TAB_MOBILE: Record<(typeof FINANCE_TABS)[number], string> = {
  Transactions: "Txns",
  Accounts: "Accounts",
  "Income & Expenses": "Income",
  Merchants: "Merchants",
  Categories: "Categories",
  Budgets: "Budgets",
  "Assets & Liabilities": "Assets",
  Goals: "Goals",
  Import: "Import",
};

export const INTELLIGENCE_TABS = [
  "Smart Insights",
  "Analytics",
  "Anomalies",
  "Recurring Payments",
  "Forecast",
  "Reports",
] as const;

export const INTELLIGENCE_TAB_MOBILE: Record<(typeof INTELLIGENCE_TABS)[number], string> = {
  "Smart Insights": "Insights",
  Analytics: "Analytics",
  Anomalies: "Anomalies",
  "Recurring Payments": "Recurring",
  Forecast: "Forecast",
  Reports: "Reports",
};

export const SIMULATION_TABS = [
  "LiquidityOS",
  "What-If Lab",
  "Cash Flow Forecast",
  "Financial Runway",
  "Compare Scenarios",
  "Scenario History",
] as const;

export const SIMULATION_TAB_MOBILE: Record<(typeof SIMULATION_TABS)[number], string> = {
  LiquidityOS: "Liquidity",
  "What-If Lab": "What-If",
  "Cash Flow Forecast": "Cash Flow",
  "Financial Runway": "Runway",
  "Compare Scenarios": "Compare",
  "Scenario History": "History",
};
