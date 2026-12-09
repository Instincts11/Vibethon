"use client";

import { CalendarClock } from "lucide-react";
import { CashflowBars } from "@/components/charts/cashflow-bars";
import { type OverviewResponse } from "@/lib/api";
import { formatINR } from "@/lib/money";
import { Pager } from "@/components/ui/pager";
import { usePagination } from "@/hooks/use-pagination";
import { Metric } from "./shared";

export function RecurringPanel({ data }: { data: OverviewResponse }) {
  const total = data.upcoming_bills.reduce((sum, bill) => sum + Number(bill.expected_amount || 0), 0);
  const ranked = [...data.upcoming_bills].sort((a, b) => Number(b.expected_amount) - Number(a.expected_amount));
  const largest = ranked[0];
  const billPage = usePagination(data.upcoming_bills, 8, data.period.key + data.period.start);
  const rankPage = usePagination(ranked, 6, data.period.key + data.period.start);
  return (
    <div className="space-y-4">
      <div className="ft-intel-metrics grid gap-3 @3xl:grid-cols-4 @lg:grid-cols-2">
        <Metric accent="violet" label="Upcoming bills" value={String(data.upcoming_bills.length)} />
        <Metric accent="rose" label="Expected outflow" value={formatINR(total)} />
        <Metric accent="amber" label="Largest bill" value={largest ? formatINR(largest.expected_amount) : "—"} hint={largest?.name} />
        <Metric accent="sky" label="Coverage" value={data.kpis.runway_months ? `${data.kpis.runway_months} mo runway` : "n/a"} hint={`Liquid ${formatINR(data.kpis.liquid_savings)}`} />
      </div>
      <div className="grid gap-4 @5xl:grid-cols-[minmax(0,1.2fr)_0.9fr]">
        <section className="ft-card p-5">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="font-bold">BillGuard calendar</h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">Recurring obligations FinTwin can see. It does not pay or cancel subscriptions.</p>
            </div>
            <span className="rounded-full bg-violet-50 px-3 py-1 text-xs font-semibold text-violet-700 dark:bg-white/5 dark:text-violet-300">{data.period.label}</span>
          </div>
          {data.upcoming_bills.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500 dark:text-zinc-400">No recurring payments scheduled in this window.</p>
          ) : (
            <ul className="mt-4 divide-y divide-violet-50 dark:divide-white/5">
              {billPage.pageItems.map((item) => (
                <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                  <div className="flex items-center gap-3">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-2xl bg-violet-50 text-violet-600 dark:bg-white/5 dark:text-violet-300">
                      <CalendarClock className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="font-semibold">{item.name}</p>
                      <p className="text-xs text-slate-500 dark:text-zinc-400">
                        {item.frequency}
                        {item.next_date ? ` · next ${item.next_date}` : ""}
                      </p>
                    </div>
                  </div>
                  <p className="font-bold">{formatINR(item.expected_amount)}</p>
                </li>
              ))}
            </ul>
          )}
          <Pager pagination={billPage} label="bills" />
        </section>
        <aside className="space-y-4">
          <section className="ft-card p-5">
            <h2 className="font-bold">Outflow ranking</h2>
            <ul className="mt-3 space-y-2">
              {rankPage.pageItems.map((item, index) => (
                <li key={item.id} className="flex items-center justify-between gap-2 rounded-2xl bg-violet-50 px-3 py-2 text-sm dark:bg-white/5">
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-violet-600 text-[10px] font-bold text-white">{rankPage.from + index}</span>
                    <span className="truncate font-semibold">{item.name}</span>
                  </span>
                  <span className="shrink-0 font-bold tabular-nums">{formatINR(item.expected_amount)}</span>
                </li>
              ))}
            </ul>
            <Pager pagination={rankPage} label="bills" />
          </section>
          <section className="ft-card p-5">
            <h2 className="font-bold">Affordability check</h2>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
                <dt className="text-slate-500 dark:text-zinc-400">Expected bills</dt>
                <dd className="font-bold tabular-nums">{formatINR(total)}</dd>
              </div>
              <div className="flex justify-between rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
                <dt className="text-slate-500 dark:text-zinc-400">Period income</dt>
                <dd className="font-bold tabular-nums">{formatINR(data.kpis.income)}</dd>
              </div>
              <div className="flex justify-between rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
                <dt className="text-slate-500 dark:text-zinc-400">Period expenses</dt>
                <dd className="font-bold tabular-nums">{formatINR(data.kpis.expenses)}</dd>
              </div>
              <div className="flex justify-between rounded-2xl bg-sky-50 px-3 py-2 dark:bg-sky-500/10">
                <dt className="text-slate-500 dark:text-zinc-400">Liquid savings</dt>
                <dd className="font-bold tabular-nums text-sky-700 dark:text-sky-300">{formatINR(data.kpis.liquid_savings)}</dd>
              </div>
            </dl>
          </section>
        </aside>
      </div>
      <div className="grid gap-4 @3xl:grid-cols-2">
        <section className="ft-card p-5">
          <h2 className="font-bold">Cash-flow backdrop</h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">Whether recurring drag sits inside a surplus or deficit month.</p>
          <div className="mt-3">
            <CashflowBars data={data.cashflow_trend} />
          </div>
        </section>
        <section className="ft-card p-5">
          <h2 className="font-bold">Twin notes</h2>
          <ul className="mt-3 space-y-2 text-sm text-slate-600 dark:text-zinc-300">
            {data.insights.slice(0, 3).map((insight) => (
              <li key={insight.title} className="rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
                <span className="font-semibold text-slate-800 dark:text-zinc-100">{insight.title}.</span> {insight.body}
              </li>
            ))}
            {data.anomalies.slice(0, 1).map((item) => (
              <li key={item.id} className="rounded-2xl bg-amber-50 px-3 py-2 dark:bg-amber-500/10">
                <span className="font-semibold">{item.title}.</span> {item.explanation}
              </li>
            ))}
            {!data.insights.length && !data.anomalies.length ? (
              <li className="rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">Ask FinTwin which recurring payment to review first.</li>
            ) : null}
          </ul>
        </section>
      </div>
    </div>
  );
}
