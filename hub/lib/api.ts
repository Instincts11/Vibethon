const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8081/api/v1";
const TOKEN_KEY = "fintwin.access_token";

let memoryToken: string | null = null;

export function getAuthToken() {
  if (memoryToken) return memoryToken;
  if (typeof window === "undefined") return null;
  memoryToken = window.localStorage.getItem(TOKEN_KEY);
  // Keep middleware cookie in sync for older sessions that only stored localStorage.
  if (memoryToken && !document.cookie.includes(`${TOKEN_KEY}=`)) {
    document.cookie = `${TOKEN_KEY}=${encodeURIComponent(memoryToken)}; path=/; SameSite=Lax`;
  }
  return memoryToken;
}

export function setAuthToken(token: string | null) {
  memoryToken = token;
  if (typeof window === "undefined") return;
  if (token) {
    window.localStorage.setItem(TOKEN_KEY, token);
    document.cookie = `${TOKEN_KEY}=${encodeURIComponent(token)}; path=/; SameSite=Lax`;
  } else {
    window.localStorage.removeItem(TOKEN_KEY);
    document.cookie = `${TOKEN_KEY}=; path=/; Max-Age=0; SameSite=Lax`;
  }
}

function readError(detail: string, status: number) {
  try {
    const parsed = JSON.parse(detail) as {
      detail?: unknown;
      error?: { code?: string; message?: string; retry_after_seconds?: number };
    };
    if (parsed.error?.code === "rate_limited") {
      const wait = parsed.error.retry_after_seconds;
      return wait ? `Too many attempts. Try again in ${wait}s.` : "Too many attempts. Try again shortly.";
    }
    if (typeof parsed.error?.message === "string") return parsed.error.message;
    if (typeof parsed.detail === "string") return parsed.detail;
    if (Array.isArray(parsed.detail)) {
      const first = parsed.detail[0] as { msg?: string } | undefined;
      if (first?.msg) return first.msg;
    }
  } catch {
    /* Response body was not JSON. */
  }
  return detail || `Request failed: ${status}`;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getAuthToken();
  const headers = new Headers(init?.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  const isFormData = typeof FormData !== "undefined" && init?.body instanceof FormData;
  if (!isFormData && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
    cache: "no-store",
  });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(readError(detail, response.status));
  }
  return response.json() as Promise<T>;
}

export type ImportPreviewRecord = {
  date: string | null;
  description: string;
  debit: string;
  credit: string;
  signed_amount: string;
  warnings?: string[];
  row_number?: number;
  record_type?: string;
  name?: string;
  value?: string;
  extra?: string;
  category_or_type?: string;
  icon?: string;
  kind?: string;
};

export type ImportPreviewResponse = {
  filename?: string;
  status: string;
  kind?: "statement" | "twin_pack" | string;
  row_count: number;
  records: ImportPreviewRecord[];
  uncertain: unknown[];
  notes?: string;
};

export type ImportCommitResponse = {
  batch_id: string;
  account_id: string;
  inserted: number;
  skipped: number;
  status: string;
};

export type SessionUser = {
  id: string;
  email: string;
  full_name: string;
  is_demo: boolean;
  is_admin?: boolean;
};

export type AuthSession = {
  access_token: string;
  token_type: string;
  user: SessionUser;
};

export const api = {
  seed: () => request<{ user_id: string; email: string; name: string }>("/demo/seed", { method: "POST" }),
  register: (body: { full_name: string; email: string; password: string }) =>
    request<AuthSession>("/auth/register", { method: "POST", body: JSON.stringify(body) }),
  login: (body: { email: string; password: string }) =>
    request<AuthSession>("/auth/login", { method: "POST", body: JSON.stringify(body) }),
  demo: () => request<AuthSession>("/auth/demo", { method: "POST" }),
  me: () => request<SessionUser & { preferences?: { currency: string; timezone: string; financial_year_start_month: number } }>("/users/me"),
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
  previewImport: (file: File) => {
    const form = new FormData();
    form.append("file", file);
    return request<ImportPreviewResponse>("/imports", { method: "POST", body: form });
  },
  commitImport: (body: {
    account_id?: string;
    records: ImportPreviewRecord[];
    filename?: string;
    kind?: string;
  }) => request<ImportCommitResponse>("/imports/commit", { method: "POST", body: JSON.stringify(body) }),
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
  voiceConfig: () => request<VoiceConfig>("/voice/config"),
  voiceSession: (body: { voice?: string; conversation_id?: string }) =>
    request<VoiceSessionResponse>("/voice/session", { method: "POST", body: JSON.stringify(body) }),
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
  detectAnomalies: (method: AnomalyMethod = "ensemble") =>
    request<AnomalyScanResponse>(`/anomalies/detect?method=${method}`, { method: "POST" }),
  anomalies: (status?: "open" | "confirmed" | "dismissed") =>
    request<{ items: AnomalyRecord[] }>(`/anomalies${status ? `?status=${status}` : ""}`),
  reviewAnomaly: (id: string, status: "confirmed" | "dismissed" | "open") =>
    request<AnomalyRecord>(`/anomalies/${id}/review`, { method: "POST", body: JSON.stringify({ status }) }),
  subscriptions: () => request<SubscriptionIntel>("/subscriptions/intelligence"),
  riskTransactions: (limit = 25, minBand?: RiskBand) =>
    request<RiskResponse>(`/risk/transactions?limit=${limit}${minBand ? `&min_band=${minBand}` : ""}`),
  scenarioHistory: (page = 1, pageSize = 5) =>
    request<ScenarioHistoryResponse>(`/scenarios/history?page=${page}&page_size=${pageSize}`),
  compareScenarios: (scenarios: ScenarioInput[]) =>
    request<ScenarioCompareResponse>("/scenarios/compare", { method: "POST", body: JSON.stringify({ scenarios }) }),
  enqueueJob: (jobType: JobType, params: Record<string, unknown> = {}) =>
    request<JobRecord>("/jobs", { method: "POST", body: JSON.stringify({ job_type: jobType, params }) }),
  job: (id: string) => request<JobRecord>(`/jobs/${id}`),
  platformHealth: () => request<PlatformHealth>("/admin/platform/health"),
  requeueJob: (id: string) => request<JobRecord>(`/admin/jobs/${id}/requeue`, { method: "POST" }),
};

