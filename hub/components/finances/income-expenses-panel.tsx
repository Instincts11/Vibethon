import { CashflowBars } from "@/components/charts/cashflow-bars";
import { Sparkline } from "@/components/charts/sparkline";
import { SpendDonut } from "@/components/charts/spend-donut";
import { type OverviewResponse } from "@/lib/api";
import { formatINR, moneyToneClass } from "@/lib/money";
import { KpiStrip, SectionAside, pct } from "./shared";

export function IncomeExpensesPanel({ data }: { data: OverviewResponse }) {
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
                      <p className="text-[10px] uppercase tracking-wide text-emerald-700 dark:text-emerald-300/70">{item.provenance}</p>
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
    </div>
  );
}
