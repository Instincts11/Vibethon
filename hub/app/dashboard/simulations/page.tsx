"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, FlaskConical, History, Shield, TrendingUp } from "lucide-react";
import { useState } from "react";
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { KpiCard } from "@/components/ui/kpi-card";
import { ProvenanceBanner } from "@/components/ui/provenance-banner";
import { SavedRuns } from "@/components/simulations/saved-runs";
import { ScenarioCompare } from "@/components/simulations/scenario-compare";
import { Select } from "@/components/ui/select";
import { TabFromUrl } from "@/components/ui/tab-from-url";
import { WorkspaceTabs } from "@/components/ui/workspace-tabs";
import { api, type ForecastResponse, type ScenarioResponse } from "@/lib/api";
import { formatINR } from "@/lib/money";
import { SIMULATION_TAB_MOBILE, SIMULATION_TABS } from "@/lib/nav";

const SCENARIOS = [
  { id: "salary_delay", label: "Salary Delayed", body: "Shift the next paycheck by 15–45 days and watch liquid runway." },
  { id: "job_loss", label: "Job Loss", body: "Zero primary income for a stretch while essential bills continue." },
  { id: "rent_increase", label: "Rent Increase", body: "Raise housing outflow and compare balances to the current plan." },
  { id: "emergency_expense", label: "Medical Emergency", body: "One-time shock against liquid savings and monthly burn." },
  { id: "major_purchase", label: "Major Purchase", body: "Pull cash for a large buy without inventing new credit." },
  { id: "new_emi", label: "New EMI / Loan", body: "Add a recurring EMI and recompute lowest balance + risk." },
  { id: "income_reduction", label: "Income Falls 20%", body: "Lower monthly income by 20% from next month." },
  { id: "salary_increase", label: "Income Rises 10%", body: "A raise lifts monthly income by 10%." },
  { id: "expense_increase", label: "Expenses Rise 15%", body: "Inflation or lifestyle creep lifts monthly spend 15%." },
];

export default function SimulationsPage() {
  useQuery({ queryKey: ["seed"], queryFn: () => api.seed(), staleTime: Infinity });
  const [tab, setTab] = useState<(typeof SIMULATION_TABS)[number]>("LiquidityOS");
  const [scenario, setScenario] = useState("salary_delay");
  const [delay, setDelay] = useState(30);
  const liquidity = useQuery({ queryKey: ["forecasts"], queryFn: () => api.forecasts() });
  const queryClient = useQueryClient();
  const run = useMutation({
    mutationFn: () => api.scenario(scenario, delay),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["scenario-history"] }),
  });
  const data = liquidity.data;
  const result = run.data;
  const chart = (result?.projection ?? data?.projection ?? []).map((point) => ({
    month: point.month,
    balance: Number(point.balance),
    baseline: Number((result?.baseline ?? []).find((item) => item.month === point.month)?.balance ?? point.balance),
  }));

  return (
    <div className="space-y-5">
      <div className="ft-sim-header flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold">Simulations</h1>
          <p className="text-slate-500 dark:text-zinc-400">
            Model real-life financial scenarios, forecast outcomes, and plan with confidence. Results are labeled as simulations — never as live balances.
          </p>
        </div>
        <button type="button" className="rounded-full bg-violet-600 px-4 py-2 text-sm font-semibold text-white" onClick={() => setTab("What-If Lab")}>
          + Create Scenario
        </button>
      </div>
      <TabFromUrl tabs={SIMULATION_TABS} onTab={setTab} />
      <WorkspaceTabs
        tabs={SIMULATION_TABS}
        value={tab}
        onChange={(value) => setTab(value as (typeof SIMULATION_TABS)[number])}
        mobileLabels={SIMULATION_TAB_MOBILE}
      />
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
        <p className="text-slate-500 dark:text-zinc-400">Loading liquidity…</p>
      )}

      {(tab === "LiquidityOS" || tab === "Cash Flow Forecast" || tab === "What-If Lab") && data ? (
        <LiquidityLab
          data={data}
          chart={chart}
          result={result}
          scenario={scenario}
          delay={delay}
          pending={run.isPending}
          onScenario={setScenario}
          onDelay={setDelay}
          onRun={() => run.mutate()}
          focus={tab}
        />
      ) : null}

      {tab === "Financial Runway" && data ? <RunwayPanel data={data} chart={chart} /> : null}
      {tab === "Compare Scenarios" ? <ScenarioCompare /> : null}
      {tab === "Scenario History" ? <HistoryPanel result={result} scenario={scenario} onJump={() => setTab("What-If Lab")} /> : null}
    </div>
  );
}

