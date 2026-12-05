const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8081/api/v1";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(detail || `Request failed: ${response.status}`);
  }
  return response.json() as Promise<T>;
}

export const api = {
  seed: () => request<{ user_id: string; email: string; name: string }>("/demo/seed", { method: "POST" }),
  me: () => request("/users/me"),
  overview: (period = "auto", range?: { start: string; end: string }) => {
    const params = new URLSearchParams({ period });
    if (range) {
      params.set("start", range.start);
      params.set("end", range.end);
    }
    return request<OverviewResponse>(`/financial-data/overview?${params.toString()}`);
  },
  transactions: (period = "last_3_months", range?: { start: string; end: string }) => {
    const params = new URLSearchParams({ period });
    if (range) {
      params.set("start", range.start);
      params.set("end", range.end);
    }
    return request<TransactionListResponse>(`/transactions?${params.toString()}`);
  },
  accounts: () => request<{ items: Account[] }>("/accounts"),
  catalog: () => request("/finances/catalog"),
  spending: (period = "last_month") => request(`/analytics/spending?period=${period}`),
  merchants: (period = "last_month", category?: string) =>
    request(`/analytics/merchants?period=${period}${category ? `&category=${category}` : ""}`),
  comparison: () => request("/analytics/comparison"),
  chat: (question: string, conversationId?: string) =>
    request<ChatResponse>("/intelligence/chat", {
      method: "POST",
      body: JSON.stringify({ question, conversation_id: conversationId }),
    }),
  forecasts: () => request<ForecastResponse>("/forecasts"),
  scenario: (scenarioType: string, delayDays = 30, expenseAmount?: string) =>
    request<ScenarioResponse>("/scenarios", {
      method: "POST",
      body: JSON.stringify({ scenario_type: scenarioType, delay_days: delayDays, expense_amount: expenseAmount }),
    }),
  household: (range?: { start: string; end: string }) => {
    const params = new URLSearchParams();
    if (range) {
      params.set("start", range.start);
      params.set("end", range.end);
    }
    const query = params.toString();
    return request<HouseholdResponse>(`/household${query ? `?${query}` : ""}`);
  },
  report: (reportType = "monthly") =>
    request("/reports/generate", { method: "POST", body: JSON.stringify({ report_type: reportType }) }),
};

export type Account = {
  id: string;
  name: string;
  institution: string | null;
  account_type: string;
  current_balance: string;
  is_liquid: boolean;
  provenance: string;
};

export type Txn = {
  id: string;
  date: string;
  description: string;
  merchant: string | null;
  category: string;
  category_color: string;
  account: string | null;
  amount: string;
  status: string;
  provenance: string;
};

export type OverviewResponse = {
  as_of: string;
  period: { key: string; label: string; start: string; end: string };
  provenance: string;
  data_limitations: string[];
  kpis: {
    net_worth: string;
    total_assets: string;
    total_liabilities: string;
    income: string;
    expenses: string;
    net_cash_flow: string;
    savings_rate: string | null;
    liquid_savings: string;
    runway_months: string | null;
    income_change_pct: number | null;
    expense_change_pct: number | null;
  };
  health: { score: number; label: string; flags: { label: string; ok: boolean }[] };
  accounts: Account[];
  cashflow_trend: { month: string; income: string; expenses: string }[];
  spending_by_category: { name: string; amount: string; share: number; color: string }[];
  recent_transactions: Txn[];
  upcoming_bills: { id: string; name: string; expected_amount: string; next_date: string | null; frequency: string }[];
  budgets: { name: string; categories: { name: string; spent: string; limit: string; progress: number; color: string }[] }[];
  goals: { id: string; name: string; current_amount: string; target_amount: string; progress: number; icon: string | null }[];
  anomalies: { id: string; title: string; explanation: string; severity: string; actual_amount: string | null }[];
  insights: { kind: string; title: string; body: string }[];
  income_sources: { id: string; name: string; monthly_amount: string; provenance: string }[];
  assets: { id: string; name: string; asset_type: string; current_value: string; provenance: string }[];
  liabilities: { id: string; name: string; liability_type: string; outstanding_amount: string; emi_amount: string | null; provenance: string }[];
};

export type TransactionListResponse = {
  period: { label: string; start: string; end: string };
  totals: { income: string; expenses: string; net_cash_flow: string };
  items: Txn[];
};

export type ChatResponse = {
  intent: string;
  answer: string;
  period: { label?: string; start?: string; end?: string };
  metrics: { label: string; value: string }[];
  visualization: { type: string; title: string; data: Record<string, unknown>[] };
  insights: string[];
  evidence: { label: string; value: string }[];
  assumptions: string[];
  data_limitations: string[];
  suggested_followups: string[];
  conversation_id: string;
};

export type ForecastResponse = {
  available_cash: string;
  monthly_inflow: string;
  monthly_outflow: string;
  runway_months: string | null;
  essential_monthly: string;
  discretionary_monthly: string;
  total_monthly: string;
  assumptions: string[];
  projection: { month: string; date: string; income: string; expenses: string; balance: string }[];
  overview: OverviewResponse;
};

export type ScenarioResponse = {
  scenario_type: string;
  delay_days: number;
  net_impact: string;
  lowest_balance: string;
  runway_after: string | null;
  risk_level: string;
  projection: ForecastResponse["projection"];
  baseline: ForecastResponse["projection"];
  assumptions: string[];
  data_limitations: string[];
};

export type HouseholdResponse = {
  household: { id: string; name: string } | null;
  members: { id: string; name: string; relationship: string; role: string; share_private_data: boolean }[];
  provenance?: string;
  kpis?: { net_worth: string; combined_income: string; total_expenses: string; savings_rate: string };
  goals?: { name: string; current: string; target: string; progress: number }[];
  upcoming_bills?: OverviewResponse["upcoming_bills"];
  data_limitations: string[];
  personal?: OverviewResponse;
};
