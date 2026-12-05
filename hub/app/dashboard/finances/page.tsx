"use client";

import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeftRight,
  Bell,
  type LucideIcon,
  Filter,
  Landmark,
  Lightbulb,
  MoreHorizontal,
  PiggyBank,
  Plus,
  Scale,
  Search,
  Send,
  Sparkles,
  Store,
  Tags,
  Target,
  Upload,
  Wallet,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { CashflowBars } from "@/components/charts/cashflow-bars";
import { HealthRing } from "@/components/charts/health-ring";
import { Sparkline } from "@/components/charts/sparkline";
import { SpendDonut } from "@/components/charts/spend-donut";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import { ProvenanceBanner } from "@/components/ui/provenance-banner";
import { WorkspaceTabs } from "@/components/ui/workspace-tabs";
import { api, type OverviewResponse, type Txn } from "@/lib/api";
import { formatINR } from "@/lib/money";
import { FINANCE_TABS } from "@/lib/nav";
import { useOverview } from "@/hooks/use-overview";

const TAB_ITEMS = [
  { label: "Transactions", icon: ArrowLeftRight },
  { label: "Accounts", icon: Landmark },
  { label: "Income & Expenses", icon: Wallet },
  { label: "Merchants", icon: Store },
  { label: "Categories", icon: Tags },
  { label: "Budgets", icon: PiggyBank },
  { label: "Assets & Liabilities", icon: Scale },
  { label: "Goals", icon: Target },
  { label: "Import", icon: Upload },
] as const;

const LEDGER_TABS = ["Recent Transactions", "Upcoming Bills", "Recurring Payments", "Anomalies", "Import History"] as const;

export default function FinancesPage() {
  const router = useRouter();
  useQuery({ queryKey: ["seed"], queryFn: () => api.seed(), staleTime: Infinity });
  const [tab, setTab] = useState<(typeof FINANCE_TABS)[number]>("Transactions");
  const [ledger, setLedger] = useState<(typeof LEDGER_TABS)[number]>("Recent Transactions");
  const [query, setQuery] = useState("");
  const [ask, setAsk] = useState("");
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [range, setRange] = useState<{ start: string; end: string } | null>(null);
  const overview = useOverview("last_month", range);
  const txns = useQuery({
    queryKey: ["txns", range ? "custom" : "last_month", range?.start ?? null, range?.end ?? null],
    queryFn: () => api.transactions(range ? "custom" : "last_month", range ?? undefined),
  });
  const data = overview.data;

  const incomeSeries = (data?.cashflow_trend ?? []).map((point) => Number(point.income));
  const expenseSeries = (data?.cashflow_trend ?? []).map((point) => Number(point.expenses));
  const netSeries = incomeSeries.map((income, index) => income - (expenseSeries[index] ?? 0));
  const rateSeries = incomeSeries.map((income, index) => (income ? ((income - (expenseSeries[index] ?? 0)) / income) * 100 : 0));

  const rows = useMemo(() => {
    const source = txns.data?.items ?? data?.recent_transactions ?? [];
    const needle = query.trim().toLowerCase();
    return source.filter((txn) => {
      if (!needle) return true;
      return [txn.description, txn.merchant, txn.category, txn.account].some((value) => value?.toLowerCase().includes(needle));
    });
  }, [txns.data, data, query]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">Finances</h1>
          <p className="mt-1 text-sm text-slate-500">Manage your financial data, transactions, accounts, budgets, and goals in one place.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {data ? (
            <DateRangePicker
              label={data.period.label}
              applied={{ start: data.period.start, end: data.period.end }}
              busy={overview.isFetching && Boolean(range)}
              chevron
              onSubmit={setRange}
            />
          ) : (
            <span className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold text-slate-600 ring-1 ring-violet-100">
              Last month
            </span>
          )}
          <button type="button" className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold text-slate-700 ring-1 ring-violet-100" onClick={() => setTab("Import")}>
            <Upload className="h-4 w-4 text-violet-500" />
            Import Statement
          </button>
          <button type="button" className="inline-flex items-center gap-2 rounded-full bg-violet-600 px-4 py-2 text-sm font-semibold text-white shadow-sm" onClick={() => setTab("Transactions")}>
            <Plus className="h-4 w-4" />
            Add Transaction
          </button>
        </div>
      </div>

      <div id="finance-workspace">
        <WorkspaceTabs tabs={TAB_ITEMS} value={tab} onChange={(value) => setTab(value as (typeof FINANCE_TABS)[number])} />
      </div>

      {overview.isPending || !data ? (
        <p className="text-slate-500">Loading finances…</p>
      ) : (
        <>
          <ProvenanceBanner provenance={data.provenance} limitations={data.data_limitations} />
          {tab === "Transactions" ? (
            <TransactionsView
              data={data}
              rows={rows}
              ledger={ledger}
              query={query}
              checked={checked}
              incomeSeries={incomeSeries}
              expenseSeries={expenseSeries}
              netSeries={netSeries}
              rateSeries={rateSeries}
              ask={ask}
              onLedger={setLedger}
              onQuery={setQuery}
              onToggle={(id) => setChecked((current) => ({ ...current, [id]: !current[id] }))}
              onAsk={setAsk}
              onSubmitAsk={() => {
                if (!ask.trim()) return;
                router.push(`/dashboard/intelligence?q=${encodeURIComponent(ask.trim())}`);
              }}
              onViewInsights={() => router.push("/dashboard/intelligence")}
              onJump={(next) => {
                setTab(next);
                window.setTimeout(() => {
                  document.getElementById("finance-workspace")?.scrollIntoView({ behavior: "smooth", block: "start" });
                }, 0);
              }}
            />
          ) : null}
          {tab === "Accounts" ? <SimpleList title="Accounts" rows={data.accounts.map((item) => [item.name, formatINR(item.current_balance), item.provenance])} /> : null}
          {tab === "Income & Expenses" ? <SimpleList title="Income sources" rows={data.income_sources.map((item) => [item.name, formatINR(item.monthly_amount), item.provenance])} /> : null}
          {tab === "Merchants" ? <SimpleList title="Merchants" rows={data.recent_transactions.map((item) => [item.merchant ?? item.description, item.category, item.provenance])} /> : null}
          {tab === "Categories" ? <SimpleList title="Categories" rows={data.spending_by_category.map((item) => [item.name, formatINR(item.amount), `${item.share}%`])} /> : null}
          {tab === "Budgets" ? <SimpleList title="Budget lines" rows={(data.budgets[0]?.categories ?? []).map((item) => [item.name, formatINR(item.spent), formatINR(item.limit)])} /> : null}
          {tab === "Assets & Liabilities" ? (
            <div className="grid gap-4 md:grid-cols-2">
              <SimpleList title="Assets" rows={data.assets.map((item) => [item.name, formatINR(item.current_value), item.provenance])} />
              <SimpleList title="Liabilities" rows={data.liabilities.map((item) => [item.name, formatINR(item.outstanding_amount), item.provenance])} />
            </div>
          ) : null}
          {tab === "Goals" ? <SimpleList title="Goals" rows={data.goals.map((item) => [item.name, formatINR(item.current_amount), formatINR(item.target_amount)])} /> : null}
          {tab === "Import" ? <ImportPanel /> : null}
        </>
      )}
    </div>
  );
}