// ── Intelligence & platform types ──────────────────────────────────────────

export type AnomalyMethod = "ensemble" | "mad" | "zscore" | "isolation_forest";
export type RiskBand = "low" | "medium" | "high";

export type AnomalyCandidate = {
  transaction_id: string;
  anomaly_id?: string;
  status?: "open" | "confirmed" | "dismissed";
  date: string;
  description: string;
  merchant: string;
  amount: string;
  robust_z_score: number;
  z_score: number;
  isolation_score: number;
  votes: { mad: boolean; zscore: boolean; isolation_forest: boolean };
  severity: string;
  explanation: string;
};

export type AnomalyScanResponse = {
  method: AnomalyMethod;
  sample_size: number;
  median?: string;
  mad?: string;
  mean?: string;
  std_dev?: string;
  items: AnomalyCandidate[];
  notes: string[];
};

export type AnomalyRecord = {
  id: string;
  title: string;
  reason: string;
  explanation: string;
  severity: string;
  status: "open" | "confirmed" | "dismissed";
  actual_amount: string;
  baseline_amount: string;
  deviation_amount: string;
  confidence: number;
  transaction_id: string | null;
  created_at: string | null;
};

export type RiskItem = {
  transaction_id: string;
  date: string;
  description: string;
  merchant: string;
  amount: string;
  risk_score: number;
  risk_band: RiskBand;
  signals: { signal: string; points: number; reason: string }[];
  reasons: string[];
  fraud_confirmed: false;
  disclaimer: string;
};

export type RiskResponse = {
  items: RiskItem[];
  summary: { high: number; medium: number; low: number; scored: number };
  weights: Record<string, number>;
  notes: string[];
};

export type SubscriptionIntel = {
  as_of: string;
  detected: {
    name: string;
    cadence: string;
    gap_days: number;
    charges: number;
    typical_amount: string;
    latest_amount: string;
    change_pct: number;
    last_charged: string;
    next_expected: string;
    annualized_cost: string;
    stopped: boolean;
    is_subscription: boolean;
  }[];
  upcoming: {
    id: string | null;
    name: string;
    expected_amount: string;
    next_date: string | null;
    annualized_cost: string | null;
    confidence: number;
    source: "stored" | "detected";
  }[];
  price_increases: { name: string; previous_amount: string; latest_amount: string; increase_pct: number; explanation: string }[];
  forgotten_candidates: { name: string; last_seen: string; days_since: number; last_amount: string; annualized_cost?: string; explanation: string }[];
  stopped: { name: string; last_seen: string; days_since: number; explanation: string }[];
  forecast_30d: string;
  annualized_commitment: string;
  notes: string[];
};

export type ScenarioInput = {
  scenario_type: string;
  delay_days?: number;
  expense_amount?: string;
  change_pct?: number;
};

export type ScenarioCompareResponse = {
  months: string[];
  series: { key: string; label: string; balances: string[] }[];
  results: {
    scenario_type: string;
    label: string;
    net_impact: string;
    lowest_balance: string;
    runway_after: string;
    risk_level: string;
    assumptions: string[];
    explanations: string[];
    income_gap_months: number;
  }[];
  most_stressful: string | null;
  notes: string[];
};

export type JobType = "anomaly_scan" | "risk_scan" | "subscription_scan" | "report";

export type JobRecord = {
  id: string;
  job_type: JobType;
  status: "queued" | "running" | "succeeded" | "failed" | "dead_letter";
  attempts: number;
  max_attempts: number;
  params: Record<string, unknown>;
  result: Record<string, unknown> | null;
  last_error: string | null;
  created_at: string | null;
  started_at: string | null;
  finished_at: string | null;
};

