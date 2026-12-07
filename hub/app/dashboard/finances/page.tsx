"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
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
import { useEffect, useMemo, useRef, useState } from "react";
import { CashflowBars } from "@/components/charts/cashflow-bars";
import { HealthRing } from "@/components/charts/health-ring";
import { Sparkline } from "@/components/charts/sparkline";
import { SpendDonut } from "@/components/charts/spend-donut";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import { ProvenanceBanner } from "@/components/ui/provenance-banner";
import { WorkspaceTabs } from "@/components/ui/workspace-tabs";
import { api, type ImportPreviewResponse, type OverviewResponse, type Txn } from "@/lib/api";
import { formatINR, moneyToneClass } from "@/lib/money";
import { FINANCE_TAB_MOBILE, FINANCE_TABS } from "@/lib/nav";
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
  const queryClient = useQueryClient();
  useQuery({ queryKey: ["seed"], queryFn: () => api.seed(), staleTime: Infinity });
  const [tab, setTab] = useState<(typeof FINANCE_TABS)[number]>("Transactions");
  const [ledger, setLedger] = useState<(typeof LEDGER_TABS)[number]>("Recent Transactions");
  const [query, setQuery] = useState("");
  const [ask, setAsk] = useState("");
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [range, setRange] = useState<{ start: string; end: string } | null>(null);
  const [openImportPicker, setOpenImportPicker] = useState(false);
  const overview = useOverview("last_month", range);

  const refreshTwin = () => {
    void queryClient.invalidateQueries({ queryKey: ["overview"] });
    void queryClient.invalidateQueries({ queryKey: ["txns"] });
    void queryClient.invalidateQueries({ queryKey: ["merchants"] });
  };
  const periodKey = range ? "custom" : "last_month";
  const txns = useQuery({
    queryKey: ["txns", periodKey, range?.start ?? null, range?.end ?? null],
    queryFn: () => api.transactions(periodKey, range ?? undefined),
  });
  // Merchants analytics supports named periods only (not custom date ranges).
  const merchantsQuery = useQuery({
    queryKey: ["merchants", "last_month"],
    queryFn: () =>
      api.merchants("last_month") as Promise<{
        period: { label: string };
        total: string;
        items: { name: string; amount: string; share: number }[];
      }>,
    enabled: Boolean(overview.data),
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
      <div className="ft-finances-header flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-zinc-50">Finances</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">Manage your financial data, transactions, accounts, budgets, and goals in one place.</p>
        </div>
        <div className="ft-finances-actions flex flex-wrap items-center justify-end gap-2">
          {data ? (
            <DateRangePicker
              label={data.period.label}
              applied={{ start: data.period.start, end: data.period.end }}
              busy={overview.isFetching && Boolean(range)}
              chevron
              onSubmit={setRange}
            />
          ) : (
            <span className="inline-flex items-center gap-2 rounded-full bg-white dark:bg-[#111113] px-4 py-2 text-sm font-semibold text-slate-600 dark:text-zinc-300 ring-1 ring-violet-100 dark:ring-white/10">
              Last month
            </span>
          )}
          <button
            type="button"
            className="inline-flex items-center gap-2 rounded-full bg-white dark:bg-[#111113] px-4 py-2 text-sm font-semibold text-slate-700 dark:text-zinc-200 ring-1 ring-violet-100 dark:ring-white/10"
            onClick={() => {
              setTab("Import");
              setOpenImportPicker(true);
            }}
          >
            <Upload className="h-4 w-4 text-violet-500" />
            Import Statement
          </button>
          <button type="button" className="inline-flex items-center gap-2 rounded-full bg-violet-600 px-4 py-2 text-sm font-semibold text-white shadow-sm" onClick={() => setTab("Transactions")}>
            <Plus className="h-4 w-4" />
            Add Transaction
          </button>
        </div>
      </div>

      <div id="finance-workspace" className="ft-finances-tabs-bar">
        <WorkspaceTabs
          tabs={TAB_ITEMS}
          value={tab}
          onChange={(value) => setTab(value as (typeof FINANCE_TABS)[number])}
          mobileLabels={FINANCE_TAB_MOBILE}
          selectWhenMobile
        />
      </div>

      {overview.isPending || !data ? (
        <p className="text-slate-500 dark:text-zinc-400">Loading finances…</p>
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
                if (next === "Import") setOpenImportPicker(true);
                window.setTimeout(() => {
                  document.getElementById("finance-workspace")?.scrollIntoView({ behavior: "smooth", block: "start" });
                }, 0);
              }}
            />
          ) : null}
          {tab === "Accounts" ? <AccountsPanel data={data} /> : null}
          {tab === "Income & Expenses" ? <IncomeExpensesPanel data={data} /> : null}
          {tab === "Merchants" ? (
            <MerchantsPanel
              data={data}
              merchants={merchantsQuery.data?.items ?? []}
              merchantsTotal={merchantsQuery.data?.total}
              merchantsPeriod={merchantsQuery.data?.period.label}
              loading={merchantsQuery.isPending}
            />
          ) : null}
          {tab === "Categories" ? <CategoriesPanel data={data} /> : null}
          {tab === "Budgets" ? <BudgetsPanel data={data} /> : null}
          {tab === "Assets & Liabilities" ? <AssetsLiabilitiesPanel data={data} /> : null}
          {tab === "Goals" ? <GoalsPanel data={data} /> : null}
          {tab === "Import" ? (
            <ImportPanel
              data={data}
              openFilePicker={openImportPicker}
              onFilePickerOpened={() => setOpenImportPicker(false)}
              onSaved={refreshTwin}
            />
          ) : null}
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
    { label: "Total Income", value: formatINR(data.kpis.income), hint: pct(data.kpis.income_change_pct), series: incomeSeries, color: "#059669", wash: "bg-emerald-50 border border-emerald-200 dark:bg-emerald-500/10 dark:border-emerald-500/20" },
    { label: "Total Expenses", value: formatINR(data.kpis.expenses), hint: pct(data.kpis.expense_change_pct), series: expenseSeries, color: "#e11d48", wash: "bg-rose-50 border border-rose-200 dark:bg-rose-500/10 dark:border-rose-500/20" },
    {
      label: "Net Cash Flow",
      value: formatINR(data.kpis.net_cash_flow),
      hint: Number(data.kpis.net_cash_flow) >= 0 ? "surplus this period" : "deficit this period",
      series: netSeries,
      color: "#7c3aed",
      wash: "bg-violet-50 border border-violet-200 dark:bg-violet-500/10 dark:border-violet-500/20",
    },
    { label: "Savings Rate", value: data.kpis.savings_rate ? `${data.kpis.savings_rate}%` : "n/a", hint: "of income kept", series: rateSeries, color: "#d97706", wash: "bg-amber-50 border border-amber-200 dark:bg-amber-500/10 dark:border-amber-500/20" },
    {
      label: "Total Accounts",
      value: String(data.accounts.length),
      hint: `${data.accounts.filter((item) => item.is_liquid).length} liquid`,
      series: data.accounts.map((item) => Math.abs(Number(item.current_balance))),
      color: "#6366f1",
      wash: "bg-indigo-50 border border-indigo-200 dark:bg-indigo-500/10 dark:border-indigo-500/20",
    },
  ];

  return (
    <div className="space-y-4">
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
        {kpis.map((item) => (
          <div key={item.label} className={`ft-stat p-4 ${item.wash}`}>
            <p className="text-sm text-slate-500 dark:text-zinc-400">{item.label}</p>
            <div className="mt-2 flex items-end justify-between gap-2">
              <p className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-zinc-50">{item.value}</p>
              <Sparkline values={item.series} color={item.color} />
            </div>
            {item.hint ? <p className="mt-2 text-xs font-semibold" style={{ color: item.color }}>{item.hint}</p> : null}
          </div>
        ))}
      </div>

      <div className="grid items-stretch gap-3 xl:grid-cols-[1.15fr_0.95fr_0.72fr]">
        <div className="ft-card flex h-full flex-col p-4">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="font-bold text-slate-900 dark:text-zinc-50">Income vs Expenses</h2>
            <span className="rounded-full bg-violet-50 dark:bg-white/5 px-3 py-1 text-xs font-semibold text-violet-700 dark:text-violet-300">{data.period.label}</span>
          </div>
          <CashflowBars data={data.cashflow_trend} />
          <div className="mt-3 grid flex-1 grid-cols-3 content-end gap-2">
            <div className="rounded-2xl bg-emerald-50/80 p-2.5 dark:bg-emerald-500/10">
              <p className="text-[10px] font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">Income</p>
              <p className="mt-1 text-sm font-extrabold tabular-nums text-emerald-800 dark:text-emerald-200">{formatINR(data.kpis.income)}</p>
            </div>
            <div className="rounded-2xl bg-rose-50/80 p-2.5 dark:bg-rose-500/10">
              <p className="text-[10px] font-bold uppercase tracking-wide text-rose-700 dark:text-rose-300">Expenses</p>
              <p className="mt-1 text-sm font-extrabold tabular-nums text-rose-800 dark:text-rose-200">{formatINR(data.kpis.expenses)}</p>
            </div>
            <div className="rounded-2xl bg-violet-50/80 p-2.5 dark:bg-white/5">
              <p className="text-[10px] font-bold uppercase tracking-wide text-violet-700 dark:text-violet-300">Net</p>
              <p className={`mt-1 text-sm font-extrabold tabular-nums ${moneyToneClass(data.kpis.net_cash_flow)}`}>{formatINR(data.kpis.net_cash_flow)}</p>
            </div>
          </div>
        </div>
        <div className="ft-card flex h-full flex-col p-4">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="font-bold text-slate-900 dark:text-zinc-50">Spending by Category</h2>
            <span className="rounded-full bg-violet-50 dark:bg-white/5 px-3 py-1 text-xs font-semibold text-violet-700 dark:text-violet-300">{data.period.label}</span>
          </div>
          <SpendDonut data={data.spending_by_category} total={data.kpis.expenses} />
          <ul className="mt-3 flex flex-1 flex-col justify-evenly gap-2">
            {data.spending_by_category.slice(0, 5).map((item) => (
              <li key={item.name} className="rounded-xl bg-violet-50/80 px-2.5 py-2 dark:bg-white/5">
                <div className="flex items-center justify-between gap-2 text-[12px]">
                  <span className="flex min-w-0 items-center gap-2 truncate font-semibold text-slate-700 dark:text-zinc-200">
                    <i className="h-2 w-2 shrink-0 rounded-full" style={{ background: item.color || "#7c3aed" }} />
                    {item.name}
                  </span>
                  <span className="shrink-0 tabular-nums font-bold">{formatINR(item.amount)}</span>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <div className="ft-card flex h-full flex-col p-4">
          <div className="mb-1 flex items-center justify-between">
            <h2 className="font-bold text-slate-900 dark:text-zinc-50">Financial Health</h2>
            <span className="text-xs font-semibold text-violet-600 dark:text-violet-400">View Details →</span>
          </div>
          <HealthRing score={data.health.score} label={data.health.label} />
          <ul className="mt-2 flex flex-1 flex-col justify-evenly gap-2 text-sm">
            {data.health.flags.map((flag) => (
              <li key={flag.label} className="flex items-center gap-2 rounded-xl bg-violet-50/80 px-2.5 py-2 text-slate-600 dark:bg-white/5 dark:text-zinc-300">
                <span className={`h-2 w-2 rounded-full ${flag.ok ? "bg-emerald-500" : "bg-amber-400"}`} />
                {flag.label}
              </li>
            ))}
          </ul>
          {data.anomalies[0] ? (
            <div className="mt-2 rounded-xl bg-amber-50/80 p-2.5 text-[12px] dark:bg-amber-500/10">
              <p className="font-semibold text-amber-900 dark:text-amber-200">{data.anomalies[0].title}</p>
              <p className="mt-0.5 text-amber-800/80 dark:text-amber-200/80">{data.anomalies[0].explanation}</p>
            </div>
          ) : null}
        </div>
      </div>

      <div className="grid items-stretch gap-3 xl:grid-cols-[minmax(0,1fr)_280px]">
        <div className="ft-card flex h-full min-h-[520px] flex-col overflow-hidden">
          <div className="ft-ledger-toolbar flex flex-wrap items-center gap-2 border-b border-violet-50 dark:border-white/5 px-4 py-3">
            <label className="ft-ledger-mobile-select hidden w-full">
              <span className="sr-only">Ledger section</span>
              <select
                value={ledger}
                onChange={(event) => onLedger(event.target.value as (typeof LEDGER_TABS)[number])}
                className="w-full appearance-none rounded-xl bg-violet-50 px-3 py-2.5 text-sm font-semibold text-slate-800 outline-none dark:bg-white/5 dark:text-zinc-100"
              >
                {LEDGER_TABS.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>
            {LEDGER_TABS.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => onLedger(item)}
                className={`ft-ledger-tab-chip rounded-full px-3 py-1.5 text-sm font-semibold ${ledger === item ? "bg-violet-600 text-white" : "text-slate-500 hover:bg-violet-50 dark:text-zinc-400 dark:hover:bg-white/5"}`}
              >
                {item}
                {item === "Anomalies" && data.anomalies.length ? <span className="ml-1 rounded-full bg-rose-500 px-1.5 text-[10px] text-white">{data.anomalies.length}</span> : null}
              </button>
            ))}
            <label className="ml-auto flex min-w-0 flex-1 items-center gap-2 rounded-full bg-violet-50 dark:bg-white/5 px-3 py-1.5 text-sm text-slate-500 dark:text-zinc-400 sm:flex-none">
              <Search className="h-4 w-4 shrink-0" />
              <input value={query} onChange={(event) => onQuery(event.target.value)} placeholder="Search transactions..." className="min-w-0 flex-1 bg-transparent outline-none sm:w-36" />
            </label>
            <span className="ft-ledger-filters inline-flex items-center gap-1 rounded-full px-2 py-1 text-sm font-semibold text-slate-500 dark:text-zinc-400">
              <Filter className="h-4 w-4" /> Filters
            </span>
          </div>
          {ledger === "Recent Transactions" ? (
            <div className="overflow-x-auto">
              <ul className="ft-mobile-txn-list hidden divide-y divide-violet-50 dark:divide-white/5">
                {rows.slice(0, 8).map((txn) => {
                  const amount = Number(txn.amount);
                  return (
                    <li key={txn.id} className="flex items-center gap-3 px-4 py-3">
                      <i
                        className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-xs font-bold text-white"
                        style={{ background: txn.category_color || "#7c3aed" }}
                      >
                        {(txn.merchant ?? txn.description).slice(0, 1)}
                      </i>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold text-slate-800 dark:text-zinc-100">{txn.merchant ?? txn.description}</p>
                        <p className="text-xs text-slate-400 dark:text-zinc-500">
                          {prettyDate(txn.date)} · {txn.category}
                        </p>
                      </div>
                      <p className={`shrink-0 text-sm font-extrabold tabular-nums ${moneyToneClass(amount)}`}>{formatINR(txn.amount)}</p>
                    </li>
                  );
                })}
              </ul>
              <table className="ft-ledger-table ft-desktop-ledger w-full min-w-[760px] text-left text-sm">
                <thead className="text-xs uppercase tracking-wide text-slate-400 dark:text-zinc-500">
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
                  {rows.slice(0, 8).map((txn) => {
                    const amount = Number(txn.amount);
                    return (
                      <tr key={txn.id} className="border-t border-violet-50 dark:border-white/5">
                        <td className="px-4 py-3">
                          <input type="checkbox" checked={Boolean(checked[txn.id])} onChange={() => onToggle(txn.id)} aria-label={`Select ${txn.description}`} />
                        </td>
                        <td className="whitespace-nowrap text-slate-500 dark:text-zinc-400">{prettyDate(txn.date)}</td>
                        <td className="font-medium text-slate-800 dark:text-zinc-100">{txn.description}</td>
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
                        <td className="text-slate-600 dark:text-zinc-300">{txn.account}</td>
                        <td className={`text-right font-extrabold tabular-nums ${moneyToneClass(amount)}`}>{formatINR(txn.amount)}</td>
                        <td>
                          <span
                            className={`rounded-full px-2 py-1 text-xs font-semibold ${
                              txn.status.toLowerCase() === "pending"
                                ? "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
                                : "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                            }`}
                          >
                            {txn.status}
                          </span>
                        </td>
                        <td className="pr-4 text-slate-400 dark:text-zinc-500">
                          <MoreHorizontal className="h-4 w-4" />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : null}
          {ledger === "Upcoming Bills" || ledger === "Recurring Payments" ? (
            <ul className="divide-y divide-violet-50 dark:divide-white/5">
              {data.upcoming_bills.length === 0 ? (
                <li className="px-5 py-6 text-sm text-slate-500 dark:text-zinc-400">No recurring payments on the twin calendar.</li>
              ) : (
                data.upcoming_bills.map((bill) => (
                  <li key={bill.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-sm">
                    <span className="font-semibold text-slate-800 dark:text-zinc-100">{bill.name}</span>
                    <span className="text-slate-500 dark:text-zinc-400">
                      {bill.frequency}
                      {bill.next_date ? ` · next ${bill.next_date}` : ""}
                    </span>
                    <span className="font-bold">{formatINR(bill.expected_amount)}</span>
                  </li>
                ))
              )}
            </ul>
          ) : null}
          {ledger === "Anomalies" ? (
            <ul className="divide-y divide-violet-50 dark:divide-white/5">
              {data.anomalies.map((item) => (
                <li key={item.id} className="px-5 py-3">
                  <p className="font-semibold text-slate-800 dark:text-zinc-100">{item.title}</p>
                  <p className="text-sm text-slate-500 dark:text-zinc-400">{item.explanation}</p>
                </li>
              ))}
              {data.anomalies.length === 0 ? <li className="px-5 py-6 text-sm text-slate-500 dark:text-zinc-400">No anomalies in this period.</li> : null}
            </ul>
          ) : null}
          {ledger === "Import History" ? <p className="px-5 py-6 text-sm text-slate-500 dark:text-zinc-400">Statement imports stay in preview until you confirm them. Open Import Statement to start a CSV upload.</p> : null}
        </div>

        <div className="ft-card flex h-full flex-col p-4">
          <h2 className="font-bold text-slate-900 dark:text-zinc-50">Quick Actions</h2>
          <div className="mt-3 flex flex-1 flex-col justify-evenly gap-2">
            {(
              [
                [Plus, "Add a Transaction", "Manually record an income or expense", () => onJump("Transactions")],
                [Upload, "Import Statement", "Upload CSV or PDF bank statement", () => onJump("Import")],
                [Landmark, "Manage Accounts", "Add or update your bank, card, or cash accounts", () => onJump("Accounts")],
                [PiggyBank, "Set a Budget", "Track and control your spending", () => onJump("Budgets")],
                [Target, "Create a Goal", "Save for something important", () => onJump("Goals")],
                [Tags, "Review Categories", "See where spend landed this period", () => onJump("Categories")],
                [Store, "Check Merchants", "Concentration across debit merchants", () => onJump("Merchants")],
              ] as [LucideIcon, string, string, () => void][]
            ).map(([Icon, title, body, action]) => (
              <button key={title} type="button" onClick={action} className="flex w-full items-start gap-3 rounded-2xl bg-violet-50/70 px-2 py-2.5 text-left hover:bg-violet-50 dark:bg-white/5 dark:hover:bg-white/10">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-violet-100 dark:bg-violet-500/15 text-violet-600 dark:text-violet-400">
                  <Icon className="h-4 w-4" />
                </span>
                <span>
                  <span className="block text-sm font-bold text-slate-800 dark:text-zinc-100">{title}</span>
                  <span className="block text-xs text-slate-500 dark:text-zinc-400">{body}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid items-stretch gap-3 lg:grid-cols-3">
        <div className="ft-card flex h-full flex-col p-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold">Budgets</h3>
            <button type="button" className="text-xs font-semibold text-violet-600 dark:text-violet-400" onClick={() => onJump("Budgets")}>View All →</button>
          </div>
          <div className="mt-2 flex flex-1 flex-col justify-evenly">
            {(data.budgets[0]?.categories ?? []).map((item) => (
              <div key={item.name} className="py-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-semibold text-slate-700 dark:text-zinc-200">{item.name}</span>
                  <span className="text-slate-500 dark:text-zinc-400">{formatINR(item.spent)} / {formatINR(item.limit)}</span>
                </div>
                <div className="mt-1.5 h-2 rounded-full bg-violet-100 dark:bg-violet-500/15">
                  <div className="h-2 rounded-full" style={{ width: `${Math.min(item.progress, 100)}%`, background: item.color || "#7c3aed" }} />
                </div>
                <p className="mt-1 text-right text-xs font-semibold text-slate-400 dark:text-zinc-500">{Math.round(item.progress)}%</p>
              </div>
            ))}
          </div>
        </div>
        <div className="ft-card flex h-full flex-col p-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold">Financial Goals</h3>
            <button type="button" className="text-xs font-semibold text-violet-600 dark:text-violet-400" onClick={() => onJump("Goals")}>View All Goals →</button>
          </div>
          <div className="mt-2 flex flex-1 flex-col justify-evenly">
            {data.goals.map((goal) => (
              <div key={goal.id} className="py-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="inline-flex items-center gap-2 font-semibold text-slate-700 dark:text-zinc-200">
                    <Target className="h-4 w-4 text-violet-500" />
                    {goal.name}
                  </span>
                  <span className="text-slate-500 dark:text-zinc-400">{formatINR(goal.current_amount)} / {formatINR(goal.target_amount)}</span>
                </div>
                <div className="mt-1.5 h-2 rounded-full bg-emerald-100 dark:bg-emerald-500/15">
                  <div className="h-2 rounded-full bg-emerald-500" style={{ width: `${Math.min(goal.progress, 100)}%` }} />
                </div>
                <p className="mt-1 text-right text-xs font-semibold text-emerald-600">{Math.round(goal.progress)}%</p>
              </div>
            ))}
          </div>
        </div>
        <div className="ft-card flex h-full flex-col p-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold">AI Insights</h3>
            <button type="button" className="text-xs font-semibold text-violet-600 dark:text-violet-400" onClick={onViewInsights}>View All →</button>
          </div>
          <ul className="mt-3 flex flex-1 flex-col justify-evenly gap-3">
            {data.insights.map((insight) => (
              <li key={insight.title} className="flex gap-3 rounded-2xl bg-violet-50/80 p-2.5 text-sm dark:bg-white/5">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-violet-100 text-violet-600 dark:bg-[#0c0c0e] dark:text-violet-400 dark:ring-1 dark:ring-white/8">
                  {insight.kind === "anomaly" ? <Bell className="h-4 w-4" /> : insight.kind === "suggestion" ? <Lightbulb className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
                </span>
                <span>
                  <span className="font-semibold text-slate-800 dark:text-zinc-100">{insight.title}</span>
                  <span className="mt-0.5 block text-slate-500 dark:text-zinc-400">{insight.body}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <form
        className="flex flex-col gap-4 rounded-[28px] border border-violet-100 bg-gradient-to-r from-violet-100 via-violet-50 to-white p-4 dark:border-white/10 dark:bg-none dark:bg-[#111113] md:flex-row md:items-center"
        onSubmit={(event) => {
          event.preventDefault();
          onSubmitAsk();
        }}
      >
        <div className="flex items-center gap-3 md:max-w-sm">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white text-violet-600 shadow-sm dark:bg-[#0c0c0e] dark:text-violet-400 dark:ring-1 dark:ring-white/10">
            <Sparkles className="h-5 w-5" />
          </span>
          <div>
            <p className="font-extrabold text-slate-900 dark:text-zinc-50">Let FinTwin AI do the heavy lifting!</p>
            <p className="text-sm text-slate-500 dark:text-zinc-400">Ask questions, analyze trends, and get personalized insights about your finances.</p>
          </div>
        </div>
        <label className="flex flex-1 items-center gap-2 rounded-full bg-white px-4 py-3 ring-1 ring-violet-100 dark:bg-[#0c0c0e] dark:ring-white/10">
          <input value={ask} onChange={(event) => onAsk(event.target.value)} placeholder='Ask something like "How much did I spend on food this month?"' className="w-full bg-transparent text-sm outline-none placeholder:text-slate-400 dark:placeholder:text-zinc-500" />
          <button type="submit" className="grid h-9 w-9 place-items-center rounded-full bg-violet-600 text-white" aria-label="Ask FinTwin">
            <Send className="h-4 w-4" />
          </button>
        </label>
      </form>
    </div>
  );
}

function KpiStrip({
  items,
}: {
  items: { label: string; value: string; hint?: string; series: number[]; color: string; wash: string }[];
}) {
  return (
    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
      {items.map((item) => (
        <div key={item.label} className={`ft-stat p-4 ${item.wash}`}>
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-zinc-400">{item.label}</p>
          <div className="mt-2 flex items-end justify-between gap-2">
            <p className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-zinc-50">{item.value}</p>
            <Sparkline values={item.series} color={item.color} />
          </div>
          {item.hint ? (
            <p className="mt-2 text-xs font-semibold" style={{ color: item.color }}>
              {item.hint}
            </p>
          ) : null}
        </div>
      ))}
    </div>
  );
}

function AskStrip({ prompt }: { prompt: string }) {
  const router = useRouter();
  const [ask, setAsk] = useState("");
  return (
    <form
      className="flex flex-col gap-4 rounded-[28px] border border-violet-100 bg-gradient-to-r from-violet-100 via-violet-50 to-white p-4 dark:border-white/10 dark:bg-none dark:bg-[#111113] md:flex-row md:items-center"
      onSubmit={(event) => {
        event.preventDefault();
        const q = ask.trim() || prompt;
        router.push(`/dashboard/intelligence?q=${encodeURIComponent(q)}`);
      }}
    >
      <div className="flex items-center gap-3 md:max-w-sm">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white text-violet-600 shadow-sm dark:bg-[#0c0c0e] dark:text-violet-400 dark:ring-1 dark:ring-white/10">
          <Sparkles className="h-5 w-5" />
        </span>
        <div>
          <p className="text-base font-extrabold text-slate-900 dark:text-zinc-50">Ask FinTwin about this section</p>
          <p className="text-xs leading-relaxed text-slate-500 dark:text-zinc-400">Answers stay grounded in your twin — balances are never invented.</p>
        </div>
      </div>
      <label className="flex flex-1 items-center gap-2 rounded-full bg-white px-4 py-3 ring-1 ring-violet-100 dark:bg-[#0c0c0e] dark:ring-white/10">
        <input
          value={ask}
          onChange={(event) => setAsk(event.target.value)}
          placeholder={prompt}
          className="w-full bg-transparent text-sm text-slate-800 outline-none placeholder:text-slate-400 dark:text-zinc-100 dark:placeholder:text-zinc-500"
        />
        <button type="submit" className="grid h-9 w-9 place-items-center rounded-full bg-violet-600 text-white" aria-label="Ask FinTwin">
          <Send className="h-4 w-4" />
        </button>
      </label>
    </form>
  );
}

function SectionAside({
  title,
  body,
  points,
}: {
  title: string;
  body: string;
  points: string[];
}) {
  return (
    <aside className="flex h-full min-h-0">
      <div className="ft-card flex h-full w-full flex-col p-4">
        <h3 className="text-lg font-extrabold tracking-tight text-violet-700 dark:text-violet-300">{title}</h3>
        <p className="mt-2 text-[13px] leading-relaxed text-slate-600 dark:text-zinc-300">{body}</p>
        <ul className="mt-4 flex flex-1 flex-col justify-evenly gap-2">
          {points.map((point) => (
            <li key={point} className="rounded-2xl bg-violet-50 px-3 py-2.5 text-[12px] leading-snug text-slate-600 dark:bg-white/5 dark:text-zinc-300">
              {point}
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}

function AccountsPanel({ data }: { data: OverviewResponse }) {
  const liquid = data.accounts.filter((item) => item.is_liquid);
  const balanceSeries = data.accounts.map((item) => Math.abs(Number(item.current_balance)));
  const liquidSeries = liquid.map((item) => Number(item.current_balance));
  const expenseSeries = data.cashflow_trend.map((point) => Number(point.expenses));
  return (
    <div className="space-y-4">
      <KpiStrip
        items={[
          { label: "Linked accounts", value: String(data.accounts.length), hint: "on this twin", series: balanceSeries, color: "#7c3aed", wash: "bg-violet-50 border border-violet-200 dark:bg-violet-500/10 dark:border-violet-500/20" },
          { label: "Liquid accounts", value: String(liquid.length), hint: "cash-ready", series: liquidSeries, color: "#059669", wash: "bg-emerald-50 border border-emerald-200 dark:bg-emerald-500/10 dark:border-emerald-500/20" },
          { label: "Liquid savings", value: formatINR(data.kpis.liquid_savings), hint: data.kpis.runway_months ? `${data.kpis.runway_months} mo runway` : "runway n/a", series: liquidSeries, color: "#0ea5e9", wash: "bg-sky-50 border border-sky-200 dark:bg-sky-500/10 dark:border-sky-500/20" },
          { label: "Period expenses", value: formatINR(data.kpis.expenses), hint: data.period.label, series: expenseSeries, color: "#6366f1", wash: "bg-indigo-50 border border-indigo-200 dark:bg-indigo-500/10 dark:border-indigo-500/20" },
        ]}
      />
      <div className="grid items-stretch gap-3 xl:grid-cols-[minmax(0,1fr)_300px]">
        <section className="ft-card flex h-full flex-col overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-violet-50 px-5 py-4 dark:border-white/5">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-zinc-50">Account ledger</h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400">Institution, type, liquidity, and provenance for every linked account.</p>
            </div>
            <span className="rounded-full bg-violet-50 px-3 py-1 text-[11px] font-semibold text-violet-700 dark:bg-white/5 dark:text-violet-300">{data.period.label}</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="text-[11px] uppercase tracking-wide text-slate-400 dark:text-zinc-500">
                <tr>
                  <th className="px-5 py-3">Account</th>
                  <th>Institution</th>
                  <th>Type</th>
                  <th>Liquidity</th>
                  <th className="pr-5 text-right">Balance</th>
                </tr>
              </thead>
              <tbody>
                {data.accounts.map((item) => (
                  <tr key={item.id} className="border-t border-violet-50 dark:border-white/5">
                    <td className="px-5 py-3">
                      <p className="font-semibold text-slate-800 dark:text-zinc-100">{item.name}</p>
                      <p className="text-[10px] uppercase tracking-wide text-slate-400 dark:text-zinc-500">{item.provenance}</p>
                    </td>
                    <td className="text-slate-600 dark:text-zinc-300">{item.institution ?? "—"}</td>
                    <td>
                      <span className="rounded-full bg-violet-50 px-2 py-1 text-[11px] font-semibold text-violet-700 dark:bg-white/5 dark:text-violet-300">{item.account_type}</span>
                    </td>
                    <td className="text-xs font-semibold text-slate-500 dark:text-zinc-400">{item.is_liquid ? "Liquid" : "Illiquid"}</td>
                    <td className={`pr-5 text-right text-[15px] font-extrabold tabular-nums ${moneyToneClass(item.current_balance)}`}>
                      {formatINR(item.current_balance)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <SectionAside
          title="Why accounts matter"
          body="Liquid balances feed runway and Simulations. Credit and loan accounts stay visible so net worth never hides leverage."
          points={[
            "Liquid tags drive LiquidityOS available cash.",
            "Provenance stays on every row — synthetic or manual.",
            "Negative credit balances are liabilities, not spend.",
            "Open Simulations to stress salary delay against liquid cash.",
          ]}
        />
      </div>
      <div className="grid items-stretch gap-3 lg:grid-cols-3">
        <section className="ft-card flex h-full flex-col p-4">
          <h3 className="font-bold text-slate-900 dark:text-zinc-50">Liquidity snapshot</h3>
          <dl className="mt-3 space-y-2 text-sm">
            <div className="flex justify-between rounded-2xl bg-sky-50 px-3 py-2 dark:bg-sky-500/10">
              <dt className="text-slate-500 dark:text-zinc-400">Liquid savings</dt>
              <dd className="font-bold tabular-nums">{formatINR(data.kpis.liquid_savings)}</dd>
            </div>
            <div className="flex justify-between rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
              <dt className="text-slate-500 dark:text-zinc-400">Runway</dt>
              <dd className="font-bold">{data.kpis.runway_months ? `${data.kpis.runway_months} mo` : "n/a"}</dd>
            </div>
            <div className="flex justify-between rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
              <dt className="text-slate-500 dark:text-zinc-400">Net worth</dt>
              <dd className="font-bold tabular-nums">{formatINR(data.kpis.net_worth)}</dd>
            </div>
          </dl>
        </section>
        <section className="ft-card flex h-full flex-col p-4">
          <h3 className="font-bold text-slate-900 dark:text-zinc-50">Cash flow context</h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">How linked accounts are being used this period.</p>
          <div className="mt-2">
            <CashflowBars data={data.cashflow_trend} />
          </div>
        </section>
        <section className="ft-card flex h-full flex-col p-4">
          <h3 className="font-bold text-slate-900 dark:text-zinc-50">Health flags</h3>
          <ul className="mt-3 space-y-2 text-sm text-slate-600 dark:text-zinc-300">
            {data.health.flags.map((flag) => (
              <li key={flag.label} className="flex items-center gap-2 rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
                <span className={`h-2 w-2 rounded-full ${flag.ok ? "bg-emerald-500" : "bg-amber-400"}`} />
                {flag.label}
              </li>
            ))}
          </ul>
        </section>
      </div>
      <AskStrip prompt='Ask "Which accounts are liquid enough for a 30-day salary delay?"' />
    </div>
  );
}

function IncomeExpensesPanel({ data }: { data: OverviewResponse }) {
  const incomeSeries = data.cashflow_trend.map((point) => Number(point.income));
  const expenseSeries = data.cashflow_trend.map((point) => Number(point.expenses));
  const netSeries = incomeSeries.map((income, index) => income - (expenseSeries[index] ?? 0));
  const periodIncome = Number(data.kpis.income) || 0;
  const billTotal = data.upcoming_bills.reduce((sum, bill) => sum + Number(bill.expected_amount || 0), 0);
  const topCategory = data.spending_by_category[0];
  return (
    <div className="space-y-4">
      <KpiStrip
        items={[
          { label: "Period income", value: formatINR(data.kpis.income), hint: pct(data.kpis.income_change_pct), series: incomeSeries, color: "#059669", wash: "bg-emerald-50 border border-emerald-200 dark:bg-emerald-500/10 dark:border-emerald-500/20" },
          { label: "Period expenses", value: formatINR(data.kpis.expenses), hint: pct(data.kpis.expense_change_pct), series: expenseSeries, color: "#e11d48", wash: "bg-rose-50 border border-rose-200 dark:bg-rose-500/10 dark:border-rose-500/20" },
          { label: "Net cash flow", value: formatINR(data.kpis.net_cash_flow), hint: "income − expenses", series: netSeries, color: "#7c3aed", wash: "bg-violet-50 border border-violet-200 dark:bg-violet-500/10 dark:border-violet-500/20" },
          { label: "Savings rate", value: data.kpis.savings_rate ? `${data.kpis.savings_rate}%` : "n/a", hint: "of income kept", series: incomeSeries.map((v, i) => (v ? ((v - expenseSeries[i]) / v) * 100 : 0)), color: "#d97706", wash: "bg-amber-50 border border-amber-200 dark:bg-amber-500/10 dark:border-amber-500/20" },
        ]}
      />
      <div className="grid items-stretch gap-3 xl:grid-cols-[1.2fr_1fr_0.85fr]">
        <section className="ft-card flex h-full flex-col p-4">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-zinc-50">Income vs expenses</h2>
            <span className="rounded-full bg-violet-50 px-3 py-1 text-[11px] font-semibold text-violet-700 dark:bg-white/5 dark:text-violet-300">{data.period.label}</span>
          </div>
          <CashflowBars data={data.cashflow_trend} />
          <div className="mt-3 grid flex-1 grid-cols-3 content-end gap-2">
            <div className="rounded-2xl bg-emerald-50/80 p-2.5 dark:bg-emerald-500/10">
              <p className="text-[10px] font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">Income</p>
              <p className="mt-1 text-sm font-extrabold tabular-nums">{formatINR(data.kpis.income)}</p>
            </div>
            <div className="rounded-2xl bg-rose-50/80 p-2.5 dark:bg-rose-500/10">
              <p className="text-[10px] font-bold uppercase tracking-wide text-rose-700 dark:text-rose-300">Expenses</p>
              <p className="mt-1 text-sm font-extrabold tabular-nums">{formatINR(data.kpis.expenses)}</p>
            </div>
            <div className="rounded-2xl bg-violet-50/80 p-2.5 dark:bg-white/5">
              <p className="text-[10px] font-bold uppercase tracking-wide text-violet-700 dark:text-violet-300">Net</p>
              <p className={`mt-1 text-sm font-extrabold tabular-nums ${moneyToneClass(data.kpis.net_cash_flow)}`}>{formatINR(data.kpis.net_cash_flow)}</p>
            </div>
          </div>
        </section>
        <section className="ft-card flex h-full min-h-0 flex-col p-4">
          <h2 className="text-lg font-extrabold text-emerald-700 dark:text-emerald-300">Income sources</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">Labeled inflows stored on the twin.</p>
          <ul className="mt-3 flex min-h-0 flex-1 flex-col gap-2">
            {data.income_sources.map((item) => {
              const amount = Number(item.monthly_amount) || 0;
              const share = periodIncome > 0 ? Math.round((amount / periodIncome) * 100) : 0;
              return (
                <li key={item.id} className="flex min-h-0 flex-1 flex-col justify-between rounded-2xl bg-emerald-50 px-3 py-3 dark:bg-emerald-500/10">
                  <div className="flex justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-semibold text-slate-800 dark:text-zinc-100">{item.name}</p>
                      <p className="text-[10px] uppercase tracking-wide text-emerald-700/70 dark:text-emerald-300/70">{item.provenance}</p>
                    </div>
                    <span className="shrink-0 text-[15px] font-extrabold tabular-nums text-emerald-700 dark:text-emerald-300">{formatINR(item.monthly_amount)}</span>
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-2 text-[11px] text-slate-600 dark:text-zinc-300">
                    <div className="rounded-xl bg-white/70 px-2 py-1.5 dark:bg-black/20">
                      <p className="text-[10px] uppercase tracking-wide text-slate-400 dark:text-zinc-500">Share of period</p>
                      <p className="font-bold tabular-nums text-emerald-700 dark:text-emerald-300">{share}%</p>
                    </div>
                    <div className="rounded-xl bg-white/70 px-2 py-1.5 dark:bg-black/20">
                      <p className="text-[10px] uppercase tracking-wide text-slate-400 dark:text-zinc-500">Sources on twin</p>
                      <p className="font-bold tabular-nums">{data.income_sources.length}</p>
                    </div>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white dark:bg-black/30">
                    <div className="h-full rounded-full bg-emerald-500" style={{ width: `${Math.max(4, share)}%` }} />
                  </div>
                  <div className="mt-2">
                    <Sparkline values={incomeSeries} color="#059669" />
                  </div>
                </li>
              );
            })}
            <li className="flex min-h-0 flex-1 flex-col justify-between rounded-2xl bg-violet-50 px-3 py-3 dark:bg-white/5">
              <div className="flex justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-slate-800 dark:text-zinc-100">Period income</p>
                  <p className="text-[11px] text-slate-500 dark:text-zinc-400">{pct(data.kpis.income_change_pct) ?? data.period.label}</p>
                </div>
                <span className="shrink-0 text-[15px] font-extrabold tabular-nums text-emerald-700 dark:text-emerald-300">{formatINR(data.kpis.income)}</span>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2 text-[11px]">
                <div className="rounded-xl bg-white/70 px-2 py-1.5 dark:bg-black/20">
                  <p className="text-[10px] uppercase tracking-wide text-slate-400 dark:text-zinc-500">Expenses</p>
                  <p className="font-bold tabular-nums text-rose-700 dark:text-rose-300">{formatINR(data.kpis.expenses)}</p>
                </div>
                <div className="rounded-xl bg-white/70 px-2 py-1.5 dark:bg-black/20">
                  <p className="text-[10px] uppercase tracking-wide text-slate-400 dark:text-zinc-500">Savings rate</p>
                  <p className="font-bold tabular-nums">{data.kpis.savings_rate ? `${data.kpis.savings_rate}%` : "n/a"}</p>
                </div>
              </div>
              <div className="mt-2 flex items-center justify-between rounded-xl bg-white/70 px-2 py-1.5 text-[11px] dark:bg-black/20">
                <span className="text-slate-500 dark:text-zinc-400">Net cash flow</span>
                <span className={`font-extrabold tabular-nums ${moneyToneClass(data.kpis.net_cash_flow)}`}>{formatINR(data.kpis.net_cash_flow)}</span>
              </div>
            </li>
          </ul>
        </section>
        <SectionAside
          title="Reading the gap"
          body="A healthy twin keeps surplus months visible without smoothing over one-off spikes."
          points={[
            "Expense change % compares to the previous period only.",
            "Category pressure is detailed under Categories.",
            "Use Simulations if surplus turns negative after a salary delay.",
          ]}
        />
      </div>
      <section className="ft-card flex h-full flex-col p-4">
        <h2 className="text-lg font-extrabold text-slate-900 dark:text-zinc-50">Expense pressure by category</h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">Top shares of total spend for {data.period.label}.</p>
        <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {data.spending_by_category.map((item) => (
            <div key={item.name} className="rounded-2xl bg-violet-50 p-3 dark:bg-white/5">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-[13px] font-semibold text-slate-800 dark:text-zinc-100">
                  <i className="h-2.5 w-2.5 rounded-full" style={{ background: item.color || "#7c3aed" }} />
                  {item.name}
                </span>
                <span className="text-[12px] font-bold text-violet-700 dark:text-violet-300">{item.share}%</span>
              </div>
              <p className="mt-2 text-[15px] font-extrabold tabular-nums text-slate-900 dark:text-zinc-50">{formatINR(item.amount)}</p>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white dark:bg-black/30">
                <div className="h-full rounded-full" style={{ width: `${Math.max(4, item.share)}%`, background: item.color || "#7c3aed" }} />
              </div>
            </div>
          ))}
        </div>
      </section>
      <div className="grid items-stretch gap-3 xl:grid-cols-[1.05fr_1fr_0.95fr]">
        <section className="ft-card flex h-full min-h-0 flex-col p-4">
          <h2 className="text-lg font-extrabold text-slate-900 dark:text-zinc-50">Category mix</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">Same donut shares as Overview for {data.period.label}.</p>
          <div className="mt-3 flex min-h-0 flex-1 flex-col">
            <SpendDonut data={data.spending_by_category} total={data.kpis.expenses} fill />
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2">
            <div className="rounded-2xl bg-violet-50/80 p-2.5 dark:bg-white/5">
              <p className="text-[10px] font-bold uppercase tracking-wide text-violet-700 dark:text-violet-300">Top slice</p>
              <p className="mt-1 truncate text-[12px] font-extrabold">{topCategory?.name ?? "—"}</p>
              <p className="text-[11px] tabular-nums text-slate-500 dark:text-zinc-400">{topCategory ? `${topCategory.share}%` : ""}</p>
            </div>
            <div className="rounded-2xl bg-rose-50/80 p-2.5 dark:bg-rose-500/10">
              <p className="text-[10px] font-bold uppercase tracking-wide text-rose-700 dark:text-rose-300">Expenses</p>
              <p className="mt-1 text-[12px] font-extrabold tabular-nums">{formatINR(data.kpis.expenses)}</p>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400">{pct(data.kpis.expense_change_pct) ?? data.period.label}</p>
            </div>
            <div className="rounded-2xl bg-sky-50/80 p-2.5 dark:bg-sky-500/10">
              <p className="text-[10px] font-bold uppercase tracking-wide text-sky-700 dark:text-sky-300">Slices</p>
              <p className="mt-1 text-[12px] font-extrabold tabular-nums">{data.spending_by_category.length}</p>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400">on twin</p>
            </div>
          </div>
        </section>
        <section className="ft-card flex h-full min-h-0 flex-col p-4">
          <h2 className="font-bold text-slate-900 dark:text-zinc-50">Bills & recurring drag</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">Upcoming amounts that keep hitting expenses.</p>
          <ul className="mt-3 flex min-h-0 flex-1 flex-col gap-2">
            {data.upcoming_bills.slice(0, 5).map((bill) => {
              const amount = Number(bill.expected_amount) || 0;
              const share = billTotal > 0 ? Math.round((amount / billTotal) * 100) : 0;
              return (
                <li key={bill.id} className="flex min-h-0 flex-1 flex-col justify-center rounded-2xl bg-violet-50 px-3 py-2.5 text-sm dark:bg-white/5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-800 dark:text-zinc-100">{bill.name}</p>
                      <p className="text-[10px] uppercase tracking-wide text-slate-400 dark:text-zinc-500">
                        {bill.frequency}
                        {bill.next_date ? ` · ${bill.next_date}` : ""}
                      </p>
                    </div>
                    <span className="shrink-0 font-extrabold tabular-nums">{formatINR(bill.expected_amount)}</span>
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white dark:bg-black/30">
                      <div className="h-full rounded-full bg-violet-500" style={{ width: `${Math.max(4, share)}%` }} />
                    </div>
                    <span className="w-10 text-right text-[10px] font-bold text-violet-600 dark:text-violet-300">{share}%</span>
                  </div>
                </li>
              );
            })}
            {data.upcoming_bills.length === 0 ? <li className="text-sm text-slate-500 dark:text-zinc-400">No upcoming bills on the twin.</li> : null}
          </ul>
          <div className="mt-2 flex items-center justify-between rounded-2xl bg-rose-50 px-3 py-2 text-[12px] dark:bg-rose-500/10">
            <span className="font-semibold text-slate-600 dark:text-zinc-300">Recurring total · {data.upcoming_bills.length} bills</span>
            <span className="font-extrabold tabular-nums text-rose-700 dark:text-rose-300">{formatINR(billTotal)}</span>
          </div>
        </section>
        <section className="ft-card flex h-full min-h-0 flex-col p-4">
          <h2 className="font-bold text-slate-900 dark:text-zinc-50">Surplus checklist</h2>
          <dl className="mt-3 flex min-h-0 flex-1 flex-col justify-evenly gap-2 text-sm">
            <div className="flex justify-between rounded-2xl bg-emerald-50 px-3 py-2 dark:bg-emerald-500/10">
              <dt className="text-slate-500 dark:text-zinc-400">Income</dt>
              <dd className="font-bold tabular-nums text-emerald-700 dark:text-emerald-300">{formatINR(data.kpis.income)}</dd>
            </div>
            <div className="flex justify-between rounded-2xl bg-rose-50 px-3 py-2 dark:bg-rose-500/10">
              <dt className="text-slate-500 dark:text-zinc-400">Expenses</dt>
              <dd className="font-bold tabular-nums text-rose-700 dark:text-rose-300">{formatINR(data.kpis.expenses)}</dd>
            </div>
            <div className="flex justify-between rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
              <dt className="text-slate-500 dark:text-zinc-400">Net cash flow</dt>
              <dd className="font-bold tabular-nums">{formatINR(data.kpis.net_cash_flow)}</dd>
            </div>
            <div className="flex justify-between rounded-2xl bg-amber-50 px-3 py-2 dark:bg-amber-500/10">
              <dt className="text-slate-500 dark:text-zinc-400">Savings rate</dt>
              <dd className="font-bold">{data.kpis.savings_rate ? `${data.kpis.savings_rate}%` : "n/a"}</dd>
            </div>
            <div className="flex justify-between rounded-2xl bg-sky-50 px-3 py-2 dark:bg-sky-500/10">
              <dt className="text-slate-500 dark:text-zinc-400">Liquid savings</dt>
              <dd className="font-bold tabular-nums text-sky-700 dark:text-sky-300">{formatINR(data.kpis.liquid_savings)}</dd>
            </div>
          </dl>
          <ul className="mt-3 space-y-2 text-[12px] text-slate-600 dark:text-zinc-300">
            {data.insights.slice(0, 2).map((insight) => (
              <li key={insight.title} className="rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
                <span className="font-semibold text-slate-800 dark:text-zinc-100">{insight.title}.</span> {insight.body}
              </li>
            ))}
            {data.anomalies.slice(0, 1).map((item) => (
              <li key={item.id} className="rounded-2xl bg-amber-50 px-3 py-2 dark:bg-amber-500/10">
                <span className="font-semibold">{item.title}.</span> {item.explanation}
              </li>
            ))}
          </ul>
        </section>
      </div>
      <AskStrip prompt='Ask "Why did expenses rise versus the prior period?"' />
    </div>
  );
}

function MerchantsPanel({
  data,
  merchants,
  merchantsTotal,
  merchantsPeriod,
  loading,
}: {
  data: OverviewResponse;
  merchants: { name: string; amount: string; share: number }[];
  merchantsTotal?: string;
  merchantsPeriod?: string;
  loading: boolean;
}) {
  const top = merchants[0];
  const series = merchants.slice(0, 8).map((item) => Number(item.amount));
  const expenseSeries = data.cashflow_trend.map((p) => Number(p.expenses));
  const periodLabel = merchantsPeriod ?? "Last month";
  const topShare = merchants.slice(0, 3).reduce((sum, item) => sum + item.share, 0);
  const merchantTxnHits = data.recent_transactions.filter((txn) =>
    merchants.some((merchant) => (txn.merchant ?? txn.description).toLowerCase() === merchant.name.toLowerCase()),
  );
  return (
    <div className="space-y-4">
      <KpiStrip
        items={[
          { label: "Merchants", value: loading ? "…" : String(merchants.length), hint: periodLabel, series, color: "#7c3aed", wash: "bg-violet-50 border border-violet-200 dark:bg-violet-500/10 dark:border-violet-500/20" },
          { label: "Top merchant", value: top ? formatINR(top.amount) : "—", hint: top?.name ?? "n/a", series, color: "#f97316", wash: "bg-orange-50 border border-orange-200 dark:bg-orange-500/10 dark:border-orange-500/20" },
          { label: "Merchant spend", value: merchantsTotal ? formatINR(merchantsTotal) : "—", hint: "debit rollup", series, color: "#0ea5e9", wash: "bg-sky-50 border border-sky-200 dark:bg-sky-500/10 dark:border-sky-500/20" },
          { label: "Top-3 share", value: merchants.length ? `${topShare.toFixed(1)}%` : "—", hint: "of merchant spend", series, color: "#e11d48", wash: "bg-rose-50 border border-rose-200 dark:bg-rose-500/10 dark:border-rose-500/20" },
        ]}
      />
      <div className="grid items-stretch gap-3 xl:grid-cols-[minmax(0,1.15fr)_0.95fr_300px]">
        <section className="ft-card flex h-full flex-col overflow-hidden">
          <div className="border-b border-violet-50 px-5 py-4 dark:border-white/5">
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-zinc-50">Merchant concentration</h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400">
              From `/analytics/merchants` for {periodLabel}. Shares are % of merchant debit total
              {data.period.key === "custom" ? " (named period — custom overview range does not drive this rollup)." : "."}
            </p>
          </div>
          {loading ? (
            <p className="px-5 py-6 text-sm text-slate-500 dark:text-zinc-400">Loading merchants…</p>
          ) : merchants.length === 0 ? (
            <p className="px-5 py-6 text-sm text-slate-500 dark:text-zinc-400">No merchant debits in this period.</p>
          ) : (
            <ul className="flex flex-1 flex-col justify-evenly divide-y divide-violet-50 dark:divide-white/5">
              {merchants.map((item, index) => (
                <li key={item.name} className="flex items-center justify-between gap-3 px-5 py-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-violet-600 text-[11px] font-bold text-white">
                      {index + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-semibold text-slate-800 dark:text-zinc-100">{item.name}</p>
                      <p className="text-[10px] uppercase tracking-wide text-slate-400 dark:text-zinc-500">{item.share.toFixed(1)}% of merchant spend</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-[15px] font-extrabold tabular-nums text-slate-900 dark:text-zinc-50">{formatINR(item.amount)}</p>
                    <div className="mt-1 ml-auto h-1 w-24 overflow-hidden rounded-full bg-violet-50 dark:bg-white/5">
                      <div className="h-full rounded-full bg-violet-600" style={{ width: `${Math.max(8, item.share)}%` }} />
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="ft-card flex h-full flex-col overflow-hidden">
          <div className="border-b border-violet-50 px-5 py-4 dark:border-white/5">
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-zinc-50">Recent ledger hits</h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400">
              Recent twin rows whose merchant matches the analytics list ({merchantTxnHits.length} hits in the recent sample).
            </p>
          </div>
          <ul className="flex flex-1 flex-col justify-evenly divide-y divide-violet-50 dark:divide-white/5">
            {(merchantTxnHits.length ? merchantTxnHits : data.recent_transactions).slice(0, 8).map((txn) => (
              <li key={txn.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                <div className="min-w-0">
                  <p className="truncate font-semibold text-slate-800 dark:text-zinc-100">{txn.merchant ?? txn.description}</p>
                  <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                    {prettyDate(txn.date)} · {txn.category} · {txn.account ?? "—"}
                  </p>
                </div>
                <span className={`shrink-0 font-extrabold tabular-nums ${moneyToneClass(txn.amount)}`}>{formatINR(txn.amount)}</span>
              </li>
            ))}
            {data.recent_transactions.length === 0 ? (
              <li className="px-5 py-6 text-sm text-slate-500 dark:text-zinc-400">No recent transactions to cross-check.</li>
            ) : null}
          </ul>
        </section>
        <SectionAside
          title="Merchant habits"
          body="Concentration shows which merchants drive debit spend — useful before you set a food or shopping threshold."
          points={[
            "Ranks and shares come from the merchants analytics API.",
            merchants.length ? `Top 3 merchants are ${topShare.toFixed(1)}% of merchant spend.` : "No merchant concentration yet.",
            "Period expenses KPI stays on the Overview window for comparison.",
            "Ask Intelligence for a dining merchant breakup.",
          ]}
        />
      </div>
      <div className="grid items-stretch gap-3 xl:grid-cols-[1.15fr_0.95fr_0.9fr]">
        <section className="ft-card flex h-full min-h-0 flex-col p-4">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-zinc-50">Expense backdrop</h2>
            <span className="rounded-full bg-violet-50 px-3 py-1 text-[11px] font-semibold text-violet-700 dark:bg-white/5 dark:text-violet-300">{data.period.label}</span>
          </div>
          <p className="mb-3 text-xs text-slate-500 dark:text-zinc-400">Cash-flow trend for the Overview window — compare against merchant concentration above.</p>
          <CashflowBars data={data.cashflow_trend} />
          <div className="mt-3 grid min-h-0 flex-1 grid-cols-2 items-stretch gap-2">
            <div className="flex h-full min-h-0 flex-col justify-between rounded-2xl bg-rose-50/80 p-3 dark:bg-rose-500/10">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wide text-rose-700 dark:text-rose-300">Period expenses</p>
                <p className="mt-1 text-sm font-extrabold tabular-nums text-slate-900 dark:text-zinc-50">{formatINR(data.kpis.expenses)}</p>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-zinc-400">{pct(data.kpis.expense_change_pct) ?? data.period.label}</p>
              </div>
              <div className="mt-2 space-y-1.5 text-[11px]">
                <div className="flex justify-between gap-2 rounded-xl bg-white/70 px-2 py-1.5 dark:bg-black/20">
                  <span className="text-slate-500 dark:text-zinc-400">Income</span>
                  <span className="font-bold tabular-nums text-emerald-700 dark:text-emerald-300">{formatINR(data.kpis.income)}</span>
                </div>
                <div className="flex justify-between gap-2 rounded-xl bg-white/70 px-2 py-1.5 dark:bg-black/20">
                  <span className="text-slate-500 dark:text-zinc-400">Net cash flow</span>
                  <span className={`font-bold tabular-nums ${moneyToneClass(data.kpis.net_cash_flow)}`}>{formatINR(data.kpis.net_cash_flow)}</span>
                </div>
                <div className="flex justify-between gap-2 rounded-xl bg-white/70 px-2 py-1.5 dark:bg-black/20">
                  <span className="text-slate-500 dark:text-zinc-400">Savings rate</span>
                  <span className="font-bold tabular-nums">{data.kpis.savings_rate ? `${data.kpis.savings_rate}%` : "n/a"}</span>
                </div>
              </div>
              <div className="mt-2">
                <Sparkline values={expenseSeries} color="#e11d48" />
              </div>
            </div>
            <div className="flex h-full min-h-0 flex-col justify-between rounded-2xl bg-violet-50/80 p-3 dark:bg-white/5">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wide text-violet-700 dark:text-violet-300">Merchant total</p>
                <p className="mt-1 text-sm font-extrabold tabular-nums text-slate-900 dark:text-zinc-50">{merchantsTotal ? formatINR(merchantsTotal) : "—"}</p>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-zinc-400">{periodLabel} · {merchants.length} merchants</p>
              </div>
              <div className="mt-2 space-y-1.5 text-[11px]">
                <div className="flex justify-between gap-2 rounded-xl bg-white/70 px-2 py-1.5 dark:bg-black/20">
                  <span className="truncate text-slate-500 dark:text-zinc-400">Top merchant</span>
                  <span className="shrink-0 font-bold tabular-nums">{top ? formatINR(top.amount) : "—"}</span>
                </div>
                <div className="flex justify-between gap-2 rounded-xl bg-white/70 px-2 py-1.5 dark:bg-black/20">
                  <span className="truncate text-slate-500 dark:text-zinc-400">{top?.name ?? "Leader"}</span>
                  <span className="shrink-0 font-bold tabular-nums text-violet-700 dark:text-violet-300">{top ? `${top.share.toFixed(1)}%` : "—"}</span>
                </div>
                <div className="flex justify-between gap-2 rounded-xl bg-white/70 px-2 py-1.5 dark:bg-black/20">
                  <span className="text-slate-500 dark:text-zinc-400">Top-3 share</span>
                  <span className="font-bold tabular-nums">{merchants.length ? `${topShare.toFixed(1)}%` : "—"}</span>
                </div>
              </div>
              <div className="mt-2">
                <Sparkline values={series.length >= 2 ? series : expenseSeries} color="#7c3aed" />
              </div>
            </div>
          </div>
        </section>
        <section className="ft-card flex h-full flex-col p-4">
          <h2 className="text-lg font-extrabold text-slate-900 dark:text-zinc-50">Category home for spend</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">Where merchant debits usually land in the taxonomy.</p>
          <div className="mt-3">
            <SpendDonut data={data.spending_by_category} total={data.kpis.expenses} />
          </div>
          <ul className="mt-3 flex flex-1 flex-col justify-evenly gap-2">
            {data.spending_by_category.slice(0, 5).map((item) => (
              <li key={item.name} className="flex items-center justify-between gap-2 rounded-xl bg-violet-50/80 px-2.5 py-2 text-[12px] dark:bg-white/5">
                <span className="flex min-w-0 items-center gap-2 truncate font-semibold">
                  <i className="h-2 w-2 shrink-0 rounded-full" style={{ background: item.color || "#7c3aed" }} />
                  {item.name}
                </span>
                <span className="shrink-0 font-bold tabular-nums">{item.share}%</span>
              </li>
            ))}
          </ul>
        </section>
        <section className="ft-card flex h-full flex-col p-4">
          <h2 className="font-bold text-slate-900 dark:text-zinc-50">Watch & act</h2>
          <ul className="mt-3 flex flex-1 flex-col justify-evenly gap-2 text-[12px] leading-snug text-slate-600 dark:text-zinc-300">
            {top ? (
              <li className="rounded-2xl bg-orange-50 px-3 py-2.5 dark:bg-orange-500/10">
                {top.name} leads at {formatINR(top.amount)} ({top.share.toFixed(1)}% of merchant spend).
              </li>
            ) : null}
            <li className="rounded-2xl bg-violet-50 px-3 py-2.5 dark:bg-white/5">
              Period expenses {formatINR(data.kpis.expenses)}
              {merchantsTotal ? ` · merchant debit total ${formatINR(merchantsTotal)}` : ""}.
            </li>
            {(data.budgets[0]?.categories ?? []).map((item) => (
              <li key={item.name} className="rounded-2xl bg-violet-50 px-3 py-2.5 dark:bg-white/5">
                Budget {item.name}: {Math.round(item.progress)}% used ({formatINR(item.spent)} / {formatINR(item.limit)}).
              </li>
            ))}
            {data.anomalies.map((item) => (
              <li key={item.id} className="rounded-2xl bg-amber-50 px-3 py-2.5 dark:bg-amber-500/10">
                <span className="font-semibold">{item.title}.</span> {item.explanation}
              </li>
            ))}
            {data.insights.map((insight) => (
              <li key={insight.title} className="rounded-2xl bg-violet-50 px-3 py-2.5 dark:bg-white/5">
                <span className="font-semibold text-slate-800 dark:text-zinc-100">{insight.title}.</span> {insight.body}
              </li>
            ))}
          </ul>
        </section>
      </div>
      <AskStrip prompt='Ask "Which merchants drove dining spend?"' />
    </div>
  );
}

function CategoriesPanel({ data }: { data: OverviewResponse }) {
  const top = data.spending_by_category[0];
  return (
    <div className="space-y-4">
      <KpiStrip
        items={[
          { label: "Categories", value: String(data.spending_by_category.length), hint: "tracked this period", series: data.spending_by_category.map((item) => item.share), color: "#7c3aed", wash: "bg-violet-50 border border-violet-200 dark:bg-violet-500/10 dark:border-violet-500/20" },
          { label: "Top category", value: top ? formatINR(top.amount) : "—", hint: top ? `${top.name} · ${top.share}%` : "n/a", series: data.cashflow_trend.map((p) => Number(p.expenses)), color: "#e11d48", wash: "bg-rose-50 border border-rose-200 dark:bg-rose-500/10 dark:border-rose-500/20" },
          { label: "Total expenses", value: formatINR(data.kpis.expenses), hint: data.period.label, series: data.cashflow_trend.map((p) => Number(p.expenses)), color: "#f97316", wash: "bg-orange-50 border border-orange-200 dark:bg-orange-500/10 dark:border-orange-500/20" },
          { label: "vs prior period", value: data.kpis.expense_change_pct === null || data.kpis.expense_change_pct === undefined ? "—" : `${data.kpis.expense_change_pct > 0 ? "+" : ""}${data.kpis.expense_change_pct.toFixed(1)}%`, hint: "expense change", series: data.cashflow_trend.map((p) => Number(p.expenses)), color: "#db2777", wash: "bg-pink-50 border border-pink-200 dark:bg-pink-500/10 dark:border-pink-500/20" },
        ]}
      />
      <div className="grid items-stretch gap-3 xl:grid-cols-[1.05fr_1fr_0.85fr]">
        <section className="ft-card flex h-full min-h-0 flex-col p-4">
          <h2 className="text-lg font-extrabold text-slate-900 dark:text-zinc-50">Category mix</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">Donut uses the same shares as Overview.</p>
          <div className="mt-3 flex min-h-0 flex-1 flex-col">
            <SpendDonut data={data.spending_by_category} total={data.kpis.expenses} fill />
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <div className="rounded-2xl bg-rose-50/80 p-2.5 dark:bg-rose-500/10">
              <p className="text-[10px] font-bold uppercase tracking-wide text-rose-700 dark:text-rose-300">Expenses</p>
              <p className="mt-1 text-sm font-extrabold tabular-nums">{formatINR(data.kpis.expenses)}</p>
            </div>
            <div className="rounded-2xl bg-violet-50/80 p-2.5 dark:bg-white/5">
              <p className="text-[10px] font-bold uppercase tracking-wide text-violet-700 dark:text-violet-300">Slices</p>
              <p className="mt-1 text-sm font-extrabold tabular-nums">{data.spending_by_category.length}</p>
            </div>
          </div>
        </section>
        <section className="ft-card flex h-full flex-col p-4">
          <h2 className="text-lg font-extrabold text-violet-700 dark:text-violet-300">Category detail</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">Amount and share for every labeled slice.</p>
          <ul className="mt-4 flex flex-1 flex-col justify-evenly gap-2">
            {data.spending_by_category.map((item) => (
              <li key={item.name} className="rounded-xl bg-violet-50/70 px-2.5 py-2 dark:bg-white/5">
                <div className="flex items-center justify-between gap-2 text-[13px]">
                  <span className="flex items-center gap-2 font-semibold text-slate-800 dark:text-zinc-100">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: item.color || "#7c3aed" }} />
                    {item.name}
                  </span>
                  <span className="font-extrabold tabular-nums text-slate-900 dark:text-zinc-50">{formatINR(item.amount)}</span>
                </div>
                <div className="mt-1 flex items-center gap-2">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-violet-50 dark:bg-white/5">
                    <div className="h-full rounded-full" style={{ width: `${Math.max(4, item.share)}%`, background: item.color || "#7c3aed" }} />
                  </div>
                  <span className="w-10 text-right text-[11px] font-bold text-violet-600 dark:text-violet-300">{item.share}%</span>
                </div>
              </li>
            ))}
          </ul>
        </section>
        <SectionAside
          title="Category hygiene"
          body="Shares always add toward period expenses. Unmapped spend stays visible so totals remain explainable."
          points={[
            "Colors are stable across Overview and Intelligence.",
            "Budgets attach to these same category names.",
            "Ask FinTwin which category rose the most.",
          ]}
        />
      </div>
      <div className="grid items-stretch gap-3 lg:grid-cols-3">
        <section className="ft-card flex h-full flex-col p-4">
          <h3 className="font-bold text-slate-900 dark:text-zinc-50">Expense trend</h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">Cash-flow backdrop for category pressure.</p>
          <div className="mt-2">
            <CashflowBars data={data.cashflow_trend} />
          </div>
        </section>
        <section className="ft-card flex h-full flex-col p-4">
          <h3 className="font-bold text-slate-900 dark:text-zinc-50">Budget attachment</h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">Which categories already have a twin limit.</p>
          <ul className="mt-3 space-y-2 text-[12px]">
            {data.spending_by_category.slice(0, 6).map((item) => {
              const budget = (data.budgets[0]?.categories ?? []).find((line) => line.name.toLowerCase() === item.name.toLowerCase());
              return (
                <li key={item.name} className="flex justify-between gap-2 rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
                  <span className="font-semibold text-slate-800 dark:text-zinc-100">{item.name}</span>
                  <span className="text-slate-500 dark:text-zinc-400">{budget ? `${Math.round(budget.progress)}% of limit` : "no budget line"}</span>
                </li>
              );
            })}
          </ul>
        </section>
        <section className="ft-card flex h-full flex-col p-4">
          <h3 className="font-bold text-slate-900 dark:text-zinc-50">Merchants & anomalies</h3>
          <ul className="mt-3 space-y-2 text-[12px] text-slate-600 dark:text-zinc-300">
            {data.recent_transactions.slice(0, 3).map((txn) => (
              <li key={txn.id} className="rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
                <span className="font-semibold text-slate-800 dark:text-zinc-100">{txn.merchant ?? txn.description}</span>
                <span className="mt-0.5 block text-slate-500 dark:text-zinc-400">
                  {txn.category} · {formatINR(txn.amount)}
                </span>
              </li>
            ))}
            {data.anomalies.slice(0, 1).map((item) => (
              <li key={item.id} className="rounded-2xl bg-amber-50 px-3 py-2 dark:bg-amber-500/10">
                <span className="font-semibold">{item.title}.</span> {item.explanation}
              </li>
            ))}
          </ul>
        </section>
      </div>
      <AskStrip prompt='Ask "Which category increased the most?"' />
    </div>
  );
}

function BudgetsPanel({ data }: { data: OverviewResponse }) {
  const lines = data.budgets[0]?.categories ?? [];
  const over = lines.filter((item) => item.progress >= 100);
  const under = lines.filter((item) => item.progress < 80);
  const avg = lines.length ? Math.round(lines.reduce((sum, item) => sum + item.progress, 0) / lines.length) : 0;
  const spentTotal = lines.reduce((sum, item) => sum + Number(item.spent || 0), 0);
  const limitTotal = lines.reduce((sum, item) => sum + Number(item.limit || 0), 0);
  const headroom = Math.max(0, limitTotal - spentTotal);
  const expenseSeries = data.cashflow_trend.map((p) => Number(p.expenses));
  const ranked = [...lines].sort((a, b) => b.progress - a.progress);
  return (
    <div className="space-y-4">
      <KpiStrip
        items={[
          { label: "Budget lines", value: String(lines.length), hint: data.budgets[0]?.name ?? "active plan", series: lines.map((item) => item.progress), color: "#7c3aed", wash: "bg-violet-50 border border-violet-200 dark:bg-violet-500/10 dark:border-violet-500/20" },
          { label: "Avg used", value: `${avg}%`, hint: "across lines", series: lines.map((item) => item.progress), color: "#d97706", wash: "bg-amber-50 border border-amber-200 dark:bg-amber-500/10 dark:border-amber-500/20" },
          { label: "At / over limit", value: String(over.length), hint: over[0]?.name ?? "needs attention", series: lines.map((item) => item.progress), color: "#e11d48", wash: "bg-rose-50 border border-rose-200 dark:bg-rose-500/10 dark:border-rose-500/20" },
          { label: "Headroom left", value: formatINR(headroom), hint: limitTotal ? `${Math.round((headroom / limitTotal) * 100)}% of limits` : data.period.label, series: expenseSeries, color: "#059669", wash: "bg-emerald-50 border border-emerald-200 dark:bg-emerald-500/10 dark:border-emerald-500/20" },
        ]}
      />
      <div className="grid items-stretch gap-3 xl:grid-cols-[minmax(0,1.15fr)_0.95fr_300px]">
        <section className="ft-card flex h-full flex-col p-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-zinc-50">{data.budgets[0]?.name ?? "Budgets"}</h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">Spent vs limit for each twin-authored line. Remaining never invents a higher ceiling.</p>
            </div>
            <span className="rounded-full bg-violet-50 px-3 py-1 text-[11px] font-semibold text-violet-700 dark:bg-white/5 dark:text-violet-300">{data.period.label}</span>
          </div>
          {lines.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500 dark:text-zinc-400">No budget lines configured for this twin yet.</p>
          ) : (
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              {lines.map((item) => {
                const remaining = Math.max(0, Number(item.limit) - Number(item.spent));
                return (
                  <div key={item.name} className="rounded-2xl bg-violet-50 p-4 dark:bg-white/5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="flex items-center gap-2 text-[13px] font-semibold text-slate-800 dark:text-zinc-100">
                        <i className="h-2.5 w-2.5 rounded-full" style={{ background: item.color || "#7c3aed" }} />
                        {item.name}
                      </p>
                      <span className={`text-[12px] font-bold ${item.progress >= 100 ? "text-rose-600 dark:text-rose-300" : "text-violet-700 dark:text-violet-300"}`}>{Math.round(item.progress)}%</span>
                    </div>
                    <p className="mt-2 text-[15px] font-extrabold tabular-nums text-slate-900 dark:text-zinc-50">
                      {formatINR(item.spent)} <span className="text-xs font-semibold text-slate-400 dark:text-zinc-500">/ {formatINR(item.limit)}</span>
                    </p>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-white dark:bg-black/30">
                      <div className="h-full rounded-full" style={{ width: `${Math.min(100, item.progress)}%`, background: item.color || "#7c3aed" }} />
                    </div>
                    <p className="mt-2 text-[11px] font-semibold text-slate-500 dark:text-zinc-400">
                      {item.progress >= 100 ? "Over limit — review Categories for drivers" : `${formatINR(remaining)} remaining this plan`}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </section>
        <section className="ft-card flex h-full flex-col overflow-hidden">
          <div className="border-b border-violet-50 px-5 py-4 dark:border-white/5">
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-zinc-50">Pressure ranking</h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400">Highest % used first — same spent/limit numbers as the cards.</p>
          </div>
          <ul className="divide-y divide-violet-50 dark:divide-white/5">
            {ranked.map((item, index) => (
              <li key={item.name} className="flex items-center justify-between gap-3 px-5 py-3">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-violet-600 text-[11px] font-bold text-white">{index + 1}</span>
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-semibold text-slate-800 dark:text-zinc-100">{item.name}</p>
                    <p className="text-[10px] uppercase tracking-wide text-slate-400 dark:text-zinc-500">
                      {formatINR(item.spent)} of {formatINR(item.limit)}
                    </p>
                  </div>
                </div>
                <span className={`text-[13px] font-extrabold tabular-nums ${item.progress >= 100 ? "text-rose-600 dark:text-rose-300" : "text-violet-700 dark:text-violet-300"}`}>{Math.round(item.progress)}%</span>
              </li>
            ))}
            {ranked.length === 0 ? <li className="px-5 py-6 text-sm text-slate-500 dark:text-zinc-400">No lines to rank yet.</li> : null}
          </ul>
        </section>
        <SectionAside
          title="Budget discipline"
          body="Limits are twin-authored. FinTwin highlights overruns but never silently raises a ceiling."
          points={[
            `${under.length} line${under.length === 1 ? "" : "s"} under 80% used.`,
            "Pair with Categories to see what filled each line.",
            "Household budgets stay separate until shared.",
            "Ask for a food budget grounded in this period.",
          ]}
        />
      </div>
      <div className="grid items-stretch gap-3 lg:grid-cols-3">
        <section className="ft-card flex h-full flex-col p-4">
          <h3 className="font-bold text-slate-900 dark:text-zinc-50">Plan totals</h3>
          <dl className="mt-3 space-y-2 text-sm">
            <div className="flex justify-between rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
              <dt className="text-slate-500 dark:text-zinc-400">Budgeted limits</dt>
              <dd className="font-bold tabular-nums">{formatINR(limitTotal)}</dd>
            </div>
            <div className="flex justify-between rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
              <dt className="text-slate-500 dark:text-zinc-400">Spent on lines</dt>
              <dd className="font-bold tabular-nums">{formatINR(spentTotal)}</dd>
            </div>
            <div className="flex justify-between rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
              <dt className="text-slate-500 dark:text-zinc-400">Period expenses</dt>
              <dd className="font-bold tabular-nums">{formatINR(data.kpis.expenses)}</dd>
            </div>
          </dl>
          <p className="mt-3 text-[11px] leading-relaxed text-slate-500 dark:text-zinc-400">Period expenses can exceed budgeted lines when unbudgeted categories exist — check Categories for the full mix.</p>
        </section>
        <section className="ft-card flex h-full flex-col p-4">
          <h3 className="font-bold text-slate-900 dark:text-zinc-50">Category cross-check</h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">Top spend shares for {data.period.label} next to budget names.</p>
          <ul className="mt-3 space-y-2">
            {data.spending_by_category.slice(0, 5).map((item) => {
              const budget = lines.find((line) => line.name.toLowerCase() === item.name.toLowerCase());
              return (
                <li key={item.name} className="flex items-center justify-between gap-2 rounded-2xl bg-violet-50 px-3 py-2 text-[12px] dark:bg-white/5">
                  <span className="flex min-w-0 items-center gap-2 font-semibold text-slate-800 dark:text-zinc-100">
                    <i className="h-2 w-2 shrink-0 rounded-full" style={{ background: item.color || "#7c3aed" }} />
                    <span className="truncate">{item.name}</span>
                  </span>
                  <span className="shrink-0 text-slate-500 dark:text-zinc-400">
                    {item.share}%{budget ? ` · budget ${Math.round(budget.progress)}%` : " · no line"}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
        <section className="ft-card flex h-full flex-col p-4">
          <h3 className="font-bold text-slate-900 dark:text-zinc-50">Watchouts</h3>
          <ul className="mt-3 space-y-2 text-[12px] leading-snug text-slate-600 dark:text-zinc-300">
            {over.length ? (
              over.map((item) => (
                <li key={item.name} className="rounded-2xl bg-rose-50 px-3 py-2 dark:bg-rose-500/10">
                  {item.name} is at {Math.round(item.progress)}% of its limit ({formatINR(item.spent)}).
                </li>
              ))
            ) : (
              <li className="rounded-2xl bg-emerald-50 px-3 py-2 dark:bg-emerald-500/10">No budget line is at or over 100% right now.</li>
            )}
            {data.insights.slice(0, 2).map((insight) => (
              <li key={insight.title} className="rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
                <span className="font-semibold text-slate-800 dark:text-zinc-100">{insight.title}.</span> {insight.body}
              </li>
            ))}
          </ul>
        </section>
      </div>
      <div className="grid items-stretch gap-3 xl:grid-cols-[1.15fr_0.95fr_0.9fr]">
        <section className="ft-card flex h-full min-h-0 flex-col overflow-hidden p-4">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-zinc-50">Expense trend while budgeting</h2>
            <span className="rounded-full bg-violet-50 px-3 py-1 text-[11px] font-semibold text-violet-700 dark:bg-white/5 dark:text-violet-300">{data.period.label}</span>
          </div>
          <p className="mb-3 text-xs text-slate-500 dark:text-zinc-400">Same cash-flow series as Overview — use it to see whether limits are fighting a rising spend month.</p>
          <CashflowBars data={data.cashflow_trend} />
          <div className="mt-3 grid min-h-0 flex-1 grid-cols-2 items-stretch gap-2">
            <div className="flex h-full min-h-0 flex-col justify-between rounded-2xl bg-rose-50/80 p-3 dark:bg-rose-500/10">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wide text-rose-700 dark:text-rose-300">Period expenses</p>
                <p className="mt-1 text-sm font-extrabold tabular-nums text-slate-900 dark:text-zinc-50">{formatINR(data.kpis.expenses)}</p>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-zinc-400">{pct(data.kpis.expense_change_pct) ?? data.period.label}</p>
              </div>
              <div className="mt-2 space-y-1.5 text-[11px]">
                <div className="flex justify-between gap-2 rounded-xl bg-white/70 px-2 py-1.5 dark:bg-black/20">
                  <span className="text-slate-500 dark:text-zinc-400">Spent on lines</span>
                  <span className="font-bold tabular-nums">{formatINR(spentTotal)}</span>
                </div>
                <div className="flex justify-between gap-2 rounded-xl bg-white/70 px-2 py-1.5 dark:bg-black/20">
                  <span className="text-slate-500 dark:text-zinc-400">At / over limit</span>
                  <span className="font-bold tabular-nums text-rose-700 dark:text-rose-300">{over.length}</span>
                </div>
                <div className="flex justify-between gap-2 rounded-xl bg-white/70 px-2 py-1.5 dark:bg-black/20">
                  <span className="text-slate-500 dark:text-zinc-400">Under 80%</span>
                  <span className="font-bold tabular-nums text-emerald-700 dark:text-emerald-300">{under.length}</span>
                </div>
              </div>
              <div className="mt-2">
                <Sparkline values={expenseSeries} color="#e11d48" />
              </div>
            </div>
            <div className="flex h-full min-h-0 flex-col justify-between rounded-2xl bg-violet-50/80 p-3 dark:bg-white/5">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wide text-violet-700 dark:text-violet-300">Plan limits</p>
                <p className="mt-1 text-sm font-extrabold tabular-nums text-slate-900 dark:text-zinc-50">{formatINR(limitTotal)}</p>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-zinc-400">{data.budgets[0]?.name ?? "Active plan"} · {lines.length} lines</p>
              </div>
              <div className="mt-2 space-y-1.5 text-[11px]">
                <div className="flex justify-between gap-2 rounded-xl bg-white/70 px-2 py-1.5 dark:bg-black/20">
                  <span className="text-slate-500 dark:text-zinc-400">Headroom</span>
                  <span className="font-bold tabular-nums text-emerald-700 dark:text-emerald-300">{formatINR(headroom)}</span>
                </div>
                <div className="flex justify-between gap-2 rounded-xl bg-white/70 px-2 py-1.5 dark:bg-black/20">
                  <span className="text-slate-500 dark:text-zinc-400">Avg used</span>
                  <span className="font-bold tabular-nums text-amber-700 dark:text-amber-300">{avg}%</span>
                </div>
                <div className="flex justify-between gap-2 rounded-xl bg-white/70 px-2 py-1.5 dark:bg-black/20">
                  <span className="text-slate-500 dark:text-zinc-400">Net cash flow</span>
                  <span className={`font-bold tabular-nums ${moneyToneClass(data.kpis.net_cash_flow)}`}>{formatINR(data.kpis.net_cash_flow)}</span>
                </div>
              </div>
              <div className="mt-2">
                <Sparkline values={lines.map((item) => item.progress)} color="#7c3aed" />
              </div>
            </div>
          </div>
        </section>
        <section className="ft-card flex h-full min-h-0 flex-col overflow-hidden p-4">
          <h2 className="text-lg font-extrabold text-slate-900 dark:text-zinc-50">Budgeted category mix</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">Donut of period spend; budget lines attach to matching category names.</p>
          <div className="mt-3 flex min-h-0 flex-1 flex-col">
            <SpendDonut data={data.spending_by_category} total={data.kpis.expenses} fill />
          </div>
          <div className="mt-3 flex min-h-0 flex-1 flex-col justify-evenly gap-1.5 overflow-hidden">
            {data.spending_by_category.slice(0, 4).map((item) => {
              const budget = lines.find((line) => line.name.toLowerCase() === item.name.toLowerCase());
              const progress = budget ? Math.round(budget.progress) : null;
              return (
                <div key={item.name} className="rounded-xl bg-violet-50/80 px-2.5 py-2 dark:bg-white/5">
                  <div className="flex items-center justify-between gap-2 text-[12px]">
                    <span className="flex min-w-0 items-center gap-2 truncate font-semibold text-slate-800 dark:text-zinc-100">
                      <i className="h-2 w-2 shrink-0 rounded-full" style={{ background: item.color || "#7c3aed" }} />
                      {item.name}
                    </span>
                    <span className="shrink-0 tabular-nums text-slate-500 dark:text-zinc-400">
                      {progress === null ? "no budget line" : `${progress}% of limit`}
                    </span>
                  </div>
                  {budget ? (
                    <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-white dark:bg-black/30">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${Math.min(100, Math.max(4, progress ?? 0))}%`, background: item.color || "#7c3aed" }}
                      />
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
          <div className="mt-3 grid shrink-0 grid-cols-3 gap-2">
            <div className="rounded-2xl bg-violet-50/80 p-2.5 dark:bg-white/5">
              <p className="text-[10px] font-bold uppercase tracking-wide text-violet-700 dark:text-violet-300">Lines</p>
              <p className="mt-1 text-[12px] font-extrabold tabular-nums">{lines.length}</p>
            </div>
            <div className="rounded-2xl bg-amber-50/80 p-2.5 dark:bg-amber-500/10">
              <p className="text-[10px] font-bold uppercase tracking-wide text-amber-700 dark:text-amber-300">Avg used</p>
              <p className="mt-1 text-[12px] font-extrabold tabular-nums">{avg}%</p>
            </div>
            <div className="rounded-2xl bg-emerald-50/80 p-2.5 dark:bg-emerald-500/10">
              <p className="text-[10px] font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">Headroom</p>
              <p className="mt-1 truncate text-[12px] font-extrabold tabular-nums">{formatINR(headroom)}</p>
            </div>
          </div>
        </section>
        <section className="ft-card flex h-full flex-col p-4">
          <h2 className="font-bold text-slate-900 dark:text-zinc-50">Bills that hit the plan</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">Upcoming recurring amounts from the twin calendar.</p>
          <ul className="mt-3 space-y-2">
            {data.upcoming_bills.slice(0, 5).map((bill) => (
              <li key={bill.id} className="flex items-center justify-between gap-2 rounded-2xl bg-violet-50 px-3 py-2.5 text-sm dark:bg-white/5">
                <div className="min-w-0">
                  <p className="truncate font-semibold text-slate-800 dark:text-zinc-100">{bill.name}</p>
                  <p className="text-[10px] uppercase tracking-wide text-slate-400 dark:text-zinc-500">
                    {bill.frequency}
                    {bill.next_date ? ` · ${bill.next_date}` : ""}
                  </p>
                </div>
                <span className="shrink-0 font-extrabold tabular-nums">{formatINR(bill.expected_amount)}</span>
              </li>
            ))}
            {data.upcoming_bills.length === 0 ? <li className="text-sm text-slate-500 dark:text-zinc-400">No upcoming bills on the twin.</li> : null}
          </ul>
          {data.anomalies.length ? (
            <div className="mt-4 rounded-2xl bg-amber-50 px-3 py-2.5 text-[12px] text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">
              <p className="font-bold">{data.anomalies.length} anomal{data.anomalies.length === 1 ? "y" : "ies"}</p>
              <p className="mt-1">{data.anomalies[0]?.title}. {data.anomalies[0]?.explanation}</p>
            </div>
          ) : null}
        </section>
      </div>
      <AskStrip prompt='Ask "Suggest a food budget based on this period."' />
    </div>
  );
}

function AssetsLiabilitiesPanel({ data }: { data: OverviewResponse }) {
  const assetsTotal = Number(data.kpis.total_assets || 0);
  const liabilitiesTotal = Number(data.kpis.total_liabilities || 0);
  const emiTotal = data.liabilities.reduce((sum, item) => sum + Number(item.emi_amount || 0), 0);
  const liquidAccounts = data.accounts.filter((item) => item.is_liquid);
  const rankedAssets = [...data.assets].sort((a, b) => Number(b.current_value) - Number(a.current_value));
  return (
    <div className="space-y-4">
      <KpiStrip
        items={[
          { label: "Total assets", value: formatINR(data.kpis.total_assets), hint: `${data.assets.length} positions`, series: data.assets.map((item) => Number(item.current_value)), color: "#059669", wash: "bg-emerald-50 border border-emerald-200 dark:bg-emerald-500/10 dark:border-emerald-500/20" },
          { label: "Total liabilities", value: formatINR(data.kpis.total_liabilities), hint: `${data.liabilities.length} obligations`, series: data.liabilities.map((item) => Number(item.outstanding_amount)), color: "#e11d48", wash: "bg-rose-50 border border-rose-200 dark:bg-rose-500/10 dark:border-rose-500/20" },
          { label: "Net worth", value: formatINR(data.kpis.net_worth), hint: "assets − liabilities", series: data.cashflow_trend.map((p) => Number(p.income) - Number(p.expenses)), color: "#7c3aed", wash: "bg-violet-50 border border-violet-200 dark:bg-violet-500/10 dark:border-violet-500/20" },
          { label: "Liquid savings", value: formatINR(data.kpis.liquid_savings), hint: data.kpis.runway_months ? `${data.kpis.runway_months} mo runway` : "runway n/a", series: liquidAccounts.map((item) => Number(item.current_balance)), color: "#0ea5e9", wash: "bg-sky-50 border border-sky-200 dark:bg-sky-500/10 dark:border-sky-500/20" },
        ]}
      />
      <div className="grid items-stretch gap-3 xl:grid-cols-[1fr_1fr_300px]">
        <section className="ft-card flex h-full flex-col p-4">
          <h2 className="text-lg font-extrabold text-emerald-700 dark:text-emerald-300">Assets</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">Current values with type, share of assets, and provenance.</p>
          <ul className="mt-4 space-y-2">
            {rankedAssets.map((item) => {
              const value = Number(item.current_value);
              const share = assetsTotal ? (value / assetsTotal) * 100 : 0;
              return (
                <li key={item.id} className="rounded-2xl bg-violet-50/90 px-4 py-3 dark:bg-white/5">
                  <div className="flex justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-semibold text-slate-800 dark:text-zinc-100">{item.name}</p>
                      <p className="text-[10px] uppercase tracking-wide text-slate-400 dark:text-zinc-500">
                        {item.asset_type} · {item.provenance}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-[15px] font-extrabold tabular-nums text-emerald-600 dark:text-emerald-300">{formatINR(item.current_value)}</p>
                      <p className="text-[10px] font-semibold text-emerald-600/80 dark:text-emerald-300/80">{share.toFixed(1)}% of assets</p>
                    </div>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-violet-100 dark:bg-white/10">
                    <div className="h-full rounded-full bg-emerald-500" style={{ width: `${Math.max(4, Math.min(100, share))}%` }} />
                  </div>
                </li>
              );
            })}
            {rankedAssets.length === 0 ? <li className="text-sm text-slate-500 dark:text-zinc-400">No asset positions on this twin.</li> : null}
          </ul>
        </section>
        <section className="ft-card flex h-full flex-col p-4">
          <h2 className="text-lg font-extrabold text-rose-700 dark:text-rose-300">Liabilities</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">Outstanding balances, EMI where available, and share of liabilities.</p>
          <ul className="mt-4 space-y-2">
            {data.liabilities.map((item) => {
              const value = Number(item.outstanding_amount);
              const share = liabilitiesTotal ? (value / liabilitiesTotal) * 100 : 0;
              return (
                <li key={item.id} className="rounded-2xl bg-violet-50/90 px-4 py-3 dark:bg-white/5">
                  <div className="flex justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-semibold text-slate-800 dark:text-zinc-100">{item.name}</p>
                      <p className="text-[10px] uppercase tracking-wide text-slate-400 dark:text-zinc-500">
                        {item.liability_type}
                        {item.emi_amount ? ` · EMI ${formatINR(item.emi_amount)}` : ""} · {item.provenance}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-[15px] font-extrabold tabular-nums text-rose-600 dark:text-rose-300">{formatINR(item.outstanding_amount)}</p>
                      <p className="text-[10px] font-semibold text-rose-600/80 dark:text-rose-300/80">{share.toFixed(1)}% of liabilities</p>
                    </div>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-violet-100 dark:bg-white/10">
                    <div className="h-full rounded-full bg-rose-500" style={{ width: `${Math.max(4, Math.min(100, share))}%` }} />
                  </div>
                </li>
              );
            })}
            {data.liabilities.length === 0 ? <li className="text-sm text-slate-500 dark:text-zinc-400">No liabilities on this twin.</li> : null}
          </ul>
          {emiTotal > 0 ? (
            <p className="mt-4 rounded-2xl bg-violet-50/90 px-3 py-2 text-[12px] font-semibold text-rose-600 dark:bg-white/5 dark:text-rose-300">
              Scheduled EMI total {formatINR(emiTotal)} / month across liability rows with EMI set.
            </p>
          ) : null}
        </section>
        <SectionAside
          title="Leverage checks"
          body="EMIs and credit lines affect Simulations even when they are not this period’s cash outflow."
          points={[
            `${liquidAccounts.length} liquid accounts feed runway.`,
            "New EMI scenarios live under Simulations.",
            "Goals should not raid emergency liquid savings.",
            "Import keeps asset marks separate from spend.",
          ]}
        />
      </div>
      <div className="grid items-stretch gap-3 xl:grid-cols-[1.1fr_1fr_0.9fr]">
        <section className="ft-card flex h-full flex-col p-4">
          <h2 className="text-lg font-extrabold text-violet-700 dark:text-violet-300">Balance sheet reading</h2>
          <p className="mt-2 text-[13px] leading-relaxed text-slate-600 dark:text-zinc-300">
            Net worth equals assets minus liabilities on this twin. Liquid savings are the cash-ready subset used for runway — not a second invented pile.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-6">
            <HealthRing score={data.health.score} label={data.health.label} />
            <ul className="min-w-[180px] space-y-2 text-sm">
              {data.health.flags.slice(0, 4).map((flag) => (
                <li key={flag.label} className="flex items-center gap-2 text-slate-600 dark:text-zinc-300">
                  <span className={`h-2 w-2 rounded-full ${flag.ok ? "bg-emerald-500" : "bg-amber-400"}`} />
                  {flag.label}
                </li>
              ))}
            </ul>
          </div>
        </section>
        <section className="ft-card flex h-full flex-col p-4">
          <h2 className="font-bold text-slate-900 dark:text-zinc-50">Liquid accounts</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">Balances that roll into liquid savings / runway.</p>
          <ul className="mt-3 space-y-2">
            {liquidAccounts.map((account) => (
              <li key={account.id} className="flex items-center justify-between gap-3 rounded-2xl bg-sky-50 px-3 py-2.5 dark:bg-sky-500/10">
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-semibold text-slate-800 dark:text-zinc-100">{account.name}</p>
                  <p className="text-[10px] uppercase tracking-wide text-slate-400 dark:text-zinc-500">
                    {account.institution ?? account.account_type} · {account.provenance}
                  </p>
                </div>
                <span className={`shrink-0 text-[14px] font-extrabold tabular-nums ${moneyToneClass(account.current_balance)}`}>{formatINR(account.current_balance)}</span>
              </li>
            ))}
          </ul>
        </section>
        <section className="ft-card flex h-full flex-col p-4">
          <h2 className="font-bold text-slate-900 dark:text-zinc-50">Composition</h2>
          <dl className="mt-3 space-y-2 text-sm">
            <div className="rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
              <dt className="text-xs text-slate-500 dark:text-zinc-400">Assets</dt>
              <dd className="mt-1 font-extrabold tabular-nums text-emerald-700 dark:text-emerald-300">{formatINR(data.kpis.total_assets)}</dd>
            </div>
            <div className="rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
              <dt className="text-xs text-slate-500 dark:text-zinc-400">Liabilities</dt>
              <dd className="mt-1 font-extrabold tabular-nums text-rose-700 dark:text-rose-300">{formatINR(data.kpis.total_liabilities)}</dd>
            </div>
            <div className="rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
              <dt className="text-xs text-slate-500 dark:text-zinc-400">Net worth</dt>
              <dd className="mt-1 font-extrabold tabular-nums text-violet-700 dark:text-violet-300">{formatINR(data.kpis.net_worth)}</dd>
            </div>
            <div className="rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
              <dt className="text-xs text-slate-500 dark:text-zinc-400">Period net cash flow</dt>
              <dd className="mt-1 font-extrabold tabular-nums">{formatINR(data.kpis.net_cash_flow)}</dd>
            </div>
          </dl>
        </section>
      </div>
      <div className="grid items-stretch gap-3 xl:grid-cols-[1.15fr_0.95fr_0.9fr]">
        <section className="ft-card flex h-full flex-col p-4">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-zinc-50">Cash flow vs balance sheet</h2>
            <span className="rounded-full bg-violet-50 px-3 py-1 text-[11px] font-semibold text-violet-700 dark:bg-white/5 dark:text-violet-300">{data.period.label}</span>
          </div>
          <p className="mb-3 text-xs text-slate-500 dark:text-zinc-400">Period income and expenses — separate from asset marks, but they decide how fast liquid savings rebuild.</p>
          <CashflowBars data={data.cashflow_trend} />
        </section>
        <section className="ft-card flex h-full flex-col p-4">
          <h2 className="font-bold text-slate-900 dark:text-zinc-50">Goals drawing on liquidity</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">Targets on the twin that compete with emergency liquid savings.</p>
          <ul className="mt-3 space-y-2">
            {data.goals.map((goal) => (
              <li key={goal.id} className="rounded-2xl bg-violet-50 px-3 py-2.5 dark:bg-white/5">
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="font-semibold text-slate-800 dark:text-zinc-100">{goal.name}</span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-300">{Math.round(goal.progress)}%</span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white dark:bg-black/30">
                  <div className="h-full rounded-full bg-emerald-500" style={{ width: `${Math.min(100, goal.progress)}%` }} />
                </div>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-zinc-400">
                  {formatINR(goal.current_amount)} / {formatINR(goal.target_amount)}
                </p>
              </li>
            ))}
            {data.goals.length === 0 ? <li className="text-sm text-slate-500 dark:text-zinc-400">No goals linked yet.</li> : null}
          </ul>
        </section>
        <section className="ft-card flex h-full flex-col p-4">
          <h2 className="font-bold text-slate-900 dark:text-zinc-50">Obligations calendar</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">Recurring bills plus liability EMI context.</p>
          <ul className="mt-3 space-y-2 text-sm">
            {data.upcoming_bills.slice(0, 4).map((bill) => (
              <li key={bill.id} className="flex justify-between gap-2 rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
                <span className="truncate font-semibold">{bill.name}</span>
                <span className="shrink-0 font-bold tabular-nums">{formatINR(bill.expected_amount)}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-3 space-y-2 text-sm">
            <div className="flex justify-between rounded-2xl bg-rose-50 px-3 py-2 dark:bg-rose-500/10">
              <dt className="text-slate-500 dark:text-zinc-400">EMI total</dt>
              <dd className="font-bold tabular-nums text-rose-700 dark:text-rose-300">{formatINR(emiTotal)}</dd>
            </div>
            <div className="flex justify-between rounded-2xl bg-sky-50 px-3 py-2 dark:bg-sky-500/10">
              <dt className="text-slate-500 dark:text-zinc-400">Liquid savings</dt>
              <dd className="font-bold tabular-nums text-sky-700 dark:text-sky-300">{formatINR(data.kpis.liquid_savings)}</dd>
            </div>
            <div className="flex justify-between rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
              <dt className="text-slate-500 dark:text-zinc-400">Runway</dt>
              <dd className="font-bold">{data.kpis.runway_months ? `${data.kpis.runway_months} mo` : "n/a"}</dd>
            </div>
          </dl>
        </section>
      </div>
      <AskStrip prompt='Ask "How much runway do my liquid assets cover?"' />
    </div>
  );
}

function GoalsPanel({ data }: { data: OverviewResponse }) {
  const avg = data.goals.length ? Math.round(data.goals.reduce((sum, goal) => sum + goal.progress, 0) / data.goals.length) : 0;
  const ranked = [...data.goals].sort((a, b) => a.progress - b.progress);
  const farthest = ranked[0];
  const closest = ranked[ranked.length - 1];
  const remainingTotal = data.goals.reduce((sum, goal) => sum + Math.max(0, Number(goal.target_amount) - Number(goal.current_amount)), 0);
  const fundedTotal = data.goals.reduce((sum, goal) => sum + Number(goal.current_amount || 0), 0);
  const targetTotal = data.goals.reduce((sum, goal) => sum + Number(goal.target_amount || 0), 0);
  return (
    <div className="space-y-4">
      <KpiStrip
        items={[
          { label: "Active goals", value: String(data.goals.length), hint: "on this twin", series: data.goals.map((goal) => goal.progress), color: "#7c3aed", wash: "bg-violet-50 border border-violet-200 dark:bg-violet-500/10 dark:border-violet-500/20" },
          { label: "Avg progress", value: `${avg}%`, hint: closest ? `lead: ${closest.name}` : "across goals", series: data.goals.map((goal) => goal.progress), color: "#059669", wash: "bg-emerald-50 border border-emerald-200 dark:bg-emerald-500/10 dark:border-emerald-500/20" },
          { label: "Still to fund", value: formatINR(remainingTotal), hint: "sum of gaps", series: data.goals.map((goal) => Math.max(0, Number(goal.target_amount) - Number(goal.current_amount))), color: "#d97706", wash: "bg-amber-50 border border-amber-200 dark:bg-amber-500/10 dark:border-amber-500/20" },
          { label: "Liquid savings", value: formatINR(data.kpis.liquid_savings), hint: data.kpis.savings_rate ? `${data.kpis.savings_rate}% savings rate` : data.period.label, series: data.cashflow_trend.map((p) => Number(p.income) - Number(p.expenses)), color: "#0ea5e9", wash: "bg-sky-50 border border-sky-200 dark:bg-sky-500/10 dark:border-sky-500/20" },
        ]}
      />
      <div className="grid items-stretch gap-3 xl:grid-cols-[minmax(0,1.15fr)_0.95fr_300px]">
        <section className="ft-card flex h-full flex-col p-4">
          <h2 className="text-lg font-extrabold text-slate-900 dark:text-zinc-50">Goals tracker</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">Progress against target balances stored on your twin — never projected wishful fills.</p>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {data.goals.map((goal) => {
              const remaining = Math.max(0, Number(goal.target_amount) - Number(goal.current_amount));
              return (
                <div key={goal.id} className="rounded-2xl bg-violet-50 p-4 dark:bg-white/5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="inline-flex items-center gap-2 text-[13px] font-semibold text-slate-800 dark:text-zinc-100">
                      <Target className="h-4 w-4 text-violet-500" />
                      {goal.name}
                    </p>
                    <span className="text-[12px] font-bold text-emerald-600 dark:text-emerald-300">{Math.round(goal.progress)}%</span>
                  </div>
                  <p className="mt-2 text-[15px] font-extrabold tabular-nums text-slate-900 dark:text-zinc-50">
                    {formatINR(goal.current_amount)} <span className="text-xs font-semibold text-slate-400 dark:text-zinc-500">/ {formatINR(goal.target_amount)}</span>
                  </p>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-white dark:bg-black/30">
                    <div className="h-full rounded-full bg-emerald-500" style={{ width: `${Math.min(100, goal.progress)}%` }} />
                  </div>
                  <p className="mt-2 text-[11px] font-semibold text-slate-500 dark:text-zinc-400">
                    {remaining > 0 ? `${formatINR(remaining)} left to target` : "Target reached on the twin"}
                  </p>
                </div>
              );
            })}
            {data.goals.length === 0 ? <p className="text-sm text-slate-500 dark:text-zinc-400">No goals configured on this twin yet.</p> : null}
          </div>
        </section>
        <section className="ft-card flex h-full flex-col overflow-hidden">
          <div className="border-b border-violet-50 px-5 py-4 dark:border-white/5">
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-zinc-50">Priority by progress</h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400">Lowest % first — useful when choosing what to top up.</p>
          </div>
          <ul className="divide-y divide-violet-50 dark:divide-white/5">
            {ranked.map((goal, index) => (
              <li key={goal.id} className="flex items-center justify-between gap-3 px-5 py-3">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-violet-600 text-[11px] font-bold text-white">{index + 1}</span>
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-semibold text-slate-800 dark:text-zinc-100">{goal.name}</p>
                    <p className="text-[10px] uppercase tracking-wide text-slate-400 dark:text-zinc-500">
                      {formatINR(goal.current_amount)} of {formatINR(goal.target_amount)}
                    </p>
                  </div>
                </div>
                <span className="text-[13px] font-extrabold tabular-nums text-emerald-600 dark:text-emerald-300">{Math.round(goal.progress)}%</span>
              </li>
            ))}
          </ul>
        </section>
        <SectionAside
          title="Goal playbook"
          body="Fund emergency and runway goals before discretionary targets. Household shared goals stay under HouseholdIQ."
          points={[
            farthest ? `Farthest behind: ${farthest.name} at ${Math.round(farthest.progress)}%.` : "Add a goal to start tracking.",
            "Progress uses current_amount / target_amount from the twin.",
            "Stress timelines in Simulations before locking transfers.",
            "Ask FinTwin which goal is farthest behind.",
          ]}
        />
      </div>
      <div className="grid items-stretch gap-3 lg:grid-cols-3">
        <section className="ft-card flex h-full flex-col p-4">
          <h3 className="font-bold text-slate-900 dark:text-zinc-50">Funding capacity</h3>
          <dl className="mt-3 space-y-2 text-sm">
            <div className="flex justify-between rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
              <dt className="text-slate-500 dark:text-zinc-400">Funded so far</dt>
              <dd className="font-bold tabular-nums">{formatINR(fundedTotal)}</dd>
            </div>
            <div className="flex justify-between rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
              <dt className="text-slate-500 dark:text-zinc-400">All targets</dt>
              <dd className="font-bold tabular-nums">{formatINR(targetTotal)}</dd>
            </div>
            <div className="flex justify-between rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
              <dt className="text-slate-500 dark:text-zinc-400">Liquid savings</dt>
              <dd className="font-bold tabular-nums">{formatINR(data.kpis.liquid_savings)}</dd>
            </div>
            <div className="flex justify-between rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
              <dt className="text-slate-500 dark:text-zinc-400">Period surplus</dt>
              <dd className="font-bold tabular-nums">{formatINR(data.kpis.net_cash_flow)}</dd>
            </div>
          </dl>
          <p className="mt-3 text-[11px] leading-relaxed text-slate-500 dark:text-zinc-400">Liquid savings fund runway first — do not treat the full pile as available for discretionary goals.</p>
        </section>
        <section className="ft-card flex h-full flex-col p-4">
          <h3 className="font-bold text-slate-900 dark:text-zinc-50">Cash-flow backdrop</h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">Income vs expenses for {data.period.label} — context for monthly transfers.</p>
          <div className="mt-3">
            <CashflowBars data={data.cashflow_trend} />
          </div>
        </section>
        <section className="ft-card flex h-full flex-col p-4">
          <h3 className="font-bold text-slate-900 dark:text-zinc-50">Related twin signals</h3>
          <ul className="mt-3 space-y-2 text-[12px] leading-snug text-slate-600 dark:text-zinc-300">
            <li className="rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
              Savings rate {data.kpis.savings_rate ? `${data.kpis.savings_rate}%` : "n/a"} this period.
            </li>
            <li className="rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
              Runway {data.kpis.runway_months ? `${data.kpis.runway_months} months` : "n/a"} from liquid savings.
            </li>
            {data.upcoming_bills.slice(0, 2).map((bill) => (
              <li key={bill.id} className="rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
                Upcoming {bill.name}: {formatINR(bill.expected_amount)}
                {bill.next_date ? ` · ${bill.next_date}` : ""}
              </li>
            ))}
            {data.insights.slice(0, 1).map((insight) => (
              <li key={insight.title} className="rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
                <span className="font-semibold text-slate-800 dark:text-zinc-100">{insight.title}.</span> {insight.body}
              </li>
            ))}
          </ul>
        </section>
      </div>
      <div className="grid items-stretch gap-3 xl:grid-cols-3">
        <section className="ft-card flex h-full flex-col p-4">
          <h2 className="text-lg font-extrabold text-slate-900 dark:text-zinc-50">Spend mix while saving</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">Where period expenses went — competition for goal transfers.</p>
          <div className="mt-3">
            <SpendDonut data={data.spending_by_category} total={data.kpis.expenses} />
          </div>
        </section>
        <section className="ft-card flex h-full flex-col p-4">
          <h2 className="font-bold text-slate-900 dark:text-zinc-50">Budget headroom nearby</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">Active budget lines — freeing a line can unlock goal funding.</p>
          <ul className="mt-3 space-y-2">
            {(data.budgets[0]?.categories ?? []).map((item) => (
              <li key={item.name} className="rounded-2xl bg-violet-50 px-3 py-2.5 dark:bg-white/5">
                <div className="flex justify-between text-sm">
                  <span className="font-semibold">{item.name}</span>
                  <span className="font-bold">{Math.round(item.progress)}%</span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white dark:bg-black/30">
                  <div className="h-full rounded-full" style={{ width: `${Math.min(100, item.progress)}%`, background: item.color || "#7c3aed" }} />
                </div>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-zinc-400">
                  {formatINR(item.spent)} / {formatINR(item.limit)}
                </p>
              </li>
            ))}
            {(data.budgets[0]?.categories ?? []).length === 0 ? (
              <li className="text-sm text-slate-500 dark:text-zinc-400">No budget lines to compare against.</li>
            ) : null}
          </ul>
        </section>
        <section className="ft-card flex h-full flex-col p-4">
          <h2 className="font-bold text-slate-900 dark:text-zinc-50">Health & anomalies</h2>
          <div className="mt-3 flex flex-wrap items-center gap-4">
            <HealthRing score={data.health.score} label={data.health.label} />
            <ul className="min-w-[140px] space-y-1.5 text-[12px] text-slate-600 dark:text-zinc-300">
              {data.health.flags.slice(0, 3).map((flag) => (
                <li key={flag.label} className="flex items-center gap-2">
                  <span className={`h-2 w-2 rounded-full ${flag.ok ? "bg-emerald-500" : "bg-amber-400"}`} />
                  {flag.label}
                </li>
              ))}
            </ul>
          </div>
          <ul className="mt-4 space-y-2 text-[12px]">
            {data.anomalies.slice(0, 2).map((item) => (
              <li key={item.id} className="rounded-2xl bg-amber-50 px-3 py-2 dark:bg-amber-500/10">
                <p className="font-semibold text-amber-900 dark:text-amber-200">{item.title}</p>
                <p className="mt-0.5 text-amber-800/80 dark:text-amber-200/80">{item.explanation}</p>
              </li>
            ))}
            {data.anomalies.length === 0 ? (
              <li className="rounded-2xl bg-emerald-50 px-3 py-2 text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-200">No open anomalies competing with goal funding.</li>
            ) : null}
          </ul>
        </section>
      </div>
      <AskStrip prompt='Ask "Which goal should I prioritize this month?"' />
    </div>
  );
}

function ImportPanel({
  data,
  openFilePicker,
  onFilePickerOpened,
  onSaved,
}: {
  data: OverviewResponse;
  openFilePicker: boolean;
  onFilePickerOpened: () => void;
  onSaved: () => void;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<ImportPreviewResponse | null>(null);
  const [accountId, setAccountId] = useState(data.accounts[0]?.id ?? "");
  const [busy, setBusy] = useState<"preview" | "commit" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);

  useEffect(() => {
    if (data.accounts[0]?.id && !accountId) setAccountId(data.accounts[0].id);
  }, [data.accounts, accountId]);

  useEffect(() => {
    if (!openFilePicker) return;
    fileInputRef.current?.click();
    onFilePickerOpened();
  }, [openFilePicker, onFilePickerOpened]);

  async function handleFile(file: File | null) {
    if (!file) return;
    setError(null);
    setResult(null);
    setPreview(null);
    if (!file.name.toLowerCase().endsWith(".csv")) {
      setError("Only CSV files are supported right now.");
      return;
    }
    setBusy("preview");
    try {
      const parsed = await api.previewImport(file);
      setPreview(parsed);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setBusy(null);
    }
  }

  async function handleCommit() {
    if (!preview?.records.length) return;
    setBusy("commit");
    setError(null);
    setResult(null);
    try {
      const committed = await api.commitImport({
        account_id: accountId || undefined,
        records: preview.records,
        filename: preview.filename,
        kind: preview.kind,
      });
      setResult(`Saved ${committed.inserted} rows (${committed.skipped} skipped).`);
      setPreview(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Commit failed.");
    } finally {
      setBusy(null);
    }
  }

  const expenseSeries = data.cashflow_trend.map((p) => Number(p.expenses));
  const sampleRows = preview?.records.slice(0, 8) ?? [];

  return (
    <div className="space-y-4">
      <KpiStrip
        items={[
          {
            label: "Linked accounts",
            value: String(data.accounts.length),
            hint: "pick one for commit",
            series: data.accounts.map((a) => Math.abs(Number(a.current_balance))),
            color: "#7c3aed",
            wash: "bg-violet-50 border border-violet-200 dark:bg-violet-500/10 dark:border-violet-500/20",
          },
          {
            label: "Preview rows",
            value: String(preview?.row_count ?? 0),
            hint: preview?.filename ?? "no file yet",
            series: expenseSeries,
            color: "#0ea5e9",
            wash: "bg-sky-50 border border-sky-200 dark:bg-sky-500/10 dark:border-sky-500/20",
          },
          {
            label: "Uncertain",
            value: String(preview?.uncertain?.length ?? 0),
            hint: "still included until you edit",
            series: expenseSeries,
            color: "#d97706",
            wash: "bg-amber-50 border border-amber-200 dark:bg-amber-500/10 dark:border-amber-500/20",
          },
          {
            label: "Import status",
            value: preview ? "Ready" : "Upload",
            hint: result ?? "CSV only",
            series: expenseSeries,
            color: "#059669",
            wash: "bg-emerald-50 border border-emerald-200 dark:bg-emerald-500/10 dark:border-emerald-500/20",
          },
        ]}
      />

      <section id="import-upload" className="ft-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-extrabold text-slate-900 dark:text-zinc-50">Upload bank CSV</h2>
            <p className="mt-1 max-w-2xl text-[13px] text-slate-600 dark:text-zinc-300">
              Upload a bank statement CSV, or the twin pack for goals/assets/liabilities/budgets:{" "}
              <code className="text-violet-700 dark:text-violet-300">docs/sample-data/fintwin-goals-assets-budgets.csv</code>
              . Ledger sample:{" "}
              <code className="text-violet-700 dark:text-violet-300">fintwin-full-demo-statement.csv</code>
              . Bank passwords and OTPs are never collected.
            </p>
          </div>
          <button
            type="button"
            className="inline-flex items-center gap-2 rounded-full bg-violet-600 px-4 py-2 text-sm font-semibold text-white shadow-sm disabled:opacity-60"
            disabled={busy === "preview"}
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload className="h-4 w-4" />
            {busy === "preview" ? "Reading…" : "Choose CSV file"}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0] ?? null;
              void handleFile(file);
            }}
          />
        </div>

        <div
          className="mt-4 rounded-2xl border border-dashed border-violet-200 bg-violet-50/60 px-4 py-8 text-center dark:border-violet-500/30 dark:bg-violet-500/5"
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            const file = event.dataTransfer.files?.[0] ?? null;
            void handleFile(file);
          }}
        >
          <Upload className="mx-auto h-8 w-8 text-violet-500" />
          <p className="mt-2 text-sm font-semibold text-slate-800 dark:text-zinc-100">Drop a CSV here or click Choose CSV file</p>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">Clicking Import Statement opens this picker automatically.</p>
        </div>

        {error ? <p className="mt-3 text-sm font-semibold text-rose-600 dark:text-rose-300">{error}</p> : null}
        {result ? <p className="mt-3 text-sm font-semibold text-emerald-600 dark:text-emerald-300">{result}</p> : null}

        {preview ? (
          <div className="mt-5 space-y-4">
            <div className="flex flex-wrap items-end gap-3">
              {preview.kind !== "twin_pack" ? (
                <label className="min-w-[220px] flex-1 text-xs font-semibold text-slate-600 dark:text-zinc-300">
                  Save into account
                  <select
                    className="mt-1 w-full rounded-xl border border-violet-100 bg-white px-3 py-2 text-sm text-slate-800 dark:border-white/10 dark:bg-[#111113] dark:text-zinc-100"
                    value={accountId}
                    onChange={(event) => setAccountId(event.target.value)}
                  >
                    {data.accounts.length === 0 ? <option value="">Auto-create Cash wallet</option> : null}
                    {data.accounts.map((account) => (
                      <option key={account.id} value={account.id}>
                        {account.name} · {formatINR(account.current_balance)}
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <p className="flex-1 text-sm text-slate-600 dark:text-zinc-300">
                  Twin pack detected — will fill <span className="font-semibold">Goals</span>,{" "}
                  <span className="font-semibold">Assets & Liabilities</span>, and <span className="font-semibold">Budgets</span>.
                </p>
              )}
              <button
                type="button"
                className="inline-flex items-center gap-2 rounded-full bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm disabled:opacity-60"
                disabled={busy === "commit"}
                onClick={() => void handleCommit()}
              >
                {busy === "commit" ? "Saving…" : `Commit ${preview.row_count} rows to twin`}
              </button>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-violet-100 dark:border-white/10">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="bg-violet-50 text-[11px] uppercase tracking-wide text-slate-500 dark:bg-white/5 dark:text-zinc-400">
                  <tr>
                    {preview.kind === "twin_pack" ? (
                      <>
                        <th className="px-4 py-3">Type</th>
                        <th>Name</th>
                        <th className="text-right">Value</th>
                        <th className="pr-4 text-right">Extra / target</th>
                      </>
                    ) : (
                      <>
                        <th className="px-4 py-3">Date</th>
                        <th>Description</th>
                        <th className="text-right">Debit</th>
                        <th className="pr-4 text-right">Credit</th>
                      </>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {sampleRows.map((row, index) => (
                    <tr key={`${row.row_number ?? index}-${row.description}`} className="border-t border-violet-50 dark:border-white/5">
                      {preview.kind === "twin_pack" ? (
                        <>
                          <td className="px-4 py-2.5 font-semibold uppercase tracking-wide text-violet-700 dark:text-violet-300">
                            {row.record_type ?? "—"}
                          </td>
                          <td className="max-w-[320px] truncate text-slate-800 dark:text-zinc-100">{row.name ?? row.description}</td>
                          <td className="text-right tabular-nums text-slate-700 dark:text-zinc-200">
                            {row.value ? formatINR(row.value) : "—"}
                          </td>
                          <td className="pr-4 text-right tabular-nums text-slate-500 dark:text-zinc-400">
                            {row.extra ? formatINR(row.extra) : row.category_or_type || "—"}
                          </td>
                        </>
                      ) : (
                        <>
                          <td className="px-4 py-2.5 tabular-nums text-slate-600 dark:text-zinc-300">{row.date ?? "—"}</td>
                          <td className="max-w-[320px] truncate text-slate-800 dark:text-zinc-100">{row.description}</td>
                          <td className="text-right tabular-nums text-rose-600 dark:text-rose-300">
                            {Number(row.debit) ? formatINR(row.debit) : "—"}
                          </td>
                          <td className="pr-4 text-right tabular-nums text-emerald-600 dark:text-emerald-300">
                            {Number(row.credit) ? formatINR(row.credit) : "—"}
                          </td>
                        </>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              Showing {sampleRows.length} of {preview.row_count} mapped rows from {preview.filename}
              {preview.kind === "twin_pack" ? " (twin pack)" : ""}.
            </p>
          </div>
        ) : null}
      </section>

      <div className="grid items-stretch gap-3 xl:grid-cols-[minmax(0,1fr)_300px]">
        <section className="ft-card overflow-hidden">
          <div className="border-b border-violet-50 px-5 py-4 dark:border-white/5">
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-zinc-50">Accounts ready for statements</h2>
          </div>
          <ul className="divide-y divide-violet-50 dark:divide-white/5">
            {data.accounts.map((account) => (
              <li key={account.id} className="flex items-center justify-between gap-3 px-5 py-3">
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-semibold text-slate-800 dark:text-zinc-100">{account.name}</p>
                  <p className="text-[10px] uppercase tracking-wide text-slate-400 dark:text-zinc-500">
                    {account.institution ?? "Institution n/a"} · {account.account_type}
                  </p>
                </div>
                <span className={`shrink-0 text-[13px] font-extrabold tabular-nums ${moneyToneClass(account.current_balance)}`}>
                  {formatINR(account.current_balance)}
                </span>
              </li>
            ))}
            {data.accounts.length === 0 ? (
              <li className="px-5 py-6 text-sm text-slate-500 dark:text-zinc-400">No accounts yet — commit will create a Cash wallet.</li>
            ) : null}
          </ul>
        </section>
        <SectionAside
          title="Import safety"
          body="CSV only. Passwords and OTPs are never requested. Duplicate date+description+amount rows are skipped on commit."
          points={[
            "Use fintwin-full-demo-statement.csv for all-page card coverage.",
            "Import maps merchants/categories and can add bills + healthcare anomaly.",
            `${data.recent_transactions.length} recent twin rows already exist.`,
          ]}
        />
      </div>
    </div>
  );
}

function pct(value: number | null) {
  if (value === null || value === undefined) return undefined;
  return `${value >= 0 ? "↑" : "↓"} ${Math.abs(value).toFixed(1)}% vs prior period`;
}

function prettyDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}
