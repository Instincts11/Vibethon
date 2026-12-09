import { HealthRing } from "@/components/charts/health-ring";
import { Sparkline } from "@/components/charts/sparkline";
import { formatCompactINR, formatINR, moneyToneClass } from "@/lib/money";
import { AllocationBar, MetricChip, Pulse, changeHint } from "./shared";
import type { OverviewModel } from "./model";

export function NetWorthPanels({ model }: { model: OverviewModel }) {
  const { data, netSeries, savings, budgetCategories, billTotal, liquidAccounts, netFlow, flagsOk, flagsWatch, budgetLimitTotal, budgetSpentTotal } = model;
  return (
      <div className="ft-overview-grid relative mt-5 grid gap-3 xl:grid-cols-2">
        <div className="ft-inner-panel flex w-full flex-col rounded-[22px] bg-white/70 p-5 ring-1 ring-violet-100/80 backdrop-blur-sm dark:bg-white/[0.04] dark:ring-white/10">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-violet-600 dark:text-violet-300">Net worth</p>
          <p className="mt-2 text-4xl font-extrabold tracking-tight tabular-nums text-slate-900 dark:text-zinc-50 sm:text-[2.75rem]">
            {formatINR(data.kpis.net_worth)}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <MetricChip label="Assets" value={formatCompactINR(data.kpis.total_assets)} tone="emerald" />
            <MetricChip label="Liabilities" value={formatCompactINR(data.kpis.total_liabilities)} tone="rose" />
            <MetricChip label="Liquid" value={formatCompactINR(data.kpis.liquid_savings)} tone="violet" />
            <MetricChip label="Runway" value={data.kpis.runway_months ? `${data.kpis.runway_months} mo` : "n/a"} tone="amber" />
    </div>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            <Pulse label="Income vs last period" value={changeHint(data.kpis.income_change_pct) ?? "n/a"} tone="emerald" />
            <Pulse label="Expenses vs last period" value={changeHint(data.kpis.expense_change_pct) ?? "n/a"} tone="rose" />
            <Pulse label="Net cash flow" value={formatINR(data.kpis.net_cash_flow)} tone={netFlow >= 0 ? "emerald" : "rose"} />
            <Pulse label="Savings rate" value={savings} tone="violet" />
      </div>

          <div className="mt-3 flex flex-col gap-3 border-t border-violet-100/80 pt-4 dark:border-white/10">
            <div>
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="text-xs font-bold uppercase tracking-[0.12em] text-slate-500 dark:text-zinc-400">Balance mix</p>
                <Sparkline values={netSeries} color="#7c3aed" />
              </div>
              <AllocationBar
                segments={[
                  { label: "Liquid", value: Number(data.kpis.liquid_savings), color: "#7c3aed" },
                  {
                    label: "Other assets",
                    value: Math.max(0, Number(data.kpis.total_assets) - Number(data.kpis.liquid_savings)),
                    color: "#10b981",
                  },
                  { label: "Liabilities", value: Number(data.kpis.total_liabilities), color: "#f43f5e" },
                ]}
              />
            </div>

            <div className="grid gap-2 sm:grid-cols-3">
              <Pulse
                label="Liquid share"
                value={
                  Number(data.kpis.total_assets)
                    ? `${((Number(data.kpis.liquid_savings) / Number(data.kpis.total_assets)) * 100).toFixed(0)}%`
                    : "n/a"
                }
                tone="violet"
              />
              <Pulse
                label="Debt / assets"
                value={
                  Number(data.kpis.total_assets)
                    ? `${((Number(data.kpis.total_liabilities) / Number(data.kpis.total_assets)) * 100).toFixed(0)}%`
                    : "n/a"
                }
                tone="rose"
              />
              <Pulse
                label="Monthly EMI"
                value={formatCompactINR(
                  data.liabilities.reduce((sum, item) => sum + Number(item.emi_amount || 0), 0) || null,
                )}
                tone="rose"
              />
            </div>

            <div className="ft-twin-lists grid gap-3 sm:grid-cols-2">
              <div className="ft-twin-list-col min-w-0">
                <p className="mb-2 text-xs font-bold uppercase tracking-[0.12em] text-emerald-700 dark:text-emerald-400">
                  Assets ({data.assets.length || data.accounts.length})
                </p>
                <ul className="space-y-1.5">
                  {(data.assets.length
                    ? data.assets.map((asset) => ({
                        id: asset.id,
                        name: asset.name,
                        amount: asset.current_value,
                        hint: asset.asset_type,
                      }))
                    : data.accounts
                        .filter((account) => Number(account.current_balance) > 0)
                        .map((account) => ({
                          id: account.id,
                          name: account.name,
                          amount: account.current_balance,
                          hint: account.account_type,
                        }))
                  )
                    .slice(0, 5)
                    .map((item) => (
                      <li
                        key={item.id}
                        className="ft-twin-row flex w-full items-center justify-between gap-2 rounded-xl bg-emerald-50/80 px-2.5 py-1.5 text-[11px] dark:bg-emerald-500/10"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block font-semibold leading-snug text-slate-700 dark:text-zinc-200">{item.name}</span>
                          {item.hint ? (
                            <span className="mt-0.5 block text-[10px] uppercase tracking-wide text-emerald-700 dark:text-emerald-300/60">
                              {item.hint}
                            </span>
                          ) : null}
                        </span>
                        <span className="ft-twin-amount shrink-0 text-[11px] font-extrabold tabular-nums text-emerald-700 dark:text-emerald-300">
                          {formatCompactINR(item.amount)}
                        </span>
                      </li>
                    ))}
                </ul>
              </div>
              <div className="ft-twin-list-col min-w-0">
                <p className="mb-2 text-xs font-bold uppercase tracking-[0.12em] text-rose-700 dark:text-rose-400">
                  Liabilities ({data.liabilities.length})
                </p>
                <ul className="space-y-1.5">
                  {data.liabilities.length === 0 ? (
                    <li className="rounded-xl bg-rose-50/70 px-2.5 py-1.5 text-[12px] text-slate-500 dark:bg-rose-500/10 dark:text-zinc-400">
                      No liabilities on twin
                    </li>
                  ) : (
                    data.liabilities.slice(0, 5).map((item) => (
                      <li
                        key={item.id}
                        className="ft-twin-row flex w-full items-center justify-between gap-2 rounded-xl bg-rose-50/80 px-2.5 py-1.5 text-[11px] dark:bg-rose-500/10"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block font-semibold leading-snug text-slate-700 dark:text-zinc-200">{item.name}</span>
                          {item.emi_amount ? (
                            <span className="mt-0.5 block text-[10px] uppercase tracking-wide text-rose-700 dark:text-rose-300/60">
                              EMI {formatCompactINR(item.emi_amount)}
                            </span>
                          ) : null}
                        </span>
                        <span className="ft-twin-amount shrink-0 text-[11px] font-extrabold tabular-nums text-rose-600 dark:text-rose-300">
                          {formatCompactINR(item.outstanding_amount)}
                        </span>
                      </li>
                    ))
                  )}
                </ul>
              </div>
            </div>

            <div className="ft-twin-list-col min-w-0">
              <p className="mb-2 text-xs font-bold uppercase tracking-[0.12em] text-violet-700 dark:text-violet-300">
                Liquid accounts ({liquidAccounts.length})
              </p>
              <ul className="ft-twin-rows space-y-1.5">
                {liquidAccounts.map((account) => (
                  <li
                    key={account.id}
                    className="ft-twin-row flex w-full items-center justify-between gap-2 rounded-xl bg-violet-50/80 px-2.5 py-1.5 text-[12px] dark:bg-white/5"
                  >
                    <span className="min-w-0 truncate">
                      <span className="font-semibold text-slate-700 dark:text-zinc-200">{account.name}</span>
                      <span className="ml-1.5 text-[10px] uppercase tracking-wide text-slate-400 dark:text-zinc-500">
                        {account.account_type}
                      </span>
                    </span>
                    <span className={`shrink-0 font-extrabold tabular-nums ${moneyToneClass(account.current_balance)}`}>
                      {formatINR(account.current_balance)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="ft-twin-lists grid gap-3 sm:grid-cols-2">
              <div className="ft-twin-list-col min-w-0">
                <p className="mb-2 text-xs font-bold uppercase tracking-[0.12em] text-emerald-700 dark:text-emerald-400">Income sources</p>
                <ul className="ft-twin-rows space-y-1.5">
                  {data.income_sources.length === 0 ? (
                    <li className="ft-twin-row w-full rounded-xl bg-emerald-50/70 px-2.5 py-1.5 text-[12px] text-slate-500 dark:bg-emerald-500/10 dark:text-zinc-400">
                      No income sources
                    </li>
                  ) : (
                    data.income_sources.map((source) => (
                      <li
                        key={source.id}
                        className="ft-twin-row flex w-full items-center justify-between gap-2 rounded-xl bg-emerald-50/80 px-2.5 py-1.5 text-[12px] dark:bg-emerald-500/10"
                      >
                        <span className="min-w-0 flex-1 truncate font-semibold text-slate-700 dark:text-zinc-200">{source.name}</span>
                        <span className="shrink-0 font-extrabold tabular-nums text-emerald-700 dark:text-emerald-300">
                          {formatCompactINR(source.monthly_amount)}
                          <span className="ml-0.5 text-[10px] font-semibold opacity-70">/mo</span>
                        </span>
                      </li>
                    ))
                  )}
                </ul>
              </div>
              <div className="ft-twin-list-col min-w-0">
                <p className="mb-2 text-xs font-bold uppercase tracking-[0.12em] text-rose-700 dark:text-rose-400">
                  Next bills ({data.upcoming_bills.length})
                </p>
                <ul className="ft-twin-rows space-y-1.5">
                  {data.upcoming_bills.length === 0 ? (
                    <li className="ft-twin-row w-full rounded-xl bg-rose-50/70 px-2.5 py-1.5 text-[12px] text-slate-500 dark:bg-rose-500/10 dark:text-zinc-400">
                      No upcoming bills
                    </li>
                  ) : (
                    data.upcoming_bills.slice(0, 4).map((bill) => (
                      <li
                        key={bill.id}
                        className="ft-twin-row flex w-full items-center justify-between gap-2 rounded-xl bg-rose-50/80 px-2.5 py-1.5 text-[12px] dark:bg-rose-500/10"
                      >
                        <span className="min-w-0 flex-1 truncate">
                          <span className="font-semibold text-slate-700 dark:text-zinc-200">{bill.name}</span>
                          {bill.next_date ? (
                            <span className="ml-1.5 text-[10px] uppercase tracking-wide text-rose-700 dark:text-rose-300/60">
                              {bill.next_date}
                            </span>
                          ) : null}
                        </span>
                        <span className="shrink-0 font-extrabold tabular-nums text-rose-600 dark:text-rose-300">
                          {formatCompactINR(bill.expected_amount)}
                        </span>
                      </li>
                    ))
                  )}
                </ul>
              </div>
            </div>

            <div className="ft-twin-lists grid gap-2 sm:grid-cols-2">
              <div className="ft-twin-stat w-full rounded-2xl bg-violet-50/80 p-3 dark:bg-white/5">
                <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-violet-600 dark:text-violet-300">Period cash</p>
                <p className={`mt-1 text-sm font-extrabold tabular-nums ${moneyToneClass(data.kpis.net_cash_flow)}`}>
                  {formatINR(data.kpis.net_cash_flow)}
                </p>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-zinc-400">
                  In {formatCompactINR(data.kpis.income)} · Out {formatCompactINR(data.kpis.expenses)}
                </p>
              </div>
              <div className="ft-twin-stat w-full rounded-2xl bg-violet-50/80 p-3 dark:bg-white/5">
                <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-violet-600 dark:text-violet-300">Budget left</p>
                <p className="mt-1 text-sm font-extrabold tabular-nums text-slate-800 dark:text-zinc-100">
                  {formatINR(Math.max(0, budgetLimitTotal - budgetSpentTotal))}
                </p>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-zinc-400">
                  Used {formatCompactINR(budgetSpentTotal)} of {formatCompactINR(budgetLimitTotal || null)}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="ft-inner-panel flex w-full flex-col rounded-[22px] bg-white/70 p-5 ring-1 ring-violet-100/80 backdrop-blur-sm dark:bg-white/[0.04] dark:ring-white/10">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-emerald-600 dark:text-emerald-400">Financial health</p>
              <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">Twin flags only — not a bureau score.</p>
            </div>
            <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
              {savings}
            </span>
          </div>
        <HealthRing score={data.health.score} label={data.health.label} />
          <ul className="ft-health-flags mt-1 space-y-2 text-sm">
          {data.health.flags.map((flag) => (
              <li key={flag.label} className="flex items-center gap-2 text-slate-600 dark:text-zinc-300">
                <span className={`h-2 w-2 shrink-0 rounded-full ${flag.ok ? "bg-emerald-500" : "bg-amber-400"}`} />
              {flag.label}
            </li>
          ))}
        </ul>

          <div className="mt-4 grid grid-cols-2 gap-2">
            <Pulse label="Flags ok" value={`${flagsOk}/${data.health.flags.length}`} tone="emerald" />
            <Pulse label="Needs review" value={String(flagsWatch)} tone={flagsWatch ? "rose" : "emerald"} />
            <Pulse
              label="Runway"
              value={data.kpis.runway_months ? `${data.kpis.runway_months} mo` : "n/a"}
              tone="violet"
            />
            <Pulse label="Liquid" value={formatCompactINR(data.kpis.liquid_savings)} tone="violet" />
            <Pulse label="Anomalies" value={String(data.anomalies.length)} tone={data.anomalies.length ? "rose" : "emerald"} />
            <Pulse label="Bills due" value={formatCompactINR(billTotal)} tone="rose" />
      </div>

          <div className="mt-3 flex flex-col gap-3">
            <div className="rounded-2xl bg-violet-50/80 p-3 dark:bg-white/5">
              <div className="mb-2 flex items-center justify-between">
                <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-violet-600 dark:text-violet-300">Budget check</p>
                <span className="text-[11px] font-semibold text-slate-500 dark:text-zinc-400">
                  {formatCompactINR(budgetSpentTotal)} / {formatCompactINR(budgetLimitTotal || null)}
                </span>
    </div>
              <ul className="space-y-2">
                {budgetCategories.length === 0 ? (
                  <li className="text-[12px] text-slate-500 dark:text-zinc-400">No budgets on twin.</li>
                ) : (
                  budgetCategories.slice(0, 4).map((item) => (
                    <li key={item.name}>
                      <div className="flex justify-between text-[11px]">
                        <span className="truncate font-semibold text-slate-700 dark:text-zinc-200">{item.name}</span>
                        <span className="tabular-nums text-slate-500 dark:text-zinc-400">{Math.round(item.progress)}%</span>
      </div>
                      <div className="mt-1 h-1.5 rounded-full bg-violet-100 dark:bg-violet-500/15">
                        <div
                          className="h-1.5 rounded-full"
                          style={{ width: `${Math.min(item.progress, 100)}%`, background: item.color || "#7c3aed" }}
                        />
      </div>
                    </li>
                  ))
                )}
              </ul>
    </div>

            {data.anomalies[0] || data.insights[0] ? (
              <div className="rounded-2xl bg-amber-50/80 p-3 dark:bg-amber-500/10">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-amber-700 dark:text-amber-300">
                    {data.anomalies[0] ? "Watch item" : "Insight"}
                  </p>
                  {data.anomalies[0]?.severity ? (
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-800 dark:bg-amber-500/20 dark:text-amber-200">
                      {data.anomalies[0].severity}
                    </span>
                  ) : null}
        </div>
                <p className="mt-1 text-sm font-semibold text-slate-800 dark:text-zinc-100">
                  {data.anomalies[0]?.title ?? data.insights[0]?.title}
                </p>
                <p className="mt-0.5 text-[12px] leading-snug text-slate-500 dark:text-zinc-400">
                  {data.anomalies[0]?.explanation ?? data.insights[0]?.body}
                </p>
                {data.anomalies[0]?.actual_amount ? (
                  <p className="mt-2 text-sm font-extrabold tabular-nums text-rose-600 dark:text-rose-300">
                    {formatINR(data.anomalies[0].actual_amount)}
                  </p>
                ) : null}
                {data.insights[1] ? (
                  <div className="mt-3 border-t border-amber-200/60 pt-2 dark:border-amber-500/20">
                    <p className="text-[11px] font-semibold text-slate-700 dark:text-zinc-200">{data.insights[1].title}</p>
                    <p className="mt-0.5 text-[11px] leading-snug text-slate-500 dark:text-zinc-400">{data.insights[1].body}</p>
                  </div>
                ) : null}
              </div>
            ) : null}

            <div className="space-y-2 border-t border-violet-100/80 pt-3 dark:border-white/10">
              <p className="text-xs font-bold uppercase tracking-[0.12em] text-slate-500 dark:text-zinc-400">Goal progress</p>
              {data.goals.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-zinc-400">No goals on this twin yet.</p>
              ) : (
                data.goals.map((goal) => (
                  <div key={goal.id}>
                    <div className="flex justify-between text-[12px]">
                      <span className="truncate font-semibold text-slate-700 dark:text-zinc-200">{goal.name}</span>
                      <span className="font-bold text-violet-700 dark:text-violet-300">{goal.progress}%</span>
                    </div>
                    <div className="mt-1 h-1.5 rounded-full bg-violet-100 dark:bg-violet-500/15">
                      <div className="h-1.5 rounded-full bg-violet-600" style={{ width: `${Math.min(goal.progress, 100)}%` }} />
                    </div>
                    <p className="mt-0.5 text-[10px] text-slate-400 dark:text-zinc-500">
                      {formatINR(goal.current_amount)} of {formatINR(goal.target_amount)}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
  );
}
