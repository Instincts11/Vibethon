export const PRIMARY_NAV = [
  { href: "/dashboard", label: "Overview" },
  { href: "/dashboard/finances", label: "Finances" },
  { href: "/dashboard/intelligence", label: "Intelligence" },
  { href: "/dashboard/simulations", label: "Simulations" },
  { href: "/dashboard/household", label: "Household" },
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

export const INTELLIGENCE_TABS = [
  "AI Assistant",
  "Analytics",
  "Anomalies",
  "Recurring Payments",
  "Forecast",
  "Reports",
] as const;

export const SIMULATION_TABS = [
  "LiquidityOS",
  "What-If Lab",
  "Cash Flow Forecast",
  "Financial Runway",
  "Scenario History",
] as const;

export const HOUSEHOLD_TABS = [
  "Overview",
  "Shared Accounts",
  "Expenses",
  "Budgets",
  "Goals",
  "Household Reports",
] as const;
