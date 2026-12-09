"use client";

import { CashflowBars } from "@/components/charts/cashflow-bars";
import { Sparkline } from "@/components/charts/sparkline";
import { SpendDonut } from "@/components/charts/spend-donut";
import { Pager } from "@/components/ui/pager";
import { type OverviewResponse } from "@/lib/api";
import { formatINR, moneyToneClass } from "@/lib/money";
import { usePagination } from "@/hooks/use-pagination";
import { KpiStrip, SectionAside, pct, prettyDate } from "./shared";

export function MerchantsPanel({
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
  const merchantPage = usePagination(merchants, 8);
  const hitsPage = usePagination(merchantTxnHits.length ? merchantTxnHits : data.recent_transactions, 8);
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
              {merchantPage.pageItems.map((item, index) => (
                <li key={item.name} className="flex items-center justify-between gap-3 px-5 py-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-violet-600 text-[11px] font-bold text-white">
                      {merchantPage.from + index}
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
          <Pager pagination={merchantPage} label="merchants" className="border-t border-violet-50 px-5 pb-3 dark:border-white/5" />
        </section>
        <section className="ft-card flex h-full flex-col overflow-hidden">
          <div className="border-b border-violet-50 px-5 py-4 dark:border-white/5">
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-zinc-50">Recent ledger hits</h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400">
              Recent twin rows whose merchant matches the analytics list ({merchantTxnHits.length} hits in the recent sample).
            </p>
          </div>
          <ul className="flex flex-1 flex-col justify-evenly divide-y divide-violet-50 dark:divide-white/5">
            {hitsPage.pageItems.map((txn) => (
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
          <Pager pagination={hitsPage} label="transactions" className="border-t border-violet-50 px-5 pb-3 dark:border-white/5" />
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
            {data.anomalies.slice(0, 3).map((item) => (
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
    </div>
  );
}