export type PlatformHealth = {
  metrics: {
    http: { requests: number; server_errors: number; avg_latency_ms: number; p95_latency_ms_bucket: number | null };
    database: { queries: number; avg_query_ms: number };
    rate_limited: number;
    login_failures: number;
    login_lockouts: number;
    llm: { requests: number; tokens: number; cost_usd: number; validation_failures: number };
    optimistic_lock_conflicts: number;
  };
  circuit_breakers: {
    name: string;
    state: "closed" | "open" | "half_open";
    consecutive_failures: number;
    failure_threshold: number;
    retry_in_seconds: number;
    total_calls: number;
    total_failures: number;
  }[];
  jobs: {
    counts: Record<"queued" | "running" | "succeeded" | "failed" | "dead_letter", number>;
    dead_letter: JobRecord[];
    worker_alive: boolean;
  };
  rate_limit_backend: string;
  ai_provider: string;
  environment: string;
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
  anomalies: {
    id: string;
    title: string;
    explanation: string;
    severity: string;
    actual_amount: string | null;
    status?: string;
    /** Date of the flagged payment, so repeats (e.g. monthly rent) can be told apart. */
    transaction_date?: string | null;
  }[];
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
  deterministic_answer?: string;
  ai?: {
    mode: "deterministic" | "llm" | "blocked" | "out_of_scope" | "smalltalk";
    provider: string | null;
    model?: string;
    reason?: string;
    checks?: string[];
    usage?: { input_tokens: number; output_tokens: number; estimated_cost_usd: number };
  };
};

export type VoiceConfig = {
  enabled: boolean;
  max_session_seconds: number;
  voices: { id: string; style: string }[];
  default_voice: string;
};

export type VoiceSessionResponse = {
  server_url: string;
  participant_token: string;
  room_name: string;
  identity: string;
  voice: string;
  expires_at: number;
  max_session_seconds: number;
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

export type ScenarioHistoryResponse = {
  items: { id: string; name: string; scenario_type: string; created_at: string | null; result: ScenarioResponse | null }[];
  pagination: { page: number; page_size: number; total: number; pages: number; has_next: boolean };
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


// ── Feedback & support ─────────────────────────────────────────────────────

export type FeedbackCategory = "bug" | "feature" | "data" | "account" | "billing" | "other";
export type FeedbackStatus = "open" | "in_review" | "resolved" | "closed";
export type FeedbackPriority = "low" | "normal" | "high" | "urgent";

export type FeedbackSummary = {
  id: string;
  category: FeedbackCategory;
  subject: string;
  status: FeedbackStatus;
  priority: FeedbackPriority;
  sentiment: number | null;
  resolution_rating: number | null;
  created_at: string;
  last_activity_at: string;
  message_count: number;
  last_message_preview: string;
  last_author_role: "user" | "admin" | null;
  unread: boolean;
  // admin-only
  moderation_flags?: string[];
  allow_contact?: boolean;
  page_context?: string | null;
  client_info?: string | null;
  user?: { id?: string; name: string; email: string | null };
};

export type FeedbackMessage = {
  id: string;
  author_role: "user" | "admin";
  author_name: string | null;
  body: string;
  created_at: string;
};

export type FeedbackThread = FeedbackSummary & { messages: FeedbackMessage[]; redacted?: boolean };

export type FeedbackInbox = {
  items: FeedbackSummary[];
  unread: number;
  counts?: Record<FeedbackStatus, number>;
  avg_resolution_rating?: number | null;
};

export const feedbackApi = {
  list: () => request<FeedbackInbox>("/feedback"),
  get: (id: string) => request<FeedbackThread>(`/feedback/${encodeURIComponent(id)}`),
  create: (body: {
    category: FeedbackCategory;
    subject: string;
    message: string;
    sentiment?: number | null;
    allow_contact: boolean;
    page_context?: string;
  }) => request<FeedbackThread>("/feedback", { method: "POST", body: JSON.stringify(body) }),
  reply: (id: string, message: string) =>
    request<FeedbackThread>(`/feedback/${encodeURIComponent(id)}/messages`, {
      method: "POST",
      body: JSON.stringify({ message }),
    }),
  rate: (id: string, rating: number) =>
    request<FeedbackThread>(`/feedback/${encodeURIComponent(id)}/rating`, {
      method: "POST",
      body: JSON.stringify({ rating }),
    }),
  resolve: (id: string) => request<FeedbackThread>(`/feedback/${encodeURIComponent(id)}/resolve`, { method: "POST" }),
  admin: {
    list: (params: { status?: string; category?: string; q?: string }) => {
      const search = new URLSearchParams();
      Object.entries(params).forEach(([key, value]) => value && search.set(key, value));
      return request<FeedbackInbox>(`/admin/feedback?${search.toString()}`);
    },
    get: (id: string) => request<FeedbackThread>(`/admin/feedback/${encodeURIComponent(id)}`),
    reply: (id: string, message: string, status?: FeedbackStatus) =>
      request<FeedbackThread>(`/admin/feedback/${encodeURIComponent(id)}/messages`, {
        method: "POST",
        body: JSON.stringify({ message, status }),
      }),
    update: (id: string, body: { status?: FeedbackStatus; priority?: FeedbackPriority }) =>
      request<FeedbackThread>(`/admin/feedback/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      }),
  },
};
