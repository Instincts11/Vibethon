"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { KpiCard } from "@/components/ui/kpi-card";
import { ProvenanceBanner } from "@/components/ui/provenance-banner";
import { WorkspaceTabs } from "@/components/ui/workspace-tabs";
import { api } from "@/lib/api";
import { formatINR } from "@/lib/money";
import { SIMULATION_TABS } from "@/lib/nav";

const SCENARIOS = [
  { id: "salary_delay", label: "Salary Delayed" },
  { id: "job_loss", label: "Job Loss" },
  { id: "rent_increase", label: "Rent Increase" },
  { id: "emergency_expense", label: "Medical Emergency" },
  { id: "major_purchase", label: "Major Purchase" },
  { id: "new_emi", label: "New EMI / Loan" },
];

export default function SimulationsPage() {
  useQuery({ queryKey: ["seed"], queryFn: () => api.seed(), staleTime: Infinity });
  const [tab, setTab] = useState<(typeof SIMULATION_TABS)[number]>("LiquidityOS");
  const [scenario, setScenario] = useState("salary_delay");
  const [delay, setDelay] = useState(30);
  const liquidity = useQuery({ queryKey: ["forecasts"], queryFn: () => api.forecasts() });
  const run = useMutation({ mutationFn: () => api.scenario(scenario, delay) });
  const data = liquidity.data;
  const result = run.data;
  const chart = (result?.projection ?? data?.projection ?? []).map((point) => ({
    month: point.month,
    balance: Number(point.balance),
    baseline: Number((result?.baseline ?? []).find((item) => item.month === point.month)?.balance ?? point.balance),
  }));

  return (
    <div className="space-y-5">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-3xl font-extrabold">Simulations</h1>
          <p className="text-slate-500">Model real-life financial scenarios, forecast outcomes, and plan with confidence.</p>
        </div>
        <button type="button" className="rounded-full bg-violet-600 px-4 py-2 text-sm font-semibold text-white" onClick={() => setTab("What-If Lab")}>
          + Create Scenario
        </button>
      </div>
      <WorkspaceTabs tabs={SIMULATION_TABS} value={tab} onChange={(value) => setTab(value as (typeof SIMULATION_TABS)[number])} />
      {data ? (
        <>
          <ProvenanceBanner provenance={data.overview.provenance} limitations={data.assumptions} />
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <KpiCard label="Available Cash" value={data.available_cash} tone="green" />
            <KpiCard label="Monthly Inflow" value={data.monthly_inflow} tone="sky" />
            <KpiCard label="Monthly Outflow" value={data.monthly_outflow} tone="rose" />
            <KpiCard label="Current Runway" value={data.runway_months ? `${data.runway_months} months` : "n/a"} tone="violet" format="text" />
          </div>
        </>
      ) : (
        <p className="text-slate-500">Loading liquidity…</p>
      )}

      {(tab === "LiquidityOS" || tab === "Cash Flow Forecast" || tab === "What-If Lab") && data ? (
        <div className="grid gap-4 xl:grid-cols-[1.4fr_.8fr]">
          <div className="space-y-4">
            <div className="ft-card p-5">
              <h2 className="font-bold">Cash Flow Projection</h2>
              <div className="h-72">
                <ResponsiveContainer>
                  <LineChart data={chart}>
                    <XAxis dataKey="month" />
                    <YAxis tickFormatter={(value: number) => `₹${Math.round(value / 100000)}L`} />
                    <Tooltip />
                    <Line type="monotone" dataKey="balance" stroke="#7c3aed" strokeWidth={3} dot />
                    <Line type="monotone" dataKey="baseline" stroke="#c4b5fd" strokeDasharray="6 6" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="ft-card p-5">
                <h2 className="font-bold">Financial Runway</h2>
                <p className="mt-4 text-5xl font-extrabold text-violet-700">{data.runway_months ?? "—"}</p>
                <p className="text-sm text-slate-500">months of essential expenses</p>
                <ul className="mt-4 space-y-1 text-sm">
                  <li>Essential {formatINR(data.essential_monthly)} / month</li>
                  <li>Discretionary {formatINR(data.discretionary_monthly)} / month</li>
                  <li>Total {formatINR(data.total_monthly)} / month</li>
                </ul>
              </div>
              <div className="ft-card p-5">
                <h2 className="font-bold">Scenario Impact</h2>
                {result ? (
                  <dl className="mt-4 space-y-2 text-sm">
                    <div className="flex justify-between">
                      <dt>Net impact</dt>
                      <dd className="font-semibold text-rose-600">{formatINR(result.net_impact)}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt>Lowest balance</dt>
                      <dd>{formatINR(result.lowest_balance)}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt>Runway after</dt>
                      <dd>{result.runway_after} months</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt>Risk level</dt>
                      <dd>{result.risk_level}</dd>
                    </div>
                  </dl>
                ) : (
                  <p className="mt-3 text-sm text-slate-500">Run a scenario to compare against the current plan.</p>
                )}
              </div>
            </div>
          </div>
          <div className="ft-card p-5">
            <h2 className="font-bold">Run a What-If Scenario</h2>
            <p className="text-sm text-slate-500">See how life changes affect your finances.</p>
            <label className="mt-4 block text-sm font-semibold">
              Select Scenario
              <select className="mt-1 w-full rounded-2xl bg-violet-50 px-3 py-2" value={scenario} onChange={(event) => setScenario(event.target.value)}>
                {SCENARIOS.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            {scenario === "salary_delay" ? (
              <div className="mt-4 flex gap-2">
                {[15, 30, 45].map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setDelay(item)}
                    className={`rounded-full px-3 py-1 text-sm font-semibold ${delay === item ? "bg-violet-600 text-white" : "bg-violet-50 text-violet-700"}`}
                  >
                    {item} Days
                  </button>
                ))}
              </div>
            ) : null}
            <button type="button" className="mt-6 w-full rounded-full bg-violet-600 py-3 font-semibold text-white" onClick={() => run.mutate()}>
              Run Simulation
            </button>
            <div className="mt-6">
              <h3 className="text-sm font-bold">Popular Scenarios</h3>
              {SCENARIOS.map((item) => (
                <button key={item.id} type="button" className="mt-2 flex w-full items-center justify-between rounded-2xl bg-violet-50 px-3 py-2 text-sm" onClick={() => setScenario(item.id)}>
                  {item.label}
                  <span>→</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {tab === "Financial Runway" && data ? (
        <div className="ft-card p-8">
          <h2 className="text-2xl font-extrabold">{data.runway_months} months</h2>
          <p className="mt-2 text-slate-500">Liquid savings divided by essential monthly expenses. Total-expense coverage is a separate, more conservative view.</p>
        </div>
      ) : null}
      {tab === "Scenario History" ? (
        <div className="ft-card p-8 text-sm text-slate-500">Run simulations to compare plans. History persistence expands with saved scenario records in a later stage.</div>
      ) : null}
    </div>
  );
}
