import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { HealthRing } from "@/components/charts/health-ring";
import { SpendDonut } from "@/components/charts/spend-donut";
import { type OverviewResponse } from "@/lib/api";
import { formatINR } from "@/lib/money";
import { insightIcon, Metric } from "./shared";

export function AnalyticsPanel({ data }: { data: OverviewResponse }) {
  const categories = [...data.spending_by_category].sort((a, b) => Number(b.amount) - Number(a.amount));
  const top = categories[0];
  const budgetLines = data.budgets[0]?.categories ?? [];
  const trend = data.cashflow_trend.map((point) => ({
    month: point.month,
    expenses: Number(point.expenses),
    income: Number(point.income),
  }));

  return (
    <div className="space-y-4">
      <div className="ft-intel-metrics grid gap-3 @3xl:grid-cols-4 @lg:grid-cols-2">
        <Metric accent="rose" label="Total expenses" value={formatINR(data.kpis.expenses)} hint={data.period.label} />
        <Metric
          accent="amber"
          label="vs previous period"
          value={
            data.kpis.expense_change_pct === null || data.kpis.expense_change_pct === undefined
              ? "—"
              : `${data.kpis.expense_change_pct > 0 ? "+" : ""}${data.kpis.expense_change_pct.toFixed(1)}%`
          }
          tone={data.kpis.expense_change_pct !== null && data.kpis.expense_change_pct > 0 ? "rose" : "emerald"}
        />
        <Metric accent="violet" label="Top category" value={top ? formatINR(top.amount) : "—"} hint={top ? `${top.name} · ${top.share}%` : undefined} />
        <Metric accent="emerald" label="Net cash flow" value={formatINR(data.kpis.net_cash_flow)} tone={Number(data.kpis.net_cash_flow) >= 0 ? "emerald" : "rose"} />
      </div>

      <div className="grid gap-4 @5xl:grid-cols-2 @6xl:grid-cols-[1.25fr_1fr_0.9fr]">
        <section className="ft-card p-5">
          <h2 className="font-bold">Spend trend</h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">Income vs expenses across {data.period.label}.</p>
          <div className="mt-2 h-56">
            <ResponsiveContainer>
              <AreaChart data={trend}>
                <defs>
                  <linearGradient id="analytics-expense-fill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#7c3aed" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="#7c3aed" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#94a3b8" }} />
                <YAxis hide />
                <Tooltip
                  formatter={(value, name) => [formatINR(Number(value)), name === "expenses" ? "Expenses" : "Income"]}
                />
                <Area type="monotone" dataKey="income" stroke="#34d399" strokeWidth={2} fillOpacity={0} />
                <Area type="monotone" dataKey="expenses" stroke="#7c3aed" strokeWidth={2.5} fill="url(#analytics-expense-fill)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="ft-card p-5">
          <h2 className="font-bold">Category breakup</h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">Share of total spend for this period.</p>
          <ul className="mt-4 space-y-3">
            {categories.map((item) => (
              <li key={item.name}>
                <div className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2 font-medium">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: item.color || "#7c3aed" }} />
                    {item.name}
                  </span>
                  <span className="font-semibold">
                    {formatINR(item.amount)} <span className="font-medium text-slate-400 dark:text-zinc-500">{item.share}%</span>
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-violet-50 dark:bg-white/5">
                  <div className="h-full rounded-full" style={{ width: `${Math.max(4, item.share)}%`, background: item.color || "#7c3aed" }} />
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="ft-card p-5">
          <h2 className="font-bold">Category mix</h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">Same shares as Overview.</p>
          <div className="mt-3">
            <SpendDonut data={data.spending_by_category} total={data.kpis.expenses} />
          </div>
        </section>
      </div>

      <div className="grid gap-4 @3xl:grid-cols-2 @6xl:grid-cols-3">
        <section className="ft-card p-5">
          <h2 className="font-bold">Budget pressure</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">Twin budget lines vs analytics categories.</p>
          <ul className="mt-3 space-y-2">
            {budgetLines.length === 0 ? (
              <li className="text-sm text-slate-500 dark:text-zinc-400">No budget lines on this twin.</li>
            ) : (
              budgetLines.map((item) => (
                <li key={item.name} className="rounded-2xl bg-violet-50 p-3 dark:bg-white/5">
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
              ))
            )}
          </ul>
        </section>
        <section className="ft-card p-5">
          <h2 className="font-bold">Recent ledger sample</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {data.recent_transactions.slice(0, 5).map((txn) => (
              <li key={txn.id} className="flex justify-between gap-2 rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{txn.merchant ?? txn.description}</p>
                  <p className="text-[11px] text-slate-500 dark:text-zinc-400">{txn.category}</p>
                </div>
                <span className={`shrink-0 font-bold tabular-nums ${Number(txn.amount) < 0 ? "text-rose-600" : "text-emerald-600"}`}>{formatINR(txn.amount)}</span>
              </li>
            ))}
          </ul>
        </section>
        <section className="ft-card p-5">
          <h2 className="font-bold">Health & goals</h2>
          <div className="mt-3 flex flex-wrap items-center gap-4">
            <HealthRing score={data.health.score} label={data.health.label} />
            <ul className="min-w-[140px] space-y-1.5 text-xs text-slate-600 dark:text-zinc-300">
              {data.health.flags.slice(0, 3).map((flag) => (
                <li key={flag.label} className="flex items-center gap-2">
                  <span className={`h-2 w-2 rounded-full ${flag.ok ? "bg-emerald-500" : "bg-amber-400"}`} />
                  {flag.label}
                </li>
              ))}
            </ul>
          </div>
          <ul className="mt-4 space-y-2 text-sm">
            {data.goals.slice(0, 3).map((goal) => (
              <li key={goal.id} className="rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
                <div className="flex justify-between">
                  <span className="font-semibold">{goal.name}</span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-300">{Math.round(goal.progress)}%</span>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="ft-card p-5">
        <h2 className="font-bold">AI reading</h2>
        <div className="mt-3 grid gap-3 @2xl:grid-cols-2">
          {(data.insights.length ? data.insights : [{ title: "No insight yet", body: "Ask the assistant for a deeper category reading.", kind: "info" }]).slice(0, 4).map((item) => {
            const Icon = insightIcon(item);
            return (
              <div key={item.title} className="rounded-2xl bg-violet-50 p-4 dark:bg-[#0c0c0e] dark:ring-1 dark:ring-white/8">
                <p className="flex items-center gap-2 text-sm font-bold">
                  <Icon className="h-4 w-4 text-violet-600 dark:text-violet-400" />
                  {item.title}
                </p>
                <p className="mt-1 text-sm text-slate-600 dark:text-zinc-300">{item.body}</p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