function LiquidityLab({
  data,
  chart,
  result,
  scenario,
  delay,
  pending,
  onScenario,
  onDelay,
  onRun,
  focus,
}: {
  data: ForecastResponse;
  chart: { month: string; balance: number; baseline: number }[];
  result?: ScenarioResponse;
  scenario: string;
  delay: number;
  pending: boolean;
  onScenario: (value: string) => void;
  onDelay: (value: number) => void;
  onRun: () => void;
  focus: string;
}) {
  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-500 dark:text-zinc-400">
        {focus === "What-If Lab"
          ? "What-If Lab stresses the current plan with a named life change."
          : focus === "Cash Flow Forecast"
            ? "Cash Flow Forecast projects balances forward from twin inflows and outflows."
            : "LiquidityOS is the home base for runway, projection, and scenario impact."}
      </p>
      <div className="ft-sim-lab grid gap-4 xl:grid-cols-[1.4fr_.8fr]">
        <div className="ft-sim-chart-col space-y-4">
          <section className="ft-card p-5">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-violet-600 dark:text-violet-400" />
              <h2 className="font-bold">Cash flow projection</h2>
            </div>
            <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">Solid line is the active plan or last scenario. Dashed line is the baseline when a scenario has been run.</p>
            <div className="ft-sim-chart mt-2 h-72">
              <ResponsiveContainer>
                <LineChart data={chart}>
                  <XAxis dataKey="month" tick={{ fontSize: 12, fill: "#64748b" }} tickMargin={6} minTickGap={4} />
                  <YAxis
                    width={44}
                    tick={{ fontSize: 12, fill: "#64748b" }}
                    tickFormatter={(value: number) => `₹${Math.round(value / 100000)}L`}
                  />
                  <Tooltip formatter={(value) => formatINR(Number(value))} />
                  <Line type="monotone" dataKey="balance" stroke="#7c3aed" strokeWidth={3} dot />
                  <Line type="monotone" dataKey="baseline" stroke="#c4b5fd" strokeDasharray="6 6" />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </section>
          <div className="grid gap-4 md:grid-cols-2">
            <section className="ft-card p-5">
              <h2 className="font-bold">Financial runway</h2>
              <p className="ft-sim-runway-value mt-3 text-4xl font-extrabold tracking-tight text-violet-700 dark:text-violet-300">{data.runway_months ?? "—"}</p>
              <p className="text-sm text-slate-500 dark:text-zinc-400">months of essential expenses from liquid savings</p>
              <dl className="ft-sim-runway-list mt-4 space-y-1.5 text-sm">
                {[
                  { label: "Essential", value: data.essential_monthly },
                  { label: "Discretionary", value: data.discretionary_monthly },
                  { label: "Total", value: data.total_monthly, strong: true },
                ].map((row) => (
                  <div
                    key={row.label}
                    className={`flex items-baseline justify-between gap-4 ${row.strong ? "border-t border-violet-100 pt-1.5 dark:border-white/10" : ""}`}
                  >
                    <dt className="text-slate-600 dark:text-zinc-300">{row.label}</dt>
                    <dd className={`whitespace-nowrap tabular-nums ${row.strong ? "font-bold text-slate-900 dark:text-zinc-50" : "font-semibold text-slate-800 dark:text-zinc-100"}`}>
                      {formatINR(row.value)}
                      <span className="ml-1 text-xs font-medium text-slate-400 dark:text-zinc-500">/ month</span>
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
            <section className="ft-card p-5">
              <h2 className="font-bold">Scenario impact</h2>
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
                    <dd className="font-semibold">{result.risk_level}</dd>
                  </div>
                </dl>
              ) : (
                <p className="mt-3 text-sm text-slate-500 dark:text-zinc-400">Run a scenario to compare against the current plan.</p>
              )}
            </section>
          </div>
          <section className="ft-card p-5">
            <div className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-violet-600 dark:text-violet-400" />
              <h2 className="font-bold">Assumptions in force</h2>
            </div>
            <ul className="ft-sim-assumptions mt-3 grid gap-2 md:grid-cols-2 text-sm text-slate-600 dark:text-zinc-300">
              {data.assumptions.map((item) => (
                <li key={item} className="rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
                  {item}
                </li>
              ))}
            </ul>
          </section>
        </div>
        <section className="ft-sim-controls ft-card p-5">
          <div className="flex items-center gap-2">
            <FlaskConical className="h-4 w-4 text-violet-600 dark:text-violet-400" />
            <h2 className="font-bold">Run a what-if scenario</h2>
          </div>
          <p className="text-sm text-slate-500 dark:text-zinc-400">See how life changes affect your finances. Outputs stay labeled as simulations.</p>
          <div className="mt-4 text-sm font-semibold">
            <span id="ft-sim-scenario-label">Select scenario</span>
            <div className="mt-1">
              <Select
                aria-labelledby="ft-sim-scenario-label"
                variant="soft"
                value={scenario}
                onChange={onScenario}
                options={SCENARIOS.map((item) => ({ value: item.id, label: item.label }))}
              />
            </div>
          </div>
          {scenario === "salary_delay" ? (
            <div className="mt-4 flex flex-wrap gap-2">
              {[15, 30, 45].map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => onDelay(item)}
                  className={`rounded-full px-3 py-1 text-sm font-semibold ${delay === item ? "bg-violet-600 text-white" : "bg-violet-50 text-violet-700 dark:bg-white/5 dark:text-violet-300"}`}
                >
                  {item} Days
                </button>
              ))}
            </div>
          ) : null}
          <button type="button" disabled={pending} className="mt-6 w-full rounded-full bg-violet-600 py-3 font-semibold text-white disabled:opacity-60" onClick={onRun}>
            {pending ? "Running…" : "Run simulation"}
          </button>
          <div className="mt-6">
            <h3 className="text-sm font-bold">Popular scenarios</h3>
            {SCENARIOS.map((item) => (
              <button
                key={item.id}
                type="button"
                className="mt-2 w-full rounded-2xl bg-violet-50 px-3 py-2 text-left text-sm dark:bg-white/5"
                onClick={() => onScenario(item.id)}
              >
                <span className="flex items-center justify-between font-semibold">
                  {item.label}
                  <span>→</span>
                </span>
                <span className="mt-0.5 block text-[11px] font-normal text-slate-500 dark:text-zinc-400">{item.body}</span>
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

function RunwayPanel({ data, chart }: { data: ForecastResponse; chart: { month: string; balance: number; baseline: number }[] }) {
  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-3">
        <section className="ft-card p-6">
          <h2 className="font-bold">Essential runway</h2>
          <p className="ft-sim-runway-value mt-3 text-4xl font-extrabold tracking-tight text-violet-700 dark:text-violet-300">{data.runway_months ?? "—"}</p>
          <p className="mt-2 text-sm text-slate-500 dark:text-zinc-400">months covering essential expenses from liquid savings</p>
        </section>
        <section className="ft-card p-6">
          <h2 className="font-bold">Monthly burn</h2>
          <ul className="mt-4 space-y-2 text-sm">
            <li className="flex justify-between rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
              <span>Essential</span>
              <span className="font-semibold">{formatINR(data.essential_monthly)}</span>
            </li>
            <li className="flex justify-between rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
              <span>Discretionary</span>
              <span className="font-semibold">{formatINR(data.discretionary_monthly)}</span>
            </li>
            <li className="flex justify-between rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
              <span>Total</span>
              <span className="font-semibold">{formatINR(data.total_monthly)}</span>
            </li>
          </ul>
        </section>
        <section className="ft-card p-6">
          <h2 className="font-bold">Liquidity base</h2>
          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <dt>Available cash</dt>
              <dd className="font-semibold">{formatINR(data.available_cash)}</dd>
            </div>
            <div className="flex justify-between">
              <dt>Monthly inflow</dt>
              <dd className="font-semibold">{formatINR(data.monthly_inflow)}</dd>
            </div>
            <div className="flex justify-between">
              <dt>Monthly outflow</dt>
              <dd className="font-semibold">{formatINR(data.monthly_outflow)}</dd>
            </div>
          </dl>
        </section>
      </div>
      <section className="ft-card p-5">
        <h2 className="font-bold">Forward balances</h2>
        <div className="mt-2 h-64">
          <ResponsiveContainer>
            <LineChart data={chart}>
              <XAxis dataKey="month" />
              <YAxis tickFormatter={(value: number) => `₹${Math.round(value / 100000)}L`} />
              <Tooltip formatter={(value) => formatINR(Number(value))} />
              <Line type="monotone" dataKey="balance" stroke="#7c3aed" strokeWidth={3} dot />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>
      <section className="ft-card p-5">
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-amber-500" />
          <h2 className="font-bold">How to read runway</h2>
        </div>
        <ul className="mt-3 grid gap-2 md:grid-cols-2 text-sm text-slate-600 dark:text-zinc-300">
          <li className="rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">Essential runway ignores discretionary spend for a survival view.</li>
          <li className="rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">Total-expense coverage is stricter and shortens the same cash pile.</li>
          <li className="rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">Assumptions stay visible so a simulation is never mistaken for a live balance.</li>
          <li className="rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">Use What-If Lab to test salary delay or job loss against this runway.</li>
        </ul>
      </section>
    </div>
  );
}

function HistoryPanel({
  result,
  scenario,
  onJump,
}: {
  result?: ScenarioResponse;
  scenario: string;
  onJump: () => void;
}) {
  const active = SCENARIOS.find((item) => item.id === scenario);
  return (
    <div className="space-y-4">
      <section className="ft-card p-5">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-violet-600 dark:text-violet-400" />
          <h2 className="font-bold">Scenario history</h2>
        </div>
        <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">
          Your latest run from this session. Every earlier run is listed under Saved runs below.
        </p>
        {result ? (
          <div className="mt-4 rounded-2xl bg-violet-50 p-4 dark:bg-white/5">
            <p className="text-sm font-bold">Last run · {active?.label ?? result.scenario_type}</p>
            <dl className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4 text-sm">
              <div>
                <dt className="text-xs text-slate-500 dark:text-zinc-400">Net impact</dt>
                <dd className="font-semibold">{formatINR(result.net_impact)}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500 dark:text-zinc-400">Lowest balance</dt>
                <dd className="font-semibold">{formatINR(result.lowest_balance)}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500 dark:text-zinc-400">Runway after</dt>
                <dd className="font-semibold">{result.runway_after} months</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500 dark:text-zinc-400">Risk</dt>
                <dd className="font-semibold">{result.risk_level}</dd>
              </div>
            </dl>
            {(result.assumptions.length || result.data_limitations.length) ? (
              <ul className="mt-3 space-y-1 text-xs text-slate-500 dark:text-zinc-400">
                {[...result.assumptions, ...result.data_limitations].slice(0, 4).map((item) => (
                  <li key={item}>• {item}</li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : (
          <p className="mt-4 text-sm text-slate-500 dark:text-zinc-400">No scenario has been run in this session yet.</p>
        )}
        <button type="button" className="mt-4 rounded-full bg-violet-600 px-4 py-2 text-sm font-semibold text-white" onClick={onJump}>
          Open What-If Lab
        </button>
      </section>
      <SavedRuns />
      <section className="ft-card p-5">
        <h2 className="font-bold">Scenario playbook</h2>
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          {SCENARIOS.map((item) => (
            <div key={item.id} className="rounded-2xl bg-violet-50 p-4 dark:bg-white/5">
              <p className="font-semibold">{item.label}</p>
              <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">{item.body}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
