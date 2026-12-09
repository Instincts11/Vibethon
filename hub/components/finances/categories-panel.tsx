import { CashflowBars } from "@/components/charts/cashflow-bars";
import { SpendDonut } from "@/components/charts/spend-donut";
import { type OverviewResponse } from "@/lib/api";
import { formatINR } from "@/lib/money";
import { KpiStrip, SectionAside } from "./shared";

export function CategoriesPanel({ data }: { data: OverviewResponse }) {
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
    </div>
  );
}
