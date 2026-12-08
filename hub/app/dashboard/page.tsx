"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  CalendarClock,
  Landmark,
  Lightbulb,
  PiggyBank,
  Scale,
  Shield,
  Sparkles,
  Target,
  TriangleAlert,
  Wallet,
} from "lucide-react";
import { CashflowBars } from "@/components/charts/cashflow-bars";
import { HealthRing } from "@/components/charts/health-ring";
import { Sparkline } from "@/components/charts/sparkline";
import { SpendDonut } from "@/components/charts/spend-donut";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import { ProvenanceBanner } from "@/components/ui/provenance-banner";
import { api, type OverviewResponse, type Txn } from "@/lib/api";
import { formatCompactINR, formatINR, moneyToneClass } from "@/lib/money";
import { useOverview } from "@/hooks/use-overview";
import { useAuth } from "@/lib/auth";

type ActivityTab = "transactions" | "bills" | "budgets" | "anomalies";

export default function OverviewPage() {
  const [range, setRange] = useState<{ start: string; end: string } | null>(null);
  const [activityTab, setActivityTab] = useState<ActivityTab>("transactions");
  const { user } = useAuth();
  const firstName = user?.full_name.split(" ")[0] || "Priya";
  useQuery({ queryKey: ["seed"], queryFn: () => api.seed(), staleTime: Infinity });
  const { data, isPending, isFetching, error } = useOverview("auto", range); 

  const txns = useQuery({
    queryKey: ["overview-txns", data?.period.start ?? null, data?.period.end ?? null],
    queryFn: () =>
      api.transactions("custom", {
        start: data!.period.start,
        end: data!.period.end,
      }),
    enabled: Boolean(data?.period.start && data?.period.end),
  });

  const incomeSeries = useMemo(
    () => (data?.cashflow_trend ?? []).map((point) => Number(point.income)),
    [data],
  );
  const expenseSeries = useMemo(
    () => (data?.cashflow_trend ?? []).map((point) => Number(point.expenses)),
    [data],
  );
  const netSeries = useMemo(
    () => incomeSeries.map((income, index) => income - (expenseSeries[index] ?? 0)),
    [incomeSeries, expenseSeries],
  );
  const rateSeries = useMemo(
    () => incomeSeries.map((income, index) => (income ? ((income - (expenseSeries[index] ?? 0)) / income) * 100 : 0)),
    [incomeSeries, expenseSeries],
  );
 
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
  const greeting = timeGreeting();
  const budgetCategories = data.budgets.flatMap((budget) => budget.categories);
  const ledgerRows = (txns.data?.items?.length ? txns.data.items : data.recent_transactions).slice(0, 12);
  const billTotal = data.upcoming_bills.reduce((sum, bill) => sum + Number(bill.expected_amount || 0), 0);
  const liquidAccounts = data.accounts.filter((account) => account.is_liquid);
  const netFlow = Number(data.kpis.net_cash_flow);
  const flagsOk = data.health.flags.filter((flag) => flag.ok).length;
  const flagsWatch = data.health.flags.length - flagsOk;
  const categoryRows = buildCategoryRows(data.spending_by_category, budgetCategories);
  const budgetLimitTotal = budgetCategories.reduce((sum, item) => sum + Number(item.limit || 0), 0);
  const budgetSpentTotal = budgetCategories.reduce((sum, item) => sum + Number(item.spent || 0), 0);

  return (
    <div className="space-y-3">
      <section className="ft-app-panel ft-overview-shell relative overflow-hidden rounded-[28px] border border-violet-100/80 bg-[linear-gradient(135deg,#faf8ff_0%,#ffffff_42%,#f3f7ff_100%)] p-5 shadow-[var(--ft-shadow)] dark:border-white/10 dark:bg-[linear-gradient(135deg,#16141f_0%,#111113_45%,#121820_100%)] sm:p-6">
        <div aria-hidden className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-violet-400/20 blur-3xl dark:bg-violet-500/20" />
        <div aria-hidden className="pointer-events-none absolute -bottom-24 left-1/3 h-48 w-48 rounded-full bg-fuchsia-300/15 blur-3xl dark:bg-sky-500/10" />

        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-xl">
            <div className="ft-twin-chips flex flex-wrap items-center gap-2">
              <span className="ft-chip">Live twin</span>
              <span className="rounded-full bg-white/80 px-3 py-1 text-xs font-semibold text-slate-500 ring-1 ring-violet-100 dark:bg-white/5 dark:text-zinc-400 dark:ring-white/10">
                As of {data.as_of}
              </span>
              <span className="rounded-full bg-white/80 px-3 py-1 text-xs font-semibold text-slate-500 ring-1 ring-violet-100 dark:bg-white/5 dark:text-zinc-400 dark:ring-white/10">
                {data.accounts.length} accounts · {ledgerRows.length} ledger rows
              </span>
            </div>
            <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900 dark:text-zinc-50 sm:text-4xl">
              {greeting}, {firstName}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-500 dark:text-zinc-400">
              Snapshot for <span className="font-semibold text-violet-700 dark:text-violet-300">{data.period.label}</span>
              {" — "}every figure below comes from your twin ledger.
            </p>
        </div>
        <DateRangePicker
          label={data.period.label}
          applied={{ start: data.period.start, end: data.period.end }}
          busy={isFetching && Boolean(range)}
          onSubmit={setRange}
        />
      </div>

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
                              <span className="mt-0.5 block text-[10px] uppercase tracking-wide text-emerald-700/60 dark:text-emerald-300/60">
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
                              <span className="mt-0.5 block text-[10px] uppercase tracking-wide text-rose-700/60 dark:text-rose-300/60">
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
                              <span className="ml-1.5 text-[10px] uppercase tracking-wide text-rose-700/60 dark:text-rose-300/60">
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

        <div className="ft-mini-stats relative mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <MiniStat
              label="Income"
              value={formatINR(data.kpis.income)}
              hint={changeHint(data.kpis.income_change_pct)}
              series={incomeSeries}
              color="#059669"
              details={[
                { label: "Sources", value: String(data.income_sources.length) },
                { label: "Avg / mo", value: formatCompactINR(seriesAvg(incomeSeries)) },
                { label: "Peak", value: formatCompactINR(seriesPeak(incomeSeries)) },
                {
                  label: "Top source",
                  value: data.income_sources[0] ? formatCompactINR(data.income_sources[0].monthly_amount) : "—",
                },
              ]}
              footnote={
                data.income_sources[0]
                  ? `${data.income_sources[0].name} · ${data.income_sources[0].provenance}`
                  : "No income sources on twin"
              }
            />
            <MiniStat
              label="Expenses"
              value={formatINR(data.kpis.expenses)}
              hint={changeHint(data.kpis.expense_change_pct)}
              series={expenseSeries}
              color="#e11d48"
              details={[
                { label: "Categories", value: String(Math.max(data.spending_by_category.length, categoryRows.length)) },
                { label: "Avg / mo", value: formatCompactINR(seriesAvg(expenseSeries)) },
                { label: "Peak", value: formatCompactINR(seriesPeak(expenseSeries)) },
                {
                  label: "Top category",
                  value: data.spending_by_category[0]
                    ? formatCompactINR(data.spending_by_category[0].amount)
                    : formatCompactINR(data.kpis.expenses),
                },
              ]}
              footnote={
                data.spending_by_category[0]
                  ? `${data.spending_by_category[0].name} leads this period`
                  : `${ledgerRows.length} ledger rows in view`
              }
            />
            <MiniStat
              label="Net cash flow"
              value={formatINR(data.kpis.net_cash_flow)}
              hint={netFlow >= 0 ? "surplus this period" : "deficit this period"}
              series={netSeries}
              color="#7c3aed"
              details={[
                { label: "Income", value: formatCompactINR(data.kpis.income) },
                { label: "Expenses", value: formatCompactINR(data.kpis.expenses) },
                { label: "Avg net", value: formatCompactINR(seriesAvg(netSeries)) },
                { label: "Best month", value: formatCompactINR(seriesPeak(netSeries)) },
              ]}
              footnote={`Runway ${data.kpis.runway_months ? `${data.kpis.runway_months} mo` : "n/a"} · liquid ${formatCompactINR(data.kpis.liquid_savings)}`}
            />
            <MiniStat
              label="Savings rate"
              value={savings}
              hint="of income kept"
              series={rateSeries}
              color="#d97706"
              details={[
                { label: "Goals", value: String(data.goals.length) },
                { label: "Budgets", value: String(budgetCategories.length) },
                { label: "Avg rate", value: `${seriesAvg(rateSeries).toFixed(0)}%` },
                { label: "Best rate", value: `${seriesPeak(rateSeries).toFixed(0)}%` },
              ]}
              footnote={
                data.goals[0]
                  ? `${data.goals[0].name} at ${data.goals[0].progress}%`
                  : "Track goals in Finances to lift savings"
              }
            />
        </div>
      </section>

      <ProvenanceBanner provenance={data.provenance} limitations={data.data_limitations} />

      <div className="ft-summary-tiles grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryTile tone={0} icon={Wallet} label="Period income" value={formatINR(data.kpis.income)} hint={`${data.income_sources.length} sources`} href="/dashboard/finances" />
        <SummaryTile tone={1} icon={CalendarClock} label="Upcoming bills" value={formatINR(billTotal)} hint={`${data.upcoming_bills.length} on calendar`} href="/dashboard/finances" />
        <SummaryTile tone={2} icon={Target} label="Goals in progress" value={String(data.goals.length)} hint={data.goals[0] ? `${data.goals[0].progress}% on ${data.goals[0].name}` : "none yet"} href="/dashboard/finances" />
        <SummaryTile tone={3} icon={TriangleAlert} label="Anomalies" value={String(data.anomalies.length)} hint={data.anomalies[0]?.title ?? "all clear"} href="/dashboard/intelligence" />
      </div>

      <div className="ft-trend-spend-grid grid items-stretch gap-3 xl:grid-cols-[1.25fr_1fr_0.95fr]">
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
              <p className="mt-0.5 truncate text-[11px] text-emerald-700/80 dark:text-emerald-300/80">
                Avg {formatCompactINR(seriesAvg(incomeSeries))} / mo
              </p>
            </div>
            <div className="ft-trend-kpi min-w-0 overflow-hidden rounded-2xl bg-rose-50/80 px-2 py-2 dark:bg-rose-500/10">
              <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-rose-700 dark:text-rose-300">Trend expenses</p>
              <p className="mt-0.5 truncate text-sm font-extrabold tabular-nums text-rose-800 dark:text-rose-200">
                {formatINR(expenseSeries.reduce((sum, value) => sum + value, 0))}
              </p>
              <p className="mt-0.5 truncate text-[11px] text-rose-700/80 dark:text-rose-300/80">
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
      </div>

      <div className="grid items-start gap-3 xl:grid-cols-[1.45fr_.9fr]">
        <div className="ft-card ft-activity-card overflow-hidden">
          <div className="ft-activity-tabs flex flex-wrap items-center gap-2 border-b border-violet-50 px-4 py-3 dark:border-white/5">
            {(
              [
                ["transactions", "Ledger", ledgerRows.length],
                ["bills", "Bills", data.upcoming_bills.length],
                ["budgets", "Budgets", budgetCategories.length],
                ["anomalies", "Anomalies", data.anomalies.length],
              ] as const
            ).map(([key, label, count]) => (
              <button
                key={key}
                type="button"
                onClick={() => setActivityTab(key)}
                className={`ft-activity-tab inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold transition ${
                  activityTab === key
                    ? "is-active bg-violet-600 text-white"
                    : "text-slate-500 hover:bg-violet-50 dark:text-zinc-400 dark:hover:bg-white/5"
                }`}
              >
                {label}
                <span
                  className={`rounded-full px-1.5 text-[10px] font-bold ${
                    activityTab === key ? "bg-white/20 text-white" : "bg-violet-100 text-violet-700 dark:bg-white/10 dark:text-violet-300"
                  }`}
                >
                  {count}
                </span>
              </button>
            ))}
            <Link
              href="/dashboard/finances"
              className="ft-activity-finances ml-auto inline-flex items-center gap-1 text-xs font-semibold text-violet-600 hover:text-violet-700 dark:text-violet-400"
            >
              Open Finances <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {activityTab === "transactions" ? <LedgerTable rows={ledgerRows} loading={txns.isPending && !txns.data} /> : null}
          {activityTab === "bills" ? <BillsList bills={data.upcoming_bills} /> : null}
          {activityTab === "budgets" ? <BudgetsList categories={budgetCategories} /> : null}
          {activityTab === "anomalies" ? <AnomaliesList anomalies={data.anomalies} /> : null}

          <div className="grid gap-3 border-t border-violet-50 p-3 dark:border-white/5 md:grid-cols-2">
            <div className="flex flex-col rounded-2xl bg-violet-50/40 p-3 dark:bg-white/[0.03]">
              <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-800 dark:text-zinc-100">
                <Wallet className="h-4 w-4 text-emerald-600" /> Income sources
              </h3>
              <ul className="space-y-2">
                {data.income_sources.length === 0 ? (
                  <li className="rounded-2xl bg-white/80 px-3 py-3 text-sm text-slate-500 dark:bg-white/5 dark:text-zinc-400">
                    No income sources on the twin.
                  </li>
                ) : (
                  data.income_sources.map((source) => (
                    <li
                      key={source.id}
                      className="flex items-center justify-between gap-3 rounded-2xl bg-emerald-50/90 px-3 py-2.5 dark:bg-emerald-500/10"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-semibold text-slate-800 dark:text-zinc-100">{source.name}</p>
                        <p className="text-[10px] font-medium uppercase tracking-wide text-emerald-700/70 dark:text-emerald-300/70">
                          {source.provenance}
                        </p>
                      </div>
                      <span className="shrink-0 text-sm font-extrabold tabular-nums text-emerald-700 dark:text-emerald-300">
                        {formatINR(source.monthly_amount)}
                        <span className="ml-1 text-[10px] font-semibold opacity-70">/mo</span>
                      </span>
                    </li>
                  ))
                )}
                <li className="rounded-2xl bg-white/80 px-3 py-2.5 dark:bg-white/5">
                  <div className="flex items-center justify-between gap-2 text-[12px]">
                    <span className="font-semibold text-slate-600 dark:text-zinc-300">Period income</span>
                    <span className="font-extrabold tabular-nums text-emerald-700 dark:text-emerald-300">
                      {formatINR(data.kpis.income)}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-zinc-400">
                    From ledger for {data.period.label}
                    {changeHint(data.kpis.income_change_pct) ? ` · ${changeHint(data.kpis.income_change_pct)}` : ""}
                  </p>
                </li>
                {data.spending_by_category.slice(0, 2).map((cat) => (
                  <li key={cat.name} className="rounded-2xl bg-white/80 px-3 py-2.5 dark:bg-white/5">
                    <div className="flex items-center justify-between gap-2 text-[12px]">
                      <span className="truncate font-semibold text-slate-600 dark:text-zinc-300">Top spend · {cat.name}</span>
                      <span className="shrink-0 font-extrabold tabular-nums text-slate-800 dark:text-zinc-100">
                        {formatINR(cat.amount)}
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 rounded-full bg-violet-100 dark:bg-violet-500/15">
                      <div
                        className="h-1.5 rounded-full"
                        style={{ width: `${Math.min(Math.max(cat.share, 4), 100)}%`, background: cat.color || "#7c3aed" }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex flex-col rounded-2xl bg-violet-50/40 p-3 dark:bg-white/[0.03]">
              <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-800 dark:text-zinc-100">
                <PiggyBank className="h-4 w-4 text-violet-600" /> Budget pulse
              </h3>
              <ul className="space-y-3">
                {budgetCategories.length === 0 ? (
                  <li className="rounded-2xl bg-white/80 px-3 py-3 text-sm text-slate-500 dark:bg-white/5 dark:text-zinc-400">
                    No budgets configured yet.
                  </li>
                ) : (
                  budgetCategories.map((item) => (
                    <li key={item.name}>
                      <div className="flex items-center justify-between gap-2 text-sm">
                        <span className="truncate font-semibold text-slate-700 dark:text-zinc-200">{item.name}</span>
                        <span className="shrink-0 tabular-nums text-slate-500 dark:text-zinc-400">
                          {formatINR(item.spent)} / {formatINR(item.limit)}
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 rounded-full bg-violet-100 dark:bg-violet-500/15">
                        <div
                          className="h-2 rounded-full"
                          style={{ width: `${Math.min(item.progress, 100)}%`, background: item.color || "#7c3aed" }}
                        />
                      </div>
                      <p className="mt-1 text-right text-[11px] font-semibold text-slate-400 dark:text-zinc-500">
                        {Math.round(item.progress)}% used · {formatINR(Math.max(0, Number(item.limit) - Number(item.spent)))} left
                      </p>
                    </li>
                  ))
                )}
              </ul>
            </div>

            <div className="flex flex-col rounded-2xl bg-violet-50/40 p-3 dark:bg-white/[0.03]">
              <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-800 dark:text-zinc-100">
                <CalendarClock className="h-4 w-4 text-rose-500" /> Next bills
              </h3>
              <ul className="space-y-2">
                {data.upcoming_bills.length === 0 ? (
                  <li className="rounded-2xl bg-white/80 px-3 py-3 text-sm text-slate-500 dark:bg-white/5 dark:text-zinc-400">
                    No upcoming bills.
                  </li>
                ) : (
                  data.upcoming_bills.slice(0, 5).map((bill) => (
                    <li
                      key={bill.id}
                      className="flex items-center justify-between gap-3 rounded-2xl bg-white/80 px-3 py-2.5 dark:bg-white/5"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-semibold text-slate-800 dark:text-zinc-100">{bill.name}</p>
                        <p className="text-[10px] font-medium uppercase tracking-wide text-slate-400 dark:text-zinc-500">
                          {bill.frequency}
                          {bill.next_date ? ` · ${bill.next_date}` : ""}
                        </p>
                      </div>
                      <span className="shrink-0 text-sm font-extrabold tabular-nums text-rose-600 dark:text-rose-300">
                        {formatINR(bill.expected_amount)}
                      </span>
                    </li>
                  ))
                )}
                <li className="rounded-2xl bg-rose-50/80 px-3 py-2.5 dark:bg-rose-500/10">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="font-semibold text-rose-800 dark:text-rose-200">Calendar total</span>
                    <span className="font-extrabold tabular-nums text-rose-700 dark:text-rose-300">{formatINR(billTotal)}</span>
                  </div>
                </li>
              </ul>
            </div>

            <div className="flex flex-col rounded-2xl bg-violet-50/40 p-3 dark:bg-white/[0.03]">
              <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-800 dark:text-zinc-100">
                <Target className="h-4 w-4 text-violet-600" /> Goals & accounts
              </h3>
              <ul className="mb-3 space-y-2">
                {data.goals.length === 0 ? (
                  <li className="rounded-2xl bg-white/80 px-3 py-2.5 text-sm text-slate-500 dark:bg-white/5 dark:text-zinc-400">
                    No goals yet.
                  </li>
                ) : (
                  data.goals.slice(0, 3).map((goal) => (
                    <li key={goal.id} className="rounded-2xl bg-white/80 px-3 py-2.5 dark:bg-white/5">
                      <div className="flex items-center justify-between gap-2 text-[12px]">
                        <span className="truncate font-semibold text-slate-700 dark:text-zinc-200">{goal.name}</span>
                        <span className="font-bold text-violet-700 dark:text-violet-300">{goal.progress}%</span>
                      </div>
                      <div className="mt-1.5 h-1.5 rounded-full bg-violet-100 dark:bg-violet-500/15">
                        <div className="h-1.5 rounded-full bg-violet-600" style={{ width: `${Math.min(goal.progress, 100)}%` }} />
                      </div>
                      <p className="mt-1 text-[11px] text-slate-500 dark:text-zinc-400">
                        {formatINR(goal.current_amount)} of {formatINR(goal.target_amount)}
                      </p>
                    </li>
                  ))
                )}
              </ul>
              <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400 dark:text-zinc-500">Liquid accounts</p>
              <ul className="space-y-2">
                {liquidAccounts.slice(0, 3).map((account) => (
                  <li
                    key={account.id}
                    className="flex items-center justify-between gap-2 rounded-2xl bg-white/80 px-3 py-2 dark:bg-white/5"
                  >
                    <span className="truncate text-[12px] font-semibold text-slate-700 dark:text-zinc-200">{account.name}</span>
                    <span className={`shrink-0 text-[12px] font-extrabold tabular-nums ${moneyToneClass(account.current_balance)}`}>
                      {formatINR(account.current_balance)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        <div className="space-y-3">
          <div className="ft-card p-5">
            <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 font-bold">
              <Sparkles className="h-4 w-4 text-violet-600 dark:text-violet-400" /> AI Insights
            </h2>
              <Link href="/dashboard/intelligence" className="text-xs font-semibold text-violet-600 dark:text-violet-400">
                Ask twin →
              </Link>
            </div>
            <ul className="mt-3 space-y-3 text-sm">
              {data.insights.length === 0 ? (
                <li className="rounded-2xl bg-violet-50 p-3 text-slate-500 dark:bg-white/5 dark:text-zinc-400">
                  No narrative insights for this period.
                </li>
              ) : (
                data.insights.map((insight) => (
                  <li key={insight.title} className="rounded-2xl bg-violet-50 p-3 dark:bg-white/5">
                    <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-violet-500 dark:text-violet-300">
                      {insight.kind || "insight"}
                    </p>
                    <p className="mt-1 font-semibold text-slate-800 dark:text-zinc-100">{insight.title}</p>
                    <p className="mt-0.5 text-slate-500 dark:text-zinc-400">{insight.body}</p>
                  </li>
                ))
              )}
            </ul>
          </div>

          <div className="ft-card p-5">
            <h2 className="flex items-center gap-2 font-bold">
              <TriangleAlert className="h-4 w-4 text-amber-500" /> Anomaly alerts
            </h2>
            {data.anomalies.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500 dark:text-zinc-400">No anomalies flagged in this period.</p>
            ) : (
              <ul className="mt-3 space-y-3">
            {data.anomalies.map((item) => (
                  <li key={item.id} className="rounded-2xl bg-amber-50/80 p-3 dark:bg-amber-500/10">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold text-slate-800 dark:text-zinc-100">{item.title}</p>
                      <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-800 dark:bg-amber-500/20 dark:text-amber-200">
                        {item.severity}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">{item.explanation}</p>
                    {item.actual_amount ? (
                      <p className="mt-2 text-sm font-extrabold tabular-nums text-rose-600 dark:text-rose-300">
                        {formatINR(item.actual_amount)}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="ft-card p-5">
            <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 font-bold">
              <Shield className="h-4 w-4 text-emerald-600" /> Goals
            </h2>
              <Link href="/dashboard/finances" className="text-xs font-semibold text-violet-600 dark:text-violet-400">
                Manage →
              </Link>
            </div>
            {data.goals.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500 dark:text-zinc-400">No goals on this twin yet.</p>
            ) : (
              data.goals.map((goal) => {
                const remaining = Math.max(0, Number(goal.target_amount) - Number(goal.current_amount));
                return (
              <div key={goal.id} className="mt-3">
                <div className="flex justify-between text-sm">
                      <span className="font-semibold text-slate-700 dark:text-zinc-200">{goal.name}</span>
                      <span className="font-bold text-violet-700 dark:text-violet-300">{goal.progress}%</span>
                </div>
                <div className="mt-1 h-2 rounded-full bg-violet-100 dark:bg-violet-500/15">
                  <div className="h-2 rounded-full bg-violet-600" style={{ width: `${Math.min(goal.progress, 100)}%` }} />
                </div>
                    <div className="mt-1 flex justify-between text-[11px] text-slate-500 dark:text-zinc-400">
                      <span>
                  {formatINR(goal.current_amount)} of {formatINR(goal.target_amount)}
                      </span>
                      <span>{formatINR(remaining)} left</span>
              </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      <div className="grid gap-3 xl:grid-cols-2">
        <section className="ft-card p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-bold">
              <Landmark className="h-4 w-4 text-emerald-600" /> Assets
            </h2>
            <span className="text-sm font-extrabold tabular-nums text-emerald-700 dark:text-emerald-300">
              {formatINR(data.kpis.total_assets)}
            </span>
          </div>
          <ul className="space-y-2">
            {data.assets.length === 0 ? (
              <li className="text-sm text-slate-500 dark:text-zinc-400">No assets recorded.</li>
            ) : (
              data.assets.slice(0, 8).map((asset) => (
                <li key={asset.id} className="flex items-center justify-between gap-3 rounded-2xl bg-emerald-50/70 px-3 py-2.5 dark:bg-emerald-500/10">
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-semibold text-slate-800 dark:text-zinc-100">{asset.name}</p>
                    <p className="text-[10px] font-medium uppercase tracking-wide text-emerald-700/70 dark:text-emerald-300/70">
                      {asset.asset_type} · {asset.provenance}
                    </p>
                  </div>
                  <span className="shrink-0 text-sm font-extrabold tabular-nums text-emerald-700 dark:text-emerald-300">
                    {formatINR(asset.current_value)}
                  </span>
                </li>
              ))
            )}
          </ul>
        </section>

        <section className="ft-card p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-bold">
              <Scale className="h-4 w-4 text-rose-600" /> Liabilities
            </h2>
            <span className="text-sm font-extrabold tabular-nums text-rose-600 dark:text-rose-300">
              {formatINR(data.kpis.total_liabilities)}
            </span>
          </div>
          <ul className="space-y-2">
            {data.liabilities.length === 0 ? (
              <li className="text-sm text-slate-500 dark:text-zinc-400">No liabilities recorded.</li>
            ) : (
              data.liabilities.slice(0, 8).map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-3 rounded-2xl bg-rose-50/70 px-3 py-2.5 dark:bg-rose-500/10">
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-semibold text-slate-800 dark:text-zinc-100">{item.name}</p>
                    <p className="text-[10px] font-medium uppercase tracking-wide text-rose-700/70 dark:text-rose-300/70">
                      {item.liability_type}
                      {item.emi_amount ? ` · EMI ${formatINR(item.emi_amount)}` : ""}
                    </p>
                  </div>
                  <span className="shrink-0 text-sm font-extrabold tabular-nums text-rose-600 dark:text-rose-300">
                    {formatINR(item.outstanding_amount)}
                  </span>
                </li>
              ))
            )}
          </ul>
        </section>
      </div>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <section className="ft-card p-5">
          <h2 className="text-base font-extrabold tracking-tight text-violet-700 dark:text-violet-300">Linked accounts</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
            {liquidAccounts.length} liquid of {data.accounts.length} total
          </p>
          <ul className="mt-3 space-y-2">
            {data.accounts.slice(0, 6).map((account) => (
              <li key={account.id} className="flex items-center justify-between gap-2 rounded-2xl bg-violet-50/90 px-3 py-2 dark:bg-white/5">
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-semibold text-slate-800 dark:text-zinc-100">{account.name}</p>
                  <p className="text-[10px] uppercase tracking-wide text-slate-400 dark:text-zinc-500">
                    {account.account_type}
                    {account.is_liquid ? " · liquid" : ""}
                  </p>
                </div>
                <span className={`shrink-0 text-sm font-extrabold tabular-nums ${moneyToneClass(account.current_balance)}`}>
                  {formatINR(account.current_balance)}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className="ft-card p-5">
          <h2 className="text-base font-extrabold tracking-tight text-violet-700 dark:text-violet-300">Upcoming bills</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">{formatINR(billTotal)} due on calendar</p>
          <ul className="mt-3 space-y-2">
            {data.upcoming_bills.length === 0 ? (
              <li className="text-sm text-slate-500 dark:text-zinc-400">No upcoming bills.</li>
            ) : (
              data.upcoming_bills.slice(0, 6).map((bill) => (
                <li key={bill.id} className="flex items-center justify-between gap-2 rounded-2xl bg-violet-50/90 px-3 py-2 dark:bg-white/5">
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-semibold text-slate-800 dark:text-zinc-100">{bill.name}</p>
                    <p className="text-[10px] uppercase tracking-wide text-violet-500/80 dark:text-violet-300/70">
                      {bill.frequency}
                      {bill.next_date ? ` · ${bill.next_date}` : ""}
                    </p>
                  </div>
                  <span className="shrink-0 text-sm font-extrabold tabular-nums text-rose-600 dark:text-rose-300">
                    {formatINR(bill.expected_amount)}
                  </span>
                </li>
              ))
            )}
          </ul>
        </section>

        <section className="ft-card p-5">
          <h2 className="text-base font-extrabold tracking-tight text-violet-700 dark:text-violet-300">Financial DNA</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">Timestamped twin as of {data.as_of}</p>
          <dl className="mt-3 grid grid-cols-2 gap-2">
            <Stat label="Assets" value={data.kpis.total_assets} />
            <Stat label="Liabilities" value={data.kpis.total_liabilities} />
            <Stat label="Liquid savings" value={data.kpis.liquid_savings} />
            <Stat label="Runway" value={data.kpis.runway_months ? `${data.kpis.runway_months} months` : "n/a"} />
            <Stat label="Savings rate" value={savings} />
            <Stat label="Net flow" value={data.kpis.net_cash_flow} />
          </dl>
        </section>

        <section className="ft-card ft-jump-card p-5">
          <h2 className="ft-jump-title mb-3 text-base font-extrabold tracking-tight text-violet-700 dark:text-violet-300">Jump anywhere</h2>
          <div className="ft-jump-list space-y-2">
            {(
              [
                ["/dashboard/finances", Landmark, "Finances", "Ledger, budgets, import"],
                ["/dashboard/intelligence", Lightbulb, "Intelligence", "Ask the twin questions"],
                ["/dashboard/simulations", Sparkles, "Simulations", "Stress-test cash flow"],
              ] as const
            ).map(([href, Icon, title, body]) => (
              <Link
                key={href}
                href={href}
                className="ft-jump-link flex w-full items-center gap-3 rounded-2xl px-2 py-2.5 transition hover:bg-violet-50 dark:hover:bg-white/5"
              >
                <span className="ft-jump-icon grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-violet-100 text-violet-600 dark:bg-violet-500/15 dark:text-violet-400">
                  <Icon className="h-4 w-4" />
                </span>
                <span className="ft-jump-copy min-w-0 flex-1">
                  <span className="block truncate text-sm font-bold text-slate-800 dark:text-zinc-100">{title}</span>
                  <span className="block truncate text-xs text-slate-500 dark:text-zinc-400">{body}</span>
                </span>
              </Link>
            ))}
          </div>
        </section>
      </div>

      <section className="ft-card p-6 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="max-w-3xl">
            <h2 className="text-2xl font-extrabold tracking-tight text-violet-700 dark:text-violet-300 sm:text-3xl">
              How this twin works
            </h2>
            <p className="ft-twin-explainer-copy mt-3 text-sm leading-relaxed text-slate-600 dark:text-zinc-300 sm:text-base">
            Overview never invents balances. Income, expenses, runway, and category shares are computed from your ledger for{" "}
            <span className="font-bold text-violet-700 dark:text-violet-300">{data.period.label}</span>.
              Every card on this page reads the same twin snapshot — no marketing placeholders.
            </p>
          </div>
          <span className="rounded-full bg-violet-50 px-4 py-1.5 text-sm font-semibold text-violet-700 dark:bg-white/5 dark:text-violet-300">
            {data.provenance}
          </span>
        </div>
        <div className="ft-twin-points mt-6 grid gap-4 md:grid-cols-3">
          <div className="flex flex-col rounded-2xl bg-violet-50/90 p-5 dark:bg-white/5">
            <span className="ft-twin-point-icon inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-violet-100 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300">
              <Sparkles className="h-5 w-5" />
            </span>
            <h3 className="mt-4 text-lg font-extrabold text-slate-900 dark:text-zinc-50">Numbers stay deterministic</h3>
            <p className="mt-2 text-[15px] leading-relaxed text-slate-600 dark:text-zinc-300">
              AI writes narrative only. KPI totals, runway, category shares, and cash-flow bars stay in Python ledger math for{" "}
              {data.period.label}.
            </p>
            <p className="mt-4 text-sm font-semibold text-violet-700 dark:text-violet-300">
              As of {data.as_of} · {ledgerRows.length} ledger rows in view
            </p>
          </div>
          <div className="flex flex-col rounded-2xl bg-violet-50/90 p-5 dark:bg-white/5">
            <span className="ft-twin-point-icon inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
              <TriangleAlert className="h-5 w-5" />
            </span>
            <h3 className="mt-4 text-lg font-extrabold text-slate-900 dark:text-zinc-50">Provenance on every insight</h3>
            <p className="mt-2 text-[15px] leading-relaxed text-slate-600 dark:text-zinc-300">
              Anomalies and insights are labeled with provenance and limitations so you can tell demo synthetic rows from
              confirmed ledger facts.
            </p>
            <p className="mt-4 text-sm font-semibold text-amber-700 dark:text-amber-300">
              {data.anomalies.length} anomalies · {data.insights.length} insights this period
            </p>
          </div>
          <div className="flex flex-col rounded-2xl bg-violet-50/90 p-5 dark:bg-white/5">
            <span className="ft-twin-point-icon inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
              <Landmark className="h-5 w-5" />
            </span>
            <h3 className="mt-4 text-lg font-extrabold text-slate-900 dark:text-zinc-50">Go deeper elsewhere</h3>
            <p className="mt-2 text-[15px] leading-relaxed text-slate-600 dark:text-zinc-300">
              Open Finances for ledger detail, Intelligence for questions, and Simulations for stress tests.
            </p>
            <div className="mt-4 flex flex-wrap gap-2 text-sm font-semibold">
              <Link href="/dashboard/finances" className="text-violet-700 dark:text-violet-300">
                Finances →
              </Link>
              <Link href="/dashboard/intelligence" className="text-violet-700 dark:text-violet-300">
                Intelligence →
              </Link>
              <Link href="/dashboard/simulations" className="text-violet-700 dark:text-violet-300">
                Simulations →
              </Link>
            </div>
          </div>
        </div>
        {data.data_limitations.length ? (
          <div className="ft-limitations mt-6 rounded-2xl bg-amber-50/70 p-4 dark:bg-amber-500/10 sm:p-5">
            <p className="ft-limitations-title text-xs font-bold uppercase tracking-[0.14em] text-amber-700 dark:text-amber-300">Limitations</p>
            <ul className="ft-limitations-list mt-2.5 grid grid-cols-1 gap-2 text-xs leading-snug text-slate-600 dark:text-zinc-300 sm:grid-cols-2 sm:text-[13px] sm:leading-relaxed">
              {data.data_limitations.map((item) => (
                <li key={item} className="ft-limitations-item rounded-xl bg-white/70 px-2.5 py-2 dark:bg-black/20">
                  • {item}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </section>
    </div>
  );
}

function LedgerTable({ rows, loading }: { rows: Txn[]; loading?: boolean }) {
  if (loading) {
    return <p className="px-5 py-8 text-sm text-slate-500 dark:text-zinc-400">Loading ledger rows…</p>;
  }
  return (
    <>
      <div className="ft-mobile-txn-list hidden">
        <table className="ft-mobile-ledger-table w-full text-left text-sm">
          <thead>
            <tr className="text-[10px] uppercase tracking-wide text-slate-400 dark:text-zinc-500">
              <th className="px-3 py-2 font-bold">Txn</th>
              <th className="px-2 py-2 font-bold">Date</th>
              <th className="px-3 py-2 text-right font-bold">Amount</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={3} className="px-3 py-6 text-sm text-slate-500 dark:text-zinc-400">
                  No transactions in this date range.
                </td>
              </tr>
            ) : (
              rows.map((txn) => (
                <tr key={txn.id} className="border-t border-violet-50 dark:border-white/5">
                  <td className="px-3 py-2.5">
                    <div className="ft-ledger-txn-cell flex min-w-0 items-center gap-2">
                      <i
                        className="ft-ledger-avatar inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white"
                        style={{ background: txn.category_color || "#7c3aed" }}
                      >
                        {(txn.merchant ?? txn.description).slice(0, 1).toUpperCase()}
                      </i>
                      <span className="ft-ledger-txn-copy min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-semibold text-slate-800 dark:text-zinc-100">
                          {txn.merchant ?? txn.description}
                        </span>
                        <span className="block truncate text-[10px] text-slate-400 dark:text-zinc-500">{txn.category}</span>
                      </span>
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-2 py-2.5 text-[11px] text-slate-500 dark:text-zinc-400">{txn.date}</td>
                  <td className={`whitespace-nowrap px-3 py-2.5 text-right text-[12px] font-extrabold tabular-nums ${moneyToneClass(txn.amount)}`}>
                    {formatINR(txn.amount)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <div className="ft-desktop-ledger overflow-x-auto">
        <table className="ft-ledger-table w-full min-w-[720px] text-left text-sm">
          <thead className="text-xs uppercase text-slate-400 dark:text-zinc-500">
            <tr>
              <th className="px-5 py-2">Date</th>
              <th>Description</th>
              <th>Category</th>
              <th>Account</th>
              <th>Status</th>
              <th className="px-5 text-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr className="border-t border-violet-50 dark:border-white/5">
                <td colSpan={6} className="px-5 py-6 text-slate-500 dark:text-zinc-400">
                  No transactions in this date range.
                </td>
              </tr>
            ) : (
              rows.map((txn) => (
                <tr key={txn.id} className="border-t border-violet-50 dark:border-white/5">
                  <td className="whitespace-nowrap px-5 py-3 text-slate-500 dark:text-zinc-400">{txn.date}</td>
                  <td className="ft-ledger-desc font-medium">
                    <span className="inline-flex items-center gap-2">
                      <i
                        className="ft-ledger-avatar inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white"
                        style={{ background: txn.category_color || "#7c3aed" }}
                      >
                        {(txn.merchant ?? txn.description).slice(0, 1).toUpperCase()}
                      </i>
                      <span>
                        <span className="block text-slate-800 dark:text-zinc-100">{txn.description}</span>
                        {txn.merchant ? <span className="block text-[11px] text-slate-400 dark:text-zinc-500">{txn.merchant}</span> : null}
                      </span>
                    </span>
                  </td>
                  <td>
                    <span
                      className="rounded-full px-2 py-1 text-xs font-semibold"
                      style={{
                        background: `${txn.category_color || "#7c3aed"}22`,
                        color: txn.category_color || "#6d28d9",
                      }}
                    >
                      {txn.category}
                    </span>
                  </td>
                  <td className="text-slate-500 dark:text-zinc-400">{txn.account ?? "—"}</td>
                  <td>
                    <span
                      className={`rounded-full px-2 py-1 text-xs font-semibold ${
                        txn.status.toLowerCase() === "pending"
                          ? "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
                          : "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                      }`}
                    >
                      {txn.status}
                    </span>
                  </td>
                  <td className={`px-5 text-right font-extrabold tabular-nums ${moneyToneClass(txn.amount)}`}>
                    {formatINR(txn.amount)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}

function BillsList({ bills }: { bills: OverviewResponse["upcoming_bills"] }) {
  if (bills.length === 0) {
    return <p className="px-5 py-8 text-sm text-slate-500 dark:text-zinc-400">No upcoming bills in this window.</p>;
  }
  return (
    <ul className="divide-y divide-violet-50 dark:divide-white/5">
      {bills.map((bill) => (
        <li key={bill.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
          <div className="flex min-w-0 items-start gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300">
              <CalendarClock className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-slate-800 dark:text-zinc-100">{bill.name}</p>
              <p className="mt-0.5 text-[11px] font-medium uppercase tracking-wide text-slate-400 dark:text-zinc-500">
                {bill.frequency}
                {bill.next_date ? ` · next ${bill.next_date}` : ""}
              </p>
            </div>
          </div>
          <span className="text-sm font-extrabold tabular-nums text-rose-600 dark:text-rose-300">{formatINR(bill.expected_amount)}</span>
            </li>
      ))}
          </ul>
  );
}

function BudgetsList({
  categories,
}: {
  categories: { name: string; spent: string; limit: string; progress: number; color: string }[];
}) {
  if (categories.length === 0) {
    return <p className="px-5 py-8 text-sm text-slate-500 dark:text-zinc-400">No budgets on this twin yet.</p>;
  }
  return (
    <div className="space-y-3 px-5 py-4">
      {categories.map((item) => (
        <div key={item.name}>
          <div className="flex items-center justify-between gap-3 text-sm">
            <span className="inline-flex items-center gap-2 font-semibold text-slate-700 dark:text-zinc-200">
              <PiggyBank className="h-4 w-4 text-violet-500" />
              {item.name}
            </span>
            <span className="tabular-nums text-slate-500 dark:text-zinc-400">
              {formatINR(item.spent)} / {formatINR(item.limit)}
            </span>
          </div>
          <div className="mt-1.5 h-2 rounded-full bg-violet-100 dark:bg-violet-500/15">
            <div
              className="h-2 rounded-full"
              style={{ width: `${Math.min(item.progress, 100)}%`, background: item.color || "#7c3aed" }}
            />
          </div>
          <p className="mt-1 text-right text-xs font-semibold text-slate-400 dark:text-zinc-500">{Math.round(item.progress)}% used</p>
        </div>
      ))}
    </div>
  );
}

function AnomaliesList({ anomalies }: { anomalies: OverviewResponse["anomalies"] }) {
  if (anomalies.length === 0) {
    return <p className="px-5 py-8 text-sm text-slate-500 dark:text-zinc-400">No anomalies flagged in this period.</p>;
  }
  return (
    <ul className="divide-y divide-violet-50 dark:divide-white/5">
      {anomalies.map((item) => (
        <li key={item.id} className="px-5 py-3.5">
          <div className="flex items-start justify-between gap-2">
            <p className="font-semibold text-slate-800 dark:text-zinc-100">{item.title}</p>
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-800 dark:bg-amber-500/20 dark:text-amber-200">
              {item.severity}
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">{item.explanation}</p>
          {item.actual_amount ? (
            <p className="mt-2 text-sm font-extrabold tabular-nums text-rose-600 dark:text-rose-300">{formatINR(item.actual_amount)}</p>
          ) : null}
        </li>
                ))}
              </ul>
  );
}

const SUMMARY_PASTELS = [
  "bg-emerald-50 border border-emerald-200 dark:bg-emerald-500/10 dark:border-emerald-500/20",
  "bg-amber-50 border border-amber-200 dark:bg-amber-500/10 dark:border-amber-500/20",
  "bg-violet-50 border border-violet-200 dark:bg-violet-500/10 dark:border-violet-500/20",
  "bg-rose-50 border border-rose-200 dark:bg-rose-500/10 dark:border-rose-500/20",
] as const;

function SummaryTile({
  icon: Icon,
  label,
  value,
  hint,
  href,
  tone = 0,
}: {
  icon: typeof Wallet;
  label: string;
  value: string;
  hint: string;
  href: string;
  tone?: number;
}) {
  return (
    <Link href={href} className={`ft-stat ft-summary-tile block p-4 transition hover:brightness-[0.98] ${SUMMARY_PASTELS[tone % SUMMARY_PASTELS.length]}`}>
      <div className="flex items-start justify-between gap-2">
        <p className="ft-summary-tile-label text-sm text-slate-500 dark:text-zinc-400">{label}</p>
        <span className="ft-summary-tile-icon grid h-8 w-8 place-items-center rounded-xl bg-white/70 text-violet-600 dark:bg-white/5 dark:text-violet-400">
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <p className="ft-summary-tile-value mt-2 text-xl font-extrabold tracking-tight tabular-nums text-slate-900 dark:text-zinc-50">{value}</p>
      <p className="ft-summary-tile-hint mt-1 truncate text-xs font-medium text-slate-500 dark:text-zinc-400">{hint}</p>
    </Link>
  );
}

function AllocationBar({
  segments,
}: {
  segments: { label: string; value: number; color: string }[];
}) {
  const usable = segments.filter((segment) => Number.isFinite(segment.value) && segment.value > 0);
  const total = usable.reduce((sum, segment) => sum + segment.value, 0);
  if (!total) {
    return <p className="text-xs text-slate-500 dark:text-zinc-400">No allocation data on twin.</p>;
  }
  return (
    <div>
      <div className="flex h-3 overflow-hidden rounded-full bg-violet-100 dark:bg-violet-500/15">
        {usable.map((segment) => (
          <div
            key={segment.label}
            title={`${segment.label}: ${formatCompactINR(segment.value)}`}
            style={{ width: `${(segment.value / total) * 100}%`, background: segment.color }}
          />
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
        {usable.map((segment) => (
          <span key={segment.label} className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 dark:text-zinc-300">
            <i className="h-2 w-2 rounded-full" style={{ background: segment.color }} />
            {segment.label}
            <span className="tabular-nums text-slate-400 dark:text-zinc-500">{formatCompactINR(segment.value)}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

function MetricChip({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: "emerald" | "rose" | "violet" | "amber";
}) {
  const tones = {
    emerald: "bg-emerald-50 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300",
    rose: "bg-rose-50 text-rose-800 dark:bg-rose-500/15 dark:text-rose-300",
    violet: "bg-violet-50 text-violet-800 dark:bg-violet-500/15 dark:text-violet-300",
    amber: "bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
  };
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${tones[tone]}`}>
      <span className="opacity-70">{label}</span>
      <span className="tabular-nums font-extrabold">{value}</span>
    </span>
  );
}

function Pulse({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: "emerald" | "rose" | "violet";
}) {
  const tones = {
    emerald: "text-emerald-700 dark:text-emerald-300",
    rose: "text-rose-600 dark:text-rose-300",
    violet: "text-violet-700 dark:text-violet-300",
  };
  return (
    <div className="rounded-2xl bg-violet-50/70 px-3 py-2.5 dark:bg-white/5">
      <p className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">{label}</p>
      <PulseValue value={value} className={tones[tone]} />
    </div>
  );
}

/** Splits "↑ 4.2% vs previous period" so the suffix can be styled smaller. */
function PulseValue({ value, className }: { value: string; className: string }) {
  const suffix = " vs previous period";
  const cut = value.endsWith(suffix) ? value.length - suffix.length : -1;
  return (
    <p className={`ft-pulse-value mt-0.5 text-sm font-extrabold tabular-nums ${/^[A-Za-z]/.test(value) ? "ft-pulse-word" : ""} ${className}`}>
      {cut >= 0 ? (
        <>
          {value.slice(0, cut)} <span className="ft-pulse-suffix">vs previous period</span>
        </>
      ) : (
        value
      )}
    </p>
  );
}

function MiniStat({
  label,
  value,
  hint,
  series,
  color,
  details = [],
  footnote,
}: {
  label: string;
  value: string;
  hint?: string;
  series: number[];
  color: string;
  details?: { label: string; value: string }[];
  footnote?: string;
}) {
  return (
    <div className="ft-mini-stat rounded-[22px] bg-white/70 p-4 ring-1 ring-violet-100/80 backdrop-blur-sm dark:bg-white/[0.04] dark:ring-white/10">
      <div className="flex items-start justify-between gap-2">
        <p className="ft-mini-stat-label text-sm font-semibold text-slate-500 dark:text-zinc-400">{label}</p>
        <Sparkline values={series} color={color} wide />
      </div>
      <p className="ft-mini-stat-value mt-2 text-2xl font-extrabold tabular-nums tracking-tight text-slate-900 dark:text-zinc-50">{value}</p>
      {hint ? (
        <p className="ft-mini-stat-hint mt-1 text-sm font-semibold" style={{ color }}>
          {hint}
        </p>
      ) : null}
      {details.length ? (
        <dl className="ft-mini-stat-details mt-3 grid grid-cols-2 gap-2">
          {details.map((item) => (
            <div key={item.label} className="rounded-xl bg-violet-50/80 px-2.5 py-2 dark:bg-white/5">
              <dt className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">{item.label}</dt>
              <dd className="ft-mini-stat-detail-value mt-0.5 text-sm font-extrabold tabular-nums text-slate-800 dark:text-zinc-100">{item.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {footnote ? (
        <p className="ft-mini-stat-footnote mt-3 border-t border-violet-100/80 pt-2 text-[12px] leading-snug text-slate-500 dark:border-white/10 dark:text-zinc-400">
          {footnote}
        </p>
      ) : null}
    </div>
  );
}

function seriesAvg(values: number[]) {
  const usable = values.filter((value) => Number.isFinite(value));
  if (!usable.length) return 0;
  return usable.reduce((sum, value) => sum + value, 0) / usable.length;
}

function seriesPeak(values: number[]) {
  const usable = values.filter((value) => Number.isFinite(value));
  if (!usable.length) return 0;
  return Math.max(...usable);
}

function Stat({ label, value }: { label: string; value: string }) {
  const display = value.startsWith("₹") || Number.isNaN(Number(value)) || /%|month/i.test(value) ? value : formatINR(value);
  const tone = /liabilit/i.test(label)
    ? "text-rose-600 dark:text-rose-300"
    : /asset|liquid|runway|savings/i.test(label)
      ? "text-emerald-600 dark:text-emerald-300"
    : moneyToneClass(value);
  return (
    <div className="rounded-2xl bg-violet-50 p-3 dark:bg-white/5">
      <dt className="text-[11px] text-slate-500 dark:text-zinc-400">{label}</dt>
      <dd className={`mt-0.5 text-sm font-extrabold tabular-nums ${tone}`}>{display}</dd>
    </div>
  );
}

function buildCategoryRows(
  spending: OverviewResponse["spending_by_category"],
  budgets: { name: string; spent: string; limit: string; progress: number; color: string }[],
) {
  const spendByName = new Map(spending.map((item) => [item.name, item]));
  const budgetNames = new Set(budgets.map((item) => item.name));
  const fromBudgets = budgets.map((budget) => {
    const spent = spendByName.get(budget.name);
    const amount = spent?.amount ?? budget.spent ?? "0";
    const share = spent?.share ?? 0;
    const progress = budget.progress ?? 0;
    const remaining = Math.max(0, Number(budget.limit) - Number(amount));
    return {
      name: budget.name,
      amount,
      color: spent?.color || budget.color || "#7c3aed",
      bar: spent ? Math.max(share, 4) : Math.max(progress, Number(amount) > 0 ? 4 : 2),
      barLabel: spent ? `${share.toFixed(0)}% of spend` : `${Math.round(progress)}% of budget`,
      caption: `Budget ${formatINR(budget.limit)} · ${formatINR(remaining)} left`,
    };
  });
  const extras = spending
    .filter((item) => !budgetNames.has(item.name))
    .map((item) => ({
      name: item.name,
      amount: item.amount,
      color: item.color || "#7c3aed",
      bar: Math.max(item.share, 4),
      barLabel: `${item.share.toFixed(0)}% of spend`,
      caption: "Period spend",
    }));
  if (fromBudgets.length || extras.length) return [...fromBudgets, ...extras].slice(0, 8);
  return spending.slice(0, 8).map((item) => ({
    name: item.name,
    amount: item.amount,
    color: item.color || "#7c3aed",
    bar: Math.max(item.share, 4),
    barLabel: `${item.share.toFixed(0)}% of spend`,
    caption: "Period spend",
  }));
}

function timeGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function changeHint(value: number | null) {
  if (value === null || value === undefined) return undefined;
  const prefix = value >= 0 ? "↑" : "↓";
  return `${prefix} ${Math.abs(value).toFixed(1)}% vs previous period`;
}
