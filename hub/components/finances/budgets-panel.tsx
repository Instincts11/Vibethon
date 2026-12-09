import { CashflowBars } from "@/components/charts/cashflow-bars";
import { Sparkline } from "@/components/charts/sparkline";
import { SpendDonut } from "@/components/charts/spend-donut";
import { type OverviewResponse } from "@/lib/api";
import { formatINR, moneyToneClass } from "@/lib/money";
import { KpiStrip, SectionAside, pct } from "./shared";

export function BudgetsPanel({ data }: { data: OverviewResponse }) {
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
    </div>
  );
}
