import Link from "next/link";
import { CashflowBars } from "@/components/charts/cashflow-bars";
import { SpendDonut } from "@/components/charts/spend-donut";
import { formatCompactINR, formatINR, moneyToneClass } from "@/lib/money";
import { seriesAvg, seriesPeak } from "./shared";
import type { OverviewModel } from "./model";

export function CashflowCard({ model }: { model: OverviewModel }) {
  const { data, incomeSeries, expenseSeries, netSeries } = model;
  return (
    <div className="ft-card flex h-full flex-col p-4">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-extrabold">Cash Flow Trend</h2>
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 dark:text-emerald-300">
            <i className="h-2.5 w-2.5 rounded-sm bg-emerald-400" /> Income
          </span>
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-rose-600 dark:text-rose-300">
            <i className="h-2.5 w-2.5 rounded-sm bg-rose-400" /> Expenses
          </span>
          <span className="rounded-full bg-violet-50 px-3 py-1 text-sm font-semibold text-violet-700 dark:bg-white/5 dark:text-violet-300">
            {data.period.label}
          </span>
        </div>
      </div>
      <CashflowBars data={data.cashflow_trend} />
      <div className="ft-trend-kpis mt-4 grid min-w-0 gap-1.5 sm:grid-cols-3">
        <div className="ft-trend-kpi min-w-0 overflow-hidden rounded-2xl bg-emerald-50/80 px-2 py-2 dark:bg-emerald-500/10">
          <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-emerald-700 dark:text-emerald-300">Trend income</p>
          <p className="mt-0.5 truncate text-sm font-extrabold tabular-nums text-emerald-800 dark:text-emerald-200">
            {formatINR(incomeSeries.reduce((sum, value) => sum + value, 0))}
          </p>
          <p className="mt-0.5 truncate text-[11px] text-emerald-700 dark:text-emerald-300/80">
            Avg {formatCompactINR(seriesAvg(incomeSeries))} / mo
          </p>
        </div>
        <div className="ft-trend-kpi min-w-0 overflow-hidden rounded-2xl bg-rose-50/80 px-2 py-2 dark:bg-rose-500/10">
          <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-rose-700 dark:text-rose-300">Trend expenses</p>
          <p className="mt-0.5 truncate text-sm font-extrabold tabular-nums text-rose-800 dark:text-rose-200">
            {formatINR(expenseSeries.reduce((sum, value) => sum + value, 0))}
          </p>
          <p className="mt-0.5 truncate text-[11px] text-rose-700 dark:text-rose-300/80">
            Peak {formatCompactINR(seriesPeak(expenseSeries))}
          </p>
        </div>
        <div className="ft-trend-kpi min-w-0 overflow-hidden rounded-2xl bg-violet-50/80 px-2 py-2 dark:bg-white/5">
          <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-violet-700 dark:text-violet-300">Net across trend</p>
          <p className={`mt-0.5 truncate text-sm font-extrabold tabular-nums ${moneyToneClass(seriesAvg(netSeries))}`}>
            {formatINR(netSeries.reduce((sum, value) => sum + value, 0))}
          </p>
          <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-zinc-400">
            Avg net {formatCompactINR(seriesAvg(netSeries))} / mo
          </p>
        </div>
      </div>
      <div className="mt-4 flex-1 overflow-hidden rounded-2xl border border-violet-50 dark:border-white/5">
      <table className="w-full text-left text-sm">
          <thead className="bg-violet-50/80 text-xs font-bold uppercase tracking-wide text-slate-500 dark:bg-white/5 dark:text-zinc-400">
            <tr>
              <th className="px-3 py-2.5">Month</th>
              <th className="py-2.5 text-right">Income</th>
              <th className="py-2.5 text-right">Expenses</th>
              <th className="px-3 py-2.5 text-right">Net</th>
          </tr>
        </thead>
        <tbody>
            {data.cashflow_trend.map((point) => {
              const income = Number(point.income);
              const expenses = Number(point.expenses);
              const net = income - expenses;
              return (
                <tr key={point.month} className="border-t border-violet-50 dark:border-white/5">
                  <td className="px-3 py-2.5 font-semibold text-slate-800 dark:text-zinc-100">{point.month}</td>
                  <td className="py-2.5 text-right font-semibold tabular-nums text-emerald-700 dark:text-emerald-300">
                    {formatINR(income)}
              </td>
                  <td className="py-2.5 text-right font-semibold tabular-nums text-rose-600 dark:text-rose-300">
                    {formatINR(expenses)}
                </td>
                  <td className={`px-3 py-2.5 text-right font-extrabold tabular-nums ${moneyToneClass(net)}`}>
                    {formatINR(net)}
                  </td>
              </tr>
              );
            })}
        </tbody>
      </table>
    </div>
    </div>
  );
}

