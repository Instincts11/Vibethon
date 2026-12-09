"use client";

import {
  ChevronRight,
  Bell,
  type LucideIcon,
  Filter,
  Landmark,
  Lightbulb,
  MoreHorizontal,
  PiggyBank,
  Plus,
  Search,
  Sparkles,
  Store,
  Tags,
  Target,
  Upload,
} from "lucide-react";
import { CashflowBars } from "@/components/charts/cashflow-bars";
import { HealthRing } from "@/components/charts/health-ring";
import { Sparkline } from "@/components/charts/sparkline";
import { SpendDonut } from "@/components/charts/spend-donut";
import { AnomalyAlerts } from "@/components/intelligence/anomaly-alerts";
import { Pager } from "@/components/ui/pager";
import { type OverviewResponse, type Txn } from "@/lib/api";
import { inkStyle } from "@/lib/ink";
import { formatINR, moneyToneClass } from "@/lib/money";
import { FINANCE_TABS } from "@/lib/nav";
import { usePagination } from "@/hooks/use-pagination";
import { Select } from "@/components/ui/select";
import { LEDGER_TABS, pct, prettyDate } from "./shared";

export function TransactionsView({
  data,
  rows,
  ledger,
  query,
  checked,
  incomeSeries,
  expenseSeries,
  netSeries,
  rateSeries,
  onLedger,
  onQuery,
  onToggle,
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
  onLedger: (value: (typeof LEDGER_TABS)[number]) => void;
  onQuery: (value: string) => void;
  onToggle: (id: string) => void;
  onViewInsights: () => void;
  onJump: (tab: (typeof FINANCE_TABS)[number]) => void;
}) {
  const ledgerPage = usePagination(rows, 10, `${query}|${data.period.start}|${data.period.end}`);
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
            {item.hint ? <p className="ft-ink mt-2 text-xs font-semibold" style={inkStyle(item.color)}>{item.hint}</p> : null}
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
              <li key={flag.label} className="ft-health-flag flex items-center gap-2 rounded-xl bg-violet-50/80 px-2.5 py-2 text-slate-600 dark:bg-white/5 dark:text-zinc-300">
                <span className={`h-2 w-2 rounded-full ${flag.ok ? "bg-emerald-500" : "bg-amber-400"}`} />
                {flag.label}
              </li>
            ))}
          </ul>
          {data.anomalies[0] ? (
            <div className="mt-2 rounded-xl bg-amber-50/80 p-2.5 text-[12px] dark:bg-amber-500/10">
              <p className="font-semibold text-amber-900 dark:text-amber-200">{data.anomalies[0].title}</p>
              <p className="mt-0.5 text-amber-800 dark:text-amber-200/80">{data.anomalies[0].explanation}</p>
            </div>
          ) : null}
        </div>
      </div>

      <div className="grid items-stretch gap-3 xl:grid-cols-[minmax(0,1fr)_280px]">
        <div className="ft-card flex h-full min-h-[520px] flex-col overflow-hidden">
          <div className="ft-ledger-toolbar flex flex-wrap items-center gap-2 border-b border-violet-50 dark:border-white/5 px-4 py-3">
            <div className="ft-ledger-mobile-select hidden w-full">
              <Select
                aria-label="Ledger section"
                variant="soft"
                value={ledger}
                onChange={onLedger}
                options={LEDGER_TABS.map((item) => ({
                  value: item,
                  label: item === "Anomalies" && data.anomalies.length ? `${item} (${data.anomalies.length})` : item,
                  text: item,
                }))}
              />
            </div>
            {LEDGER_TABS.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => onLedger(item)}
                className={`ft-ledger-tab-chip rounded-full px-3 py-1.5 text-sm font-semibold ${ledger === item ? "bg-violet-600 text-white" : "text-slate-500 hover:bg-violet-50 dark:text-zinc-400 dark:hover:bg-white/5"}`}
              >
                {item}
                {item === "Anomalies" && data.anomalies.length ? <span className="ml-1 rounded-full bg-rose-600 px-1.5 text-[10px] text-white">{data.anomalies.length}</span> : null}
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
                {ledgerPage.pageItems.map((txn) => {
                  const amount = Number(txn.amount);
                  return (
                    <li key={txn.id} className="ft-fin-txn-row flex items-center gap-3 px-4 py-3">
                      <span
                        className="ft-fin-txn-avatar inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold not-italic text-white"
                        style={{ background: txn.category_color || "#7c3aed" }}
                        aria-hidden="true"
                      >
                        {(txn.merchant ?? txn.description).slice(0, 1).toUpperCase()}
                      </span>
                      <span className="ft-fin-txn-copy min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-slate-800 dark:text-zinc-100">{txn.merchant ?? txn.description}</span>
                        <span className="block truncate text-xs text-slate-400 dark:text-zinc-500">
                          {prettyDate(txn.date)} · {txn.category}
                        </span>
                      </span>
                      <span className={`ft-fin-txn-amount shrink-0 text-sm font-extrabold tabular-nums ${moneyToneClass(amount)}`}>{formatINR(txn.amount)}</span>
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
                  {ledgerPage.pageItems.map((txn) => {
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
                          <span className="ft-ink rounded-full px-2 py-1 text-xs font-semibold" style={inkStyle(txn.category_color, true)}>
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
          {ledger === "Recent Transactions" && rows.length === 0 ? (
            <p className="px-5 py-6 text-sm text-slate-500 dark:text-zinc-400">
              {query ? `No transactions match “${query}”.` : "No transactions in this period."}
            </p>
          ) : null}
          {ledger === "Recent Transactions" ? (
            <Pager pagination={ledgerPage} label="transactions" pageSizes={[10, 25, 50]} className="ft-ledger-pager border-t border-violet-50 px-4 pb-3 dark:border-white/5" />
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
            <AnomalyAlerts items={data.anomalies} pageSize={5} variant="rows" empty="No anomalies in this period." />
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
              <li key={insight.title} className="ft-insight-row flex items-start gap-3 rounded-2xl bg-violet-50/80 p-2.5 text-sm dark:bg-white/5">
                <span className="ft-insight-icon inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-violet-100 text-violet-600 dark:bg-[#0c0c0e] dark:text-violet-400 dark:ring-1 dark:ring-white/8">
                  {insight.kind === "anomaly" ? <Bell className="h-4 w-4" /> : insight.kind === "suggestion" ? <Lightbulb className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
                </span>
                <span className="ft-insight-copy min-w-0 flex-1">
                  <span className="block font-semibold text-slate-800 dark:text-zinc-100">{insight.title}</span>
                  <span className="mt-0.5 block text-slate-500 dark:text-zinc-400">{insight.body}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <section className="ft-next-steps ft-card p-4 sm:p-5" aria-labelledby="ft-next-steps-title">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div className="min-w-0">
            <h3 id="ft-next-steps-title" className="font-extrabold text-slate-900 dark:text-zinc-50">Keep your twin sharp</h3>
            <p className="mt-0.5 text-sm text-slate-500 dark:text-zinc-400">A few quick steps make every forecast and insight more accurate.</p>
          </div>
          <span className="rounded-full bg-violet-50 px-2.5 py-1 text-[11px] font-semibold text-violet-700 dark:bg-violet-500/15 dark:text-violet-300">
            {data.accounts.length} account{data.accounts.length === 1 ? "" : "s"} linked
          </span>
        </div>
        <div className="ft-next-steps-grid mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {(
            [
              [Upload, "Import statements", "Add a CSV or bank export to refresh your ledger.", "Import"],
              [PiggyBank, "Set a budget", "Cap a category and get alerts before you overspend.", "Budgets"],
              [Target, "Track a goal", "Plan an emergency fund, trip or big purchase.", "Goals"],
              [Landmark, "Review accounts", "Check balances and mark which money is liquid.", "Accounts"],
            ] as const
          ).map(([Icon, title, body, target]) => (
            <button
              key={title}
              type="button"
              onClick={() => onJump(target)}
              className="ft-next-step group flex w-full items-start gap-3 rounded-2xl border border-violet-100 bg-violet-50/50 p-3 text-left transition hover:-translate-y-0.5 hover:border-violet-200 hover:bg-violet-50 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300 dark:border-white/10 dark:bg-white/[0.03] dark:hover:border-violet-500/30 dark:hover:bg-white/[0.06]"
            >
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white text-violet-600 shadow-sm ring-1 ring-violet-100 dark:bg-[#0c0c0e] dark:text-violet-400 dark:ring-white/10">
                <Icon className="h-[18px] w-[18px]" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center justify-between gap-2 text-sm font-bold text-slate-800 dark:text-zinc-100">
                  {title}
                  <ChevronRight className="h-4 w-4 shrink-0 text-violet-400 transition group-hover:translate-x-0.5" aria-hidden />
                </span>
                <span className="mt-0.5 block text-xs leading-snug text-slate-500 dark:text-zinc-400">{body}</span>
              </span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
