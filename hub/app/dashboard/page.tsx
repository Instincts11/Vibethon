"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Shield, Sparkles, TriangleAlert } from "lucide-react";
import { CashflowBars } from "@/components/charts/cashflow-bars";
import { HealthRing } from "@/components/charts/health-ring";
import { SpendDonut } from "@/components/charts/spend-donut";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import { KpiCard } from "@/components/ui/kpi-card";
import { ProvenanceBanner } from "@/components/ui/provenance-banner";
import { api } from "@/lib/api";
import { formatINR, moneyToneClass } from "@/lib/money";
import { useOverview } from "@/hooks/use-overview";
import { useAuth } from "@/lib/auth";

export default function OverviewPage() {
  const [range, setRange] = useState<{ start: string; end: string } | null>(null);
  const { user } = useAuth();
  const firstName = user?.full_name.split(" ")[0] || "Priya";
  useQuery({ queryKey: ["seed"], queryFn: () => api.seed(), staleTime: Infinity });
  const { data, isPending, isFetching, error } = useOverview("auto", range); 
 
  if (isPending && !data) return <p className="p-10 text-slate-500 dark:text-zinc-400">Loading your financial twin…</p>;
  if (error && !data) { 
    return (
      <div className="ft-card p-10">
        <h1 className="text-2xl font-extrabold">Overview</h1>
        <p className="mt-3 text-slate-500 dark:text-zinc-400">The API is unavailable. Start the FastAPI backend, then refresh. No figures are invented on this page.</p>
      </div>
    );
  }

  const savings = data.kpis.savings_rate ? `${data.kpis.savings_rate}%` : "Unavailable";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-violet-600 dark:text-violet-400">Overview</p>
          <h1 className="text-3xl font-extrabold">Good evening, {firstName}!</h1>
          <p className="text-slate-500 dark:text-zinc-400">Here&apos;s your financial snapshot for {data.period.label}.</p>
        </div>
        <DateRangePicker
          label={data.period.label}
          applied={{ start: data.period.start, end: data.period.end }}
          busy={isFetching && Boolean(range)}
          onSubmit={setRange}
        />
      </div>
      <ProvenanceBanner provenance={data.provenance} limitations={data.data_limitations} />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Net Worth" value={data.kpis.net_worth} tone="violet" />
        <KpiCard label="Total Income" value={data.kpis.income} hint={changeHint(data.kpis.income_change_pct)} tone="green" />
        <KpiCard label="Total Expenses" value={data.kpis.expenses} hint={changeHint(data.kpis.expense_change_pct)} tone="rose" />
        <KpiCard label="Savings Rate" value={savings} tone="amber" format="text" />
      </div>
      <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <div className="ft-card p-5">
          <h2 className="font-bold">Cash Flow Trend</h2>
          <CashflowBars data={data.cashflow_trend} />
        </div>
        <div className="ft-card p-5">
          <h2 className="font-bold">Financial Health</h2>
          <HealthRing score={data.health.score} label={data.health.label} />
          <ul className="mt-2 space-y-2 text-sm">
            {data.health.flags.map((flag) => (
              <li key={flag.label} className="flex items-center gap-2">
                <span className={flag.ok ? "text-emerald-600" : "text-rose-500"}>{flag.ok ? "●" : "!"}</span>
                {flag.label}
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="grid gap-4 xl:grid-cols-[1.2fr_1fr]">
        <div className="ft-card p-5">
          <h2 className="mb-4 font-bold">Spending by Category</h2>
          <SpendDonut data={data.spending_by_category} total={data.kpis.expenses} />
        </div>
        <div className="ft-card p-5">
          <h2 className="font-bold">Financial DNA</h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">Timestamped twin as of {data.as_of}.</p>
          <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
            <Stat label="Assets" value={data.kpis.total_assets} />
            <Stat label="Liabilities" value={data.kpis.total_liabilities} />
            <Stat label="Liquid savings" value={data.kpis.liquid_savings} />
            <Stat label="Runway" value={data.kpis.runway_months ? `${data.kpis.runway_months} months` : "n/a"} />
          </dl>
        </div>
      </div>
      <div className="grid gap-4 xl:grid-cols-[1.4fr_.8fr]">
        <div className="ft-card overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4">
            <h2 className="font-bold">Recent Transactions</h2>
          </div>
          <table className="w-full text-left text-sm">
            <thead className="text-xs uppercase text-slate-400 dark:text-zinc-500">
              <tr>
                <th className="px-5 py-2">Date</th>
                <th>Description</th>
                <th>Category</th>
                <th className="text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              {data.recent_transactions.length === 0 ? (
                <tr className="border-t border-violet-50 dark:border-white/5">
                  <td colSpan={4} className="px-5 py-6 text-slate-500 dark:text-zinc-400">
                    No transactions in this date range.
                  </td>
                </tr>
              ) : (
                data.recent_transactions.map((txn) => (
                  <tr key={txn.id} className="border-t border-violet-50 dark:border-white/5">
                    <td className="px-5 py-3 text-slate-500 dark:text-zinc-400">{txn.date}</td>
                    <td className="font-medium">{txn.description}</td>
                    <td>
                      <span className="rounded-full bg-violet-50 dark:bg-white/5 px-2 py-1 text-xs font-semibold text-violet-700 dark:text-violet-300">{txn.category}</span>
                    </td>
                    <td className={`px-5 text-right font-extrabold tabular-nums ${moneyToneClass(txn.amount)}`}>{formatINR(txn.amount)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="space-y-4">
          <div className="ft-card p-5">
            <h2 className="flex items-center gap-2 font-bold">
              <Sparkles className="h-4 w-4 text-violet-600 dark:text-violet-400" /> AI Insights
            </h2>
            <ul className="mt-3 space-y-3 text-sm">
              {data.insights.map((insight) => (
                <li key={insight.title} className="rounded-2xl bg-violet-50 dark:bg-white/5 p-3">
                  <p className="font-semibold">{insight.title}</p>
                  <p className="text-slate-500 dark:text-zinc-400">{insight.body}</p>
                </li>
              ))}
            </ul>
          </div>
          <div className="ft-card p-5">
            <h2 className="flex items-center gap-2 font-bold">
              <TriangleAlert className="h-4 w-4 text-amber-500" /> Anomaly alerts
            </h2>
            {data.anomalies.map((item) => (
              <p key={item.id} className="mt-2 text-sm text-slate-600 dark:text-zinc-300">
                {item.title}
              </p>
            ))}
          </div>
          <div className="ft-card p-5">
            <h2 className="flex items-center gap-2 font-bold">
              <Shield className="h-4 w-4 text-emerald-600" /> Goals
            </h2>
            {data.goals.map((goal) => (
              <div key={goal.id} className="mt-3">
                <div className="flex justify-between text-sm">
                  <span>{goal.name}</span>
                  <span>{goal.progress}%</span>
                </div>
                <div className="mt-1 h-2 rounded-full bg-violet-100 dark:bg-violet-500/15">
                  <div className="h-2 rounded-full bg-violet-600" style={{ width: `${Math.min(goal.progress, 100)}%` }} />
                </div>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-zinc-400">
                  {formatINR(goal.current_amount)} of {formatINR(goal.target_amount)}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.1fr_1fr_1fr]">
        <section className="ft-card p-5">
          <h2 className="text-lg font-extrabold tracking-tight text-violet-700 dark:text-violet-300">Upcoming bills</h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-zinc-400">Recurring obligations FinTwin can see on your twin calendar.</p>
          <ul className="mt-4 space-y-2">
            {data.upcoming_bills.length === 0 ? (
              <li className="text-sm text-slate-500 dark:text-zinc-400">No upcoming bills in this window.</li>
            ) : (
              data.upcoming_bills.map((bill) => (
                <li key={bill.id} className="flex items-center justify-between gap-3 rounded-2xl bg-violet-50/90 px-3 py-2.5 dark:bg-white/5">
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-semibold text-slate-800 dark:text-zinc-100">{bill.name}</p>
                    <p className="mt-0.5 text-[10px] font-medium uppercase tracking-wide text-violet-500/80 dark:text-violet-300/70">
                      {bill.frequency}
                      {bill.next_date ? ` · ${bill.next_date}` : ""}
                    </p>
                  </div>
                  <span className="shrink-0 text-[15px] font-extrabold tabular-nums text-rose-600 dark:text-rose-300">{formatINR(bill.expected_amount)}</span>
                </li>
              ))
            )}
          </ul>
        </section>

        <section className="ft-card p-5">
          <h2 className="text-lg font-extrabold tracking-tight text-violet-700 dark:text-violet-300">Linked accounts</h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-zinc-400">Balances shown exactly as the twin stored them.</p>
          <ul className="mt-4 space-y-2">
            {data.accounts.slice(0, 6).map((account) => (
              <li key={account.id} className="flex items-center justify-between gap-3 rounded-2xl bg-violet-50/90 px-3 py-2.5 dark:bg-white/5">
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-semibold text-slate-800 dark:text-zinc-100">{account.name}</p>
                  <p className="mt-0.5 text-[10px] font-medium uppercase tracking-wide text-slate-400 dark:text-zinc-500">{account.provenance}</p>
                </div>
                <span className={`shrink-0 text-[15px] font-extrabold tabular-nums ${moneyToneClass(account.current_balance)}`}>
                  {formatINR(account.current_balance)}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className="ft-card p-5">
          <h2 className="text-lg font-extrabold tracking-tight text-violet-700 dark:text-violet-300">How this twin works</h2>
          <p className="mt-2 text-[13px] leading-relaxed text-slate-600 dark:text-zinc-300">
            Overview never invents balances. Income, expenses, runway, and category shares are computed from your ledger for{" "}
            <span className="font-bold text-violet-700 dark:text-violet-300">{data.period.label}</span>.
          </p>
          <ul className="mt-4 space-y-2">
            <li className="rounded-2xl bg-violet-50/90 px-3 py-2.5 text-[12px] leading-snug text-slate-600 dark:bg-white/5 dark:text-zinc-300">
              AI writes narrative only — numbers stay in Python totals.
            </li>
            <li className="rounded-2xl bg-violet-50/90 px-3 py-2.5 text-[12px] leading-snug text-slate-600 dark:bg-white/5 dark:text-zinc-300">
              Anomalies and insights are labeled with provenance and limitations.
            </li>
            <li className="rounded-2xl bg-violet-50/90 px-3 py-2.5 text-[12px] leading-snug text-slate-600 dark:bg-white/5 dark:text-zinc-300">
              Open Finances for ledger detail, Intelligence for questions, Simulations for stress tests.
            </li>
          </ul>
          {data.data_limitations.length ? (
            <div className="mt-4">
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-amber-600 dark:text-amber-400">Limitations</p>
              <ul className="mt-2 space-y-1.5 text-[11px] leading-snug text-slate-500 dark:text-zinc-400">
                {data.data_limitations.slice(0, 4).map((item) => (
                  <li key={item}>• {item}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  const display = value.startsWith("₹") || Number.isNaN(Number(value)) ? value : formatINR(value);
  const tone =
    /liabilit/i.test(label) ? "text-rose-600 dark:text-rose-300"
    : /asset|liquid|runway/i.test(label) ? "text-emerald-600 dark:text-emerald-300"
    : moneyToneClass(value);
  return (
    <div className="rounded-2xl bg-violet-50 dark:bg-white/5 p-3">
      <dt className="text-xs text-slate-500 dark:text-zinc-400">{label}</dt>
      <dd className={`font-extrabold tabular-nums ${tone}`}>{display}</dd>
    </div>
  );
}

function changeHint(value: number | null) {
  if (value === null || value === undefined) return undefined;
  const prefix = value >= 0 ? "↑" : "↓";
  return `${prefix} ${Math.abs(value).toFixed(1)}% vs previous period`;
}