export function SpendCard({ model }: { model: OverviewModel }) {
  const { data, budgetCategories, ledgerRows, categoryRows, budgetLimitTotal, budgetSpentTotal } = model;
  return (
    <div className="ft-card ft-spend-card flex h-full flex-col p-4">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="font-bold">Spending by Category</h2>
        <span className="rounded-full bg-violet-50 px-3 py-1 text-xs font-semibold text-violet-700 dark:bg-white/5 dark:text-violet-300">
          {data.period.label}
        </span>
      </div>
      <SpendDonut
        data={
          data.spending_by_category.length
            ? data.spending_by_category
            : categoryRows.map((row) => ({
                name: row.name,
                amount: row.amount,
                share: row.bar,
                color: row.color,
              }))
        }
        total={data.kpis.expenses}
      />
      <div className="ft-spend-budget mt-3 flex flex-col gap-2 border-t border-violet-50 pt-3 dark:border-white/5">
        <div className="flex items-center justify-between text-xs">
          <p className="font-bold uppercase tracking-[0.12em] text-slate-500 dark:text-zinc-400">Budget vs spend</p>
          <span className="font-semibold text-slate-500 dark:text-zinc-400">
            {formatCompactINR(budgetSpentTotal)} / {formatCompactINR(budgetLimitTotal || null)}
          </span>
        </div>
        <ul className="ft-spend-budget-list flex flex-col gap-2">
          {(budgetCategories.length ? budgetCategories : categoryRows).map((item) => {
            const name = item.name;
            const spent = "spent" in item ? item.spent : item.amount;
            const limit = "limit" in item ? item.limit : null;
            const progress = "progress" in item ? item.progress : item.bar;
            const color = item.color || "#7c3aed";
            const remaining = limit ? Math.max(0, Number(limit) - Number(spent)) : null;
            return (
              <li key={name} className="rounded-2xl bg-violet-50/70 px-3 py-2.5 dark:bg-white/5">
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="truncate font-semibold text-slate-700 dark:text-zinc-200">{name}</span>
                  <span className="shrink-0 tabular-nums text-slate-500 dark:text-zinc-400">
                    {formatINR(spent)}
                    {limit ? ` / ${formatINR(limit)}` : ""}
                  </span>
                </div>
                <div className="mt-1.5 h-2 rounded-full bg-violet-100 dark:bg-violet-500/15">
                  <div
                    className="h-2 rounded-full"
                    style={{ width: `${Math.min(Math.max(Number(progress) || 2, 2), 100)}%`, background: color }}
                  />
                </div>
                <p className="mt-1 text-right text-[11px] font-semibold text-slate-400 dark:text-zinc-500">
                  {Math.round(Number(progress) || 0)}%
                  {remaining !== null ? ` · ${formatINR(remaining)} left` : ""}
                </p>
              </li>
            );
          })}
        </ul>
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-2xl bg-emerald-50/80 p-3 dark:bg-emerald-500/10">
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-emerald-700 dark:text-emerald-300">Income</p>
            <p className="mt-1 text-base font-extrabold tabular-nums text-emerald-800 dark:text-emerald-200">
              {formatINR(data.kpis.income)}
            </p>
          </div>
          <div className="rounded-2xl bg-rose-50/80 p-3 dark:bg-rose-500/10">
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-rose-700 dark:text-rose-300">Expenses</p>
            <p className="mt-1 text-base font-extrabold tabular-nums text-rose-800 dark:text-rose-200">
              {formatINR(data.kpis.expenses)}
            </p>
          </div>
        </div>
        {ledgerRows[0] ? (
          <div className="rounded-2xl bg-violet-50/80 px-3 py-2.5 dark:bg-white/5">
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-violet-600 dark:text-violet-300">
              Top merchant this view
            </p>
            <div className="mt-1 flex items-center justify-between gap-2 text-sm">
              <span className="truncate font-semibold text-slate-800 dark:text-zinc-100">
                {ledgerRows[0].merchant ?? ledgerRows[0].description}
              </span>
              <span className={`shrink-0 font-extrabold tabular-nums ${moneyToneClass(ledgerRows[0].amount)}`}>
                {formatINR(ledgerRows[0].amount)}
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-zinc-400">{ledgerRows[0].category}</p>
          </div>
        ) : null}
        {data.insights[0] ? (
          <div className="rounded-2xl bg-amber-50/80 p-3 dark:bg-amber-500/10">
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-amber-700 dark:text-amber-300">
              {data.insights[0].kind || "Insight"}
            </p>
            <p className="mt-1 text-sm font-semibold text-slate-800 dark:text-zinc-100">{data.insights[0].title}</p>
            <p className="mt-0.5 text-[12px] leading-snug text-slate-500 dark:text-zinc-400">{data.insights[0].body}</p>
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function CategoryBreakdownCard({ model }: { model: OverviewModel }) {
  const { data, ledgerRows, billTotal, categoryRows, budgetLimitTotal, budgetSpentTotal } = model;
  return (
    <div className="ft-card flex h-full flex-col p-4">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-bold">Category breakdown</h2>
        <Link href="/dashboard/finances" className="text-xs font-semibold text-violet-600 dark:text-violet-400">
          Details →
        </Link>
      </div>
      <p className="mb-3 text-xs text-slate-500 dark:text-zinc-400">
        Period spend {formatINR(data.kpis.expenses)}
        {budgetLimitTotal ? ` · budgets ${formatINR(budgetSpentTotal)} / ${formatINR(budgetLimitTotal)}` : ""}
      </p>
      <ul className="flex flex-1 flex-col justify-evenly gap-2">
        {categoryRows.length === 0 ? (
          <li className="text-sm text-slate-500 dark:text-zinc-400">No category spend in this range.</li>
        ) : (
          categoryRows.map((cat) => (
            <li key={cat.name} className="rounded-2xl bg-violet-50/70 px-3 py-2.5 dark:bg-white/5">
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="truncate font-semibold text-slate-700 dark:text-zinc-200">{cat.name}</span>
                <span className="shrink-0 tabular-nums font-bold text-slate-800 dark:text-zinc-100">{formatINR(cat.amount)}</span>
              </div>
              <div className="mt-1.5 h-2 rounded-full bg-violet-100 dark:bg-violet-500/15">
                <div
                  className="h-2 rounded-full"
                  style={{
                    width: `${Math.min(Math.max(cat.bar, cat.amount === "0" || Number(cat.amount) === 0 ? 2 : 4), 100)}%`,
                    background: cat.color || "#7c3aed",
                  }}
                />
              </div>
              <div className="mt-1 flex items-center justify-between text-[11px] font-semibold text-slate-400 dark:text-zinc-500">
                <span>{cat.caption}</span>
                <span>{cat.barLabel}</span>
              </div>
            </li>
          ))
        )}
      </ul>
      <div className="mt-3 space-y-2 border-t border-violet-50 pt-3 dark:border-white/5">
        <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-rose-600 dark:text-rose-300">
          Upcoming bills · {formatINR(billTotal)}
        </p>
        <ul className="space-y-2">
          {data.upcoming_bills.slice(0, 4).map((bill) => (
            <li
              key={bill.id}
              className="flex items-center justify-between gap-2 rounded-xl bg-rose-50/70 px-2.5 py-2 text-[12px] dark:bg-rose-500/10"
            >
              <span className="truncate font-semibold text-slate-700 dark:text-zinc-200">{bill.name}</span>
              <span className="shrink-0 font-extrabold tabular-nums text-rose-600 dark:text-rose-300">
                {formatCompactINR(bill.expected_amount)}
              </span>
            </li>
          ))}
        </ul>
      </div>
      <div className="mt-3 space-y-2 border-t border-violet-50 pt-3 dark:border-white/5">
        <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-violet-600 dark:text-violet-300">
          Goals · {data.goals.length}
        </p>
        {data.goals.map((goal) => (
          <div key={goal.id}>
            <div className="flex justify-between text-[12px]">
              <span className="truncate font-semibold text-slate-700 dark:text-zinc-200">{goal.name}</span>
              <span className="font-bold text-violet-700 dark:text-violet-300">{goal.progress}%</span>
            </div>
            <div className="mt-1 h-1.5 rounded-full bg-violet-100 dark:bg-violet-500/15">
              <div className="h-1.5 rounded-full bg-violet-600" style={{ width: `${Math.min(goal.progress, 100)}%` }} />
            </div>
          </div>
        ))}
      </div>
      {ledgerRows[0] ? (
        <div className="mt-3 rounded-2xl bg-violet-50/80 px-3 py-2.5 dark:bg-white/5">
          <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-violet-600 dark:text-violet-300">Latest ledger hit</p>
          <div className="mt-1 flex items-center justify-between gap-2 text-sm">
            <span className="truncate font-semibold text-slate-800 dark:text-zinc-100">{ledgerRows[0].description}</span>
            <span className={`shrink-0 font-extrabold tabular-nums ${moneyToneClass(ledgerRows[0].amount)}`}>
              {formatINR(ledgerRows[0].amount)}
            </span>
          </div>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-zinc-400">
            {ledgerRows[0].category} · {ledgerRows[0].date}
          </p>
        </div>
      ) : null}
    </div>
  );
}