function TransactionsView({
  data,
  rows,
  ledger,
  query,
  checked,
  incomeSeries,
  expenseSeries,
  netSeries,
  rateSeries,
  ask,
  onLedger,
  onQuery,
  onToggle,
  onAsk,
  onSubmitAsk,
  onViewInsights,
  onJump,
}: {
  data: OverviewResponse;
  rows: Txn[];
  ledger: (typeof LEDGER_TABS)[number];
  query: string;
  checked: Record<string, boolean>;
  incomeSeries: number[];
  expenseSeries: number[];
  netSeries: number[];
  rateSeries: number[];
  ask: string;
  onLedger: (value: (typeof LEDGER_TABS)[number]) => void;
  onQuery: (value: string) => void;
  onToggle: (id: string) => void;
  onAsk: (value: string) => void;
  onSubmitAsk: () => void;
  onViewInsights: () => void;
  onJump: (tab: (typeof FINANCE_TABS)[number]) => void;
}) {
  const kpis = [
    { label: "Total Income", value: formatINR(data.kpis.income), hint: pct(data.kpis.income_change_pct), series: incomeSeries, color: "#059669", wash: "from-emerald-50 to-white" },
    { label: "Total Expenses", value: formatINR(data.kpis.expenses), hint: pct(data.kpis.expense_change_pct), series: expenseSeries, color: "#e11d48", wash: "from-rose-50 to-white" },
    { label: "Net Cash Flow", value: formatINR(data.kpis.net_cash_flow), hint: "↑ vs last month", series: netSeries, color: "#7c3aed", wash: "from-violet-50 to-white" },
    { label: "Savings Rate", value: data.kpis.savings_rate ? `${data.kpis.savings_rate}%` : "n/a", hint: "of income kept", series: rateSeries, color: "#d97706", wash: "from-amber-50 to-white" },
    { label: "Total Accounts", value: String(data.accounts.length), hint: `${data.accounts.length} linked`, series: incomeSeries.map((_, index) => index + 1), color: "#6366f1", wash: "from-indigo-50 to-white" },
  ];

  return (
    <div className="space-y-4">
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
        {kpis.map((item) => (
          <div key={item.label} className={`ft-card bg-gradient-to-br p-4 ${item.wash}`}>
            <p className="text-sm text-slate-500">{item.label}</p>
            <div className="mt-2 flex items-end justify-between gap-2">
              <p className="text-2xl font-extrabold tracking-tight text-slate-900">{item.value}</p>
              <Sparkline values={item.series} color={item.color} />
            </div>
            {item.hint ? <p className="mt-2 text-xs font-semibold" style={{ color: item.color }}>{item.hint}</p> : null}
          </div>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.15fr_0.95fr_0.72fr]">
        <div className="ft-card p-5">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="font-bold text-slate-900">Income vs Expenses</h2>
            <span className="rounded-full bg-violet-50 px-3 py-1 text-xs font-semibold text-violet-700">{data.period.label}</span>
          </div>
          <CashflowBars data={data.cashflow_trend} />
        </div>
        <div className="ft-card p-5">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="font-bold text-slate-900">Spending by Category</h2>
            <span className="rounded-full bg-violet-50 px-3 py-1 text-xs font-semibold text-violet-700">{data.period.label}</span>
          </div>
          <SpendDonut data={data.spending_by_category} total={data.kpis.expenses} />
        </div>
        <div className="ft-card p-5">
          <div className="mb-1 flex items-center justify-between">
            <h2 className="font-bold text-slate-900">Financial Health</h2>
            <span className="text-xs font-semibold text-violet-600">View Details →</span>
          </div>
          <HealthRing score={data.health.score} label={data.health.label} />
          <ul className="mt-2 space-y-2 text-sm">
            {data.health.flags.slice(0, 4).map((flag) => (
              <li key={flag.label} className="flex items-center gap-2 text-slate-600">
                <span className={`h-2 w-2 rounded-full ${flag.ok ? "bg-emerald-500" : "bg-amber-400"}`} />
                {flag.label}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_280px]">
        <div className="ft-card overflow-hidden">
          <div className="flex flex-wrap items-center gap-2 border-b border-violet-50 px-4 py-3">
            {LEDGER_TABS.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => onLedger(item)}
                className={`rounded-full px-3 py-1.5 text-sm font-semibold ${ledger === item ? "bg-violet-600 text-white" : "text-slate-500 hover:bg-violet-50"}`}
              >
                {item}
                {item === "Anomalies" && data.anomalies.length ? <span className="ml-1 rounded-full bg-rose-500 px-1.5 text-[10px] text-white">{data.anomalies.length}</span> : null}
              </button>
            ))}
            <label className="ml-auto flex items-center gap-2 rounded-full bg-violet-50 px-3 py-1.5 text-sm text-slate-500">
              <Search className="h-4 w-4" />
              <input value={query} onChange={(event) => onQuery(event.target.value)} placeholder="Search transactions..." className="w-36 bg-transparent outline-none" />
            </label>
            <span className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-sm font-semibold text-slate-500">
              <Filter className="h-4 w-4" /> Filters
            </span>
          </div>
          {ledger === "Recent Transactions" || ledger === "Recurring Payments" ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="text-xs uppercase tracking-wide text-slate-400">
                  <tr>
                    <th className="px-4 py-3" />
                    <th>Date</th>
                    <th>Description</th>
                    <th>Merchant</th>
                    <th>Category</th>
                    <th>Account</th>
                    <th className="text-right">Amount</th>
                    <th>Status</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {(ledger === "Recurring Payments" ? rows.filter((txn) => /sub|rent|bill|emi|netflix/i.test(`${txn.category} ${txn.description}`)) : rows).slice(0, 8).map((txn) => {
                    const amount = Number(txn.amount);
                    return (
                      <tr key={txn.id} className="border-t border-violet-50">
                        <td className="px-4 py-3">
                          <input type="checkbox" checked={Boolean(checked[txn.id])} onChange={() => onToggle(txn.id)} aria-label={`Select ${txn.description}`} />
                        </td>
                        <td className="whitespace-nowrap text-slate-500">{prettyDate(txn.date)}</td>
                        <td className="font-medium text-slate-800">{txn.description}</td>
                        <td>
                          <span className="inline-flex items-center gap-2">
                            <i className="grid h-6 w-6 place-items-center rounded-full text-[10px] font-bold text-white" style={{ background: txn.category_color || "#7c3aed" }}>
                              {(txn.merchant ?? txn.description).slice(0, 1)}
                            </i>
                            {txn.merchant ?? "—"}
                          </span>
                        </td>
                        <td>
                          <span className="rounded-full px-2 py-1 text-xs font-semibold" style={{ background: `${txn.category_color}22`, color: txn.category_color }}>
                            {txn.category}
                          </span>
                        </td>
                        <td className="text-slate-600">{txn.account}</td>
                        <td className={`text-right font-semibold ${amount < 0 ? "text-rose-600" : "text-emerald-600"}`}>{formatINR(txn.amount)}</td>
                        <td>
                          <span className={`rounded-full px-2 py-1 text-xs font-semibold ${txn.status.toLowerCase() === "pending" ? "bg-amber-50 text-amber-700" : "bg-emerald-50 text-emerald-700"}`}>
                            {txn.status}
                          </span>
                        </td>
                        <td className="pr-4 text-slate-400">
                          <MoreHorizontal className="h-4 w-4" />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : null}
          {ledger === "Upcoming Bills" ? (
            <ul className="divide-y divide-violet-50">
              {data.upcoming_bills.map((bill) => (
                <li key={bill.id} className="flex items-center justify-between px-5 py-3 text-sm">
                  <span className="font-semibold text-slate-800">{bill.name}</span>
                  <span className="text-slate-500">{bill.next_date}</span>
                  <span className="font-bold">{formatINR(bill.expected_amount)}</span>
                </li>
              ))}
            </ul>
          ) : null}
          {ledger === "Anomalies" ? (
            <ul className="divide-y divide-violet-50">
              {data.anomalies.map((item) => (
                <li key={item.id} className="px-5 py-3">
                  <p className="font-semibold text-slate-800">{item.title}</p>
                  <p className="text-sm text-slate-500">{item.explanation}</p>
                </li>
              ))}
              {data.anomalies.length === 0 ? <li className="px-5 py-6 text-sm text-slate-500">No anomalies in this period.</li> : null}
            </ul>
          ) : null}
          {ledger === "Import History" ? <p className="px-5 py-6 text-sm text-slate-500">Statement imports stay in preview until you confirm them. Open Import Statement to start a CSV upload.</p> : null}
        </div>

        <div className="ft-card p-5">
          <h2 className="font-bold text-slate-900">Quick Actions</h2>
          <div className="mt-3 space-y-2">
            {(
              [
                [Plus, "Add a Transaction", "Manually record an income or expense", () => onJump("Transactions")],
                [Upload, "Import Statement", "Upload CSV or PDF bank statement", () => onJump("Import")],
                [Landmark, "Manage Accounts", "Add or update your bank, card, or cash accounts", () => onJump("Accounts")],
                [PiggyBank, "Set a Budget", "Track and control your spending", () => onJump("Budgets")],
                [Target, "Create a Goal", "Save for something important", () => onJump("Goals")],
              ] as [LucideIcon, string, string, () => void][]
            ).map(([Icon, title, body, action]) => (
              <button key={title} type="button" onClick={action} className="flex w-full items-start gap-3 rounded-2xl px-2 py-2 text-left hover:bg-violet-50">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-violet-100 text-violet-600">
                  <Icon className="h-4 w-4" />
                </span>
                <span>
                  <span className="block text-sm font-bold text-slate-800">{title}</span>
                  <span className="block text-xs text-slate-500">{body}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="ft-card p-5">
          <div className="flex items-center justify-between">
            <h3 className="font-bold">Budgets</h3>
            <button type="button" className="text-xs font-semibold text-violet-600" onClick={() => onJump("Budgets")}>View All →</button>
          </div>
          {(data.budgets[0]?.categories ?? []).map((item) => (
            <div key={item.name} className="mt-4">
              <div className="flex items-center justify-between text-sm">
                <span className="font-semibold text-slate-700">{item.name}</span>
                <span className="text-slate-500">{formatINR(item.spent)} / {formatINR(item.limit)}</span>
              </div>
              <div className="mt-1.5 h-2 rounded-full bg-violet-100">
                <div className="h-2 rounded-full" style={{ width: `${Math.min(item.progress, 100)}%`, background: item.color || "#7c3aed" }} />
              </div>
              <p className="mt-1 text-right text-xs font-semibold text-slate-400">{Math.round(item.progress)}%</p>
            </div>
          ))}
        </div>
        <div className="ft-card p-5">
          <div className="flex items-center justify-between">
            <h3 className="font-bold">Financial Goals</h3>
            <button type="button" className="text-xs font-semibold text-violet-600" onClick={() => onJump("Goals")}>View All Goals →</button>
          </div>
          {data.goals.map((goal) => (
            <div key={goal.id} className="mt-4">
              <div className="flex items-center justify-between text-sm">
                <span className="inline-flex items-center gap-2 font-semibold text-slate-700">
                  <Target className="h-4 w-4 text-violet-500" />
                  {goal.name}
                </span>
                <span className="text-slate-500">{formatINR(goal.current_amount)} / {formatINR(goal.target_amount)}</span>
              </div>
              <div className="mt-1.5 h-2 rounded-full bg-emerald-100">
                <div className="h-2 rounded-full bg-emerald-500" style={{ width: `${Math.min(goal.progress, 100)}%` }} />
              </div>
              <p className="mt-1 text-right text-xs font-semibold text-emerald-600">{Math.round(goal.progress)}%</p>
            </div>
          ))}
        </div>
        <div className="ft-card p-5">
          <div className="flex items-center justify-between">
            <h3 className="font-bold">AI Insights</h3>
            <button type="button" className="text-xs font-semibold text-violet-600" onClick={onViewInsights}>View All →</button>
          </div>
          <ul className="mt-3 space-y-3">
            {data.insights.map((insight) => (
              <li key={insight.title} className="flex gap-3 text-sm">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-violet-100 text-violet-600">
                  {insight.kind === "anomaly" ? <Bell className="h-4 w-4" /> : insight.kind === "suggestion" ? <Lightbulb className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
                </span>
                <span>
                  <span className="font-semibold text-slate-800">{insight.title}</span>
                  <span className="mt-0.5 block text-slate-500">{insight.body}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <form
        className="flex flex-col gap-4 rounded-[28px] border border-violet-100 bg-gradient-to-r from-violet-100 via-violet-50 to-white p-4 md:flex-row md:items-center"
        onSubmit={(event) => {
          event.preventDefault();
          onSubmitAsk();
        }}
      >
        <div className="flex items-center gap-3 md:max-w-sm">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white text-violet-600 shadow-sm">
            <Sparkles className="h-5 w-5" />
          </span>
          <div>
            <p className="font-extrabold text-slate-900">Let FinTwin AI do the heavy lifting!</p>
            <p className="text-sm text-slate-500">Ask questions, analyze trends, and get personalized insights about your finances.</p>
          </div>
        </div>
        <label className="flex flex-1 items-center gap-2 rounded-full bg-white px-4 py-3 ring-1 ring-violet-100">
          <input value={ask} onChange={(event) => onAsk(event.target.value)} placeholder='Ask something like "How much did I spend on food this month?"' className="w-full bg-transparent text-sm outline-none" />
          <button type="submit" className="grid h-9 w-9 place-items-center rounded-full bg-violet-600 text-white" aria-label="Ask FinTwin">
            <Send className="h-4 w-4" />
          </button>
        </label>
      </form>
    </div>
  );
}

function SimpleList({ title, rows }: { title: string; rows: Array<[string, string, string]> }) {
  return (
    <div className="ft-card overflow-hidden">
      <h2 className="px-5 py-4 font-bold">{title}</h2>
      <table className="w-full text-left text-sm">
        <tbody>
          {rows.map((row, index) => (
            <tr key={`${title}-${index}`} className="border-t border-violet-50">
              {row.map((cell, cellIndex) => (
                <td key={cellIndex} className="px-5 py-3">{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ImportPanel() {
  return (
    <div className="ft-card p-8">
      <h2 className="text-xl font-bold">Import Statements</h2>
      <p className="mt-2 max-w-2xl text-sm text-slate-500">
        Upload a CSV from HDFC, ICICI, SBI, or a generic debit/credit export. Uncertain rows stay in preview and are never silently dropped.
      </p>
      <p className="mt-4 text-sm font-medium text-violet-700">POST /api/v1/imports — preview only in this build.</p>
    </div>
  );
}

function pct(value: number | null) {
  if (value === null || value === undefined) return undefined;
  return `${value >= 0 ? "↑" : "↓"} ${Math.abs(value).toFixed(1)}% vs last month`;
}

function prettyDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}
