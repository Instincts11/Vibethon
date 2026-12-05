"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { CashflowBars } from "@/components/charts/cashflow-bars";
import { SpendDonut } from "@/components/charts/spend-donut";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import { KpiCard } from "@/components/ui/kpi-card";
import { ProvenanceBanner } from "@/components/ui/provenance-banner";
import { WorkspaceTabs } from "@/components/ui/workspace-tabs";
import { api } from "@/lib/api";
import { formatINR } from "@/lib/money";
import { HOUSEHOLD_TABS } from "@/lib/nav";

export default function HouseholdPage() {
  useQuery({ queryKey: ["seed"], queryFn: () => api.seed(), staleTime: Infinity });
  const [tab, setTab] = useState<(typeof HOUSEHOLD_TABS)[number]>("Overview");
  const [range, setRange] = useState<{ start: string; end: string } | null>(null);
  const household = useQuery({
    queryKey: ["household", range?.start ?? null, range?.end ?? null],
    queryFn: () => api.household(range ?? undefined),
  });
  const data = household.data;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold">HouseholdIQ</h1>
          <p className="text-slate-500">Plan together. Grow together. Build a financially secure future as a family.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {data?.personal ? (
            <DateRangePicker
              label={data.personal.period.label}
              applied={{ start: data.personal.period.start, end: data.personal.period.end }}
              busy={household.isFetching && Boolean(range)}
              chevron
              onSubmit={setRange}
            />
          ) : null}
          <button type="button" className="rounded-full bg-violet-600 px-4 py-2 text-sm font-semibold text-white">
            + Add Member
          </button>
        </div>
      </div>
      <WorkspaceTabs tabs={HOUSEHOLD_TABS} value={tab} onChange={(value) => setTab(value as (typeof HOUSEHOLD_TABS)[number])} />
      {data?.kpis ? (
        <>
          <ProvenanceBanner provenance={data.provenance} limitations={data.data_limitations} />
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <KpiCard label="Household Net Worth" value={data.kpis.net_worth} tone="violet" />
            <KpiCard label="Combined Income" value={data.kpis.combined_income} tone="green" />
            <KpiCard label="Total Expenses" value={data.kpis.total_expenses} tone="rose" />
            <KpiCard label="Household Savings Rate" value={`${data.kpis.savings_rate}%`} tone="sky" format="text" />
          </div>
        </>
      ) : (
        <p className="text-slate-500">Loading household…</p>
      )}

      {tab === "Overview" && data?.personal ? (
        <div className="grid gap-4 xl:grid-cols-[.8fr_1.4fr_.8fr]">
          <div className="ft-card p-5">
            <h2 className="font-bold">Family Members</h2>
            <ul className="mt-4 space-y-3">
              {data.members.map((member) => (
                <li key={member.id} className="rounded-2xl bg-violet-50 p-3">
                  <p className="font-semibold">{member.name}</p>
                  <p className="text-xs text-slate-500">
                    {member.relationship} · {member.role}
                    {member.share_private_data ? "" : " · private ledger hidden"}
                  </p>
                </li>
              ))}
            </ul>
          </div>
          <div className="ft-card p-5">
            <h2 className="font-bold">Household Spending Trend</h2>
            <CashflowBars data={data.personal.cashflow_trend} />
          </div>
          <div className="ft-card p-5">
            <h2 className="font-bold">Shared Goals</h2>
            {data.goals?.map((goal) => (
              <div key={goal.name} className="mt-3">
                <div className="flex justify-between text-sm">
                  <span>{goal.name}</span>
                  <span>{goal.progress}%</span>
                </div>
                <div className="mt-1 h-2 rounded-full bg-violet-100">
                  <div className="h-2 rounded-full bg-violet-600" style={{ width: `${goal.progress}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {tab === "Overview" && data?.personal ? (
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="ft-card p-5">
            <h2 className="mb-3 font-bold">Shared Expenses Breakdown</h2>
            <SpendDonut data={data.personal.spending_by_category} total={data.kpis?.total_expenses} />
          </div>
          <div className="ft-card p-5">
            <h2 className="font-bold">Upcoming Bills</h2>
            {data.upcoming_bills?.map((bill) => (
              <div key={bill.id} className="mt-3 flex items-center justify-between rounded-2xl bg-violet-50 p-3 text-sm">
                <div>
                  <p className="font-semibold">{bill.name}</p>
                  <p className="text-xs text-slate-500">Due {bill.next_date}</p>
                </div>
                <span className="font-bold">{formatINR(bill.expected_amount)}</span>
              </div>
            ))}
          </div>
          <div className="ft-card p-5">
            <h2 className="font-bold">Ask FinTwin AI for Household Insights</h2>
            <p className="mt-2 text-sm text-slate-500">Private member transactions stay hidden unless that member grants access.</p>
          </div>
        </div>
      ) : null}

      {tab !== "Overview" ? (
        <div className="ft-card p-8 text-sm text-slate-500">
          {tab} uses the same household authorization boundary. Shared accounts, expenses, budgets, and reports only include data a member has explicitly shared.
        </div>
      ) : null}
    </div>
  );
}
