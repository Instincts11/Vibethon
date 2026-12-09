"use client";

import { AlertTriangle } from "lucide-react";
import { CashflowBars } from "@/components/charts/cashflow-bars";
import { type OverviewResponse } from "@/lib/api";
import { formatINR } from "@/lib/money";
import { Pager } from "@/components/ui/pager";
import { usePagination } from "@/hooks/use-pagination";
import { Metric } from "./shared";

export function AnomaliesPanel({ data }: { data: OverviewResponse }) {
  const high = data.anomalies.filter((item) => item.severity.toLowerCase() === "high").length;
  const anomalyPage = usePagination(data.anomalies, 6, data.period.key + data.period.start);
  const topSpend = [...data.spending_by_category].sort((a, b) => Number(b.amount) - Number(a.amount))[0];
  return (
    <div className="space-y-4">
      <div className="ft-intel-metrics grid gap-3 @3xl:grid-cols-4 @lg:grid-cols-2">
        <Metric accent="amber" label="Flagged this period" value={String(data.anomalies.length)} />
        <Metric accent="rose" label="High severity" value={String(high)} tone={high ? "rose" : "emerald"} />
        <Metric
          accent="pink"
          label="Expense change"
          value={data.kpis.expense_change_pct === null || data.kpis.expense_change_pct === undefined ? "—" : `${data.kpis.expense_change_pct.toFixed(1)}%`}
          tone={data.kpis.expense_change_pct !== null && data.kpis.expense_change_pct > 0 ? "rose" : "emerald"}
        />
        <Metric accent="indigo" label="Period" value={data.period.label} />
      </div>

      <section className="ft-card p-5">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-bold">Detected anomalies</h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">Unusual amounts or merchants compared with your recent pattern — amounts stay twin-authored.</p>
          </div>
          <span className="rounded-full bg-violet-50 px-3 py-1 text-xs font-semibold text-violet-700 dark:bg-white/5 dark:text-violet-300">{data.period.label}</span>
        </div>
        {data.anomalies.length === 0 ? (
          <p className="mt-4 rounded-2xl bg-emerald-50 p-4 text-sm text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-200">
            No anomalies in this range. Spending looks consistent with your recent twin.
          </p>
        ) : (
          <ul className="mt-4 grid gap-3 @2xl:grid-cols-2">
            {anomalyPage.pageItems.map((item) => (
              <li key={item.id} className="rounded-2xl bg-amber-50 p-4 dark:bg-amber-500/10 dark:ring-1 dark:ring-amber-500/20">
                <div className="flex h-full flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex min-w-0 items-start gap-2">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 dark:text-zinc-50">{item.title}</p>
                      <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-zinc-300">{item.explanation}</p>
                    </div>
                  </div>
                  <div className="shrink-0 text-left sm:text-right">
                    {item.actual_amount ? <p className="text-sm font-bold tabular-nums text-slate-900 dark:text-zinc-50">{formatINR(item.actual_amount)}</p> : null}
                    <p className="mt-0.5 text-[11px] font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-300">{item.severity}</p>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
        <Pager pagination={anomalyPage} label="anomalies" />
      </section>

      <div className="grid items-start gap-4 @3xl:grid-cols-2 @6xl:grid-cols-3">
        <section className="ft-card flex h-full flex-col p-5">
          <h2 className="font-bold">Context from the twin</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">Period totals that frame the flags above.</p>
          <dl className="mt-4 flex flex-1 flex-col gap-2 text-sm">
            <div className="flex items-center justify-between gap-3 rounded-2xl bg-violet-50 px-3 py-2.5 dark:bg-white/5">
              <dt className="text-slate-500 dark:text-zinc-400">Period expenses</dt>
              <dd className="font-bold tabular-nums text-slate-900 dark:text-zinc-50">{formatINR(data.kpis.expenses)}</dd>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-2xl bg-violet-50 px-3 py-2.5 dark:bg-white/5">
              <dt className="text-slate-500 dark:text-zinc-400">Top category</dt>
              <dd className="truncate font-bold text-slate-900 dark:text-zinc-50">{topSpend ? topSpend.name : "—"}</dd>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-2xl bg-violet-50 px-3 py-2.5 dark:bg-white/5">
              <dt className="text-slate-500 dark:text-zinc-400">Recent rows</dt>
              <dd className="font-bold text-slate-900 dark:text-zinc-50">{data.recent_transactions.length}</dd>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-2xl bg-violet-50 px-3 py-2.5 dark:bg-white/5">
              <dt className="text-slate-500 dark:text-zinc-400">Net cash flow</dt>
              <dd className="font-bold tabular-nums text-slate-900 dark:text-zinc-50">{formatINR(data.kpis.net_cash_flow)}</dd>
            </div>
          </dl>
        </section>

        <section className="ft-card flex h-full flex-col p-5">
          <h2 className="font-bold">Related transactions</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">Recent twin rows for cross-checking merchants and categories.</p>
          <ul className="mt-4 flex flex-1 flex-col gap-2 text-sm">
            {data.recent_transactions.slice(0, 4).map((txn) => (
              <li key={txn.id} className="flex items-start justify-between gap-3 rounded-2xl bg-violet-50 px-3 py-2.5 dark:bg-white/5">
                <div className="min-w-0">
                  <p className="truncate font-semibold text-slate-900 dark:text-zinc-50">{txn.description}</p>
                  <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-zinc-400">
                    {txn.merchant ?? "—"} · {txn.category}
                  </p>
                </div>
                <span className={`shrink-0 text-sm font-bold tabular-nums ${Number(txn.amount) < 0 ? "text-rose-600" : "text-emerald-600"}`}>
                  {formatINR(txn.amount)}
                </span>
              </li>
            ))}
            {data.recent_transactions.length === 0 ? (
              <li className="rounded-2xl bg-violet-50 px-3 py-2.5 text-slate-500 dark:bg-white/5 dark:text-zinc-400">No recent transactions available.</li>
            ) : null}
          </ul>
        </section>

        <section className="ft-card flex h-full flex-col p-5 @3xl:col-span-2 @6xl:col-span-1">
          <h2 className="font-bold">How to act</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">Next steps without inventing balances.</p>
          <ul className="mt-4 flex flex-1 flex-col gap-2 text-[12px] leading-snug text-slate-600 dark:text-zinc-300">
            <li className="rounded-2xl bg-violet-50 px-3 py-2.5 dark:bg-white/5">Confirm or dismiss after checking the merchant and category.</li>
            <li className="rounded-2xl bg-violet-50 px-3 py-2.5 dark:bg-white/5">Ask FinTwin why a charge spiked versus the prior period.</li>
            <li className="rounded-2xl bg-violet-50 px-3 py-2.5 dark:bg-white/5">Generate an Anomaly Report for a shareable evidence pack.</li>
          </ul>
        </section>
      </div>

      <section className="ft-card p-5">
        <h2 className="font-bold">Spend backdrop</h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">Cash-flow bars help show whether flags sit inside a rising expense month.</p>
        <div className="mt-3">
          <CashflowBars data={data.cashflow_trend} />
        </div>
      </section>
    </div>
  );
}
