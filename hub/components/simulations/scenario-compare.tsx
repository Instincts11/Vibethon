"use client";

import { useMutation } from "@tanstack/react-query";
import { GitCompareArrows, Loader2 } from "lucide-react";
import { useState } from "react";
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api, type ScenarioInput } from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatINR } from "@/lib/money";

type Option = { key: string; label: string; input: ScenarioInput };

const OPTIONS: Option[] = [
  { key: "salary_delay", label: "Salary delayed 30 days", input: { scenario_type: "salary_delay", delay_days: 30 } },
  { key: "job_loss", label: "Job loss (3 months)", input: { scenario_type: "job_loss" } },
  { key: "income_reduction", label: "Income falls 20%", input: { scenario_type: "income_reduction", change_pct: 20 } },
  { key: "expense_increase", label: "Expenses rise 15%", input: { scenario_type: "expense_increase", change_pct: 15 } },
  { key: "emergency_expense", label: "₹50,000 emergency", input: { scenario_type: "emergency_expense", expense_amount: "50000" } },
  { key: "new_emi", label: "New ₹12,500 EMI", input: { scenario_type: "new_emi", expense_amount: "12500" } },
  { key: "salary_increase", label: "Income rises 10%", input: { scenario_type: "salary_increase", change_pct: 10 } },
];

const COLORS = ["#94a3b8", "#7c3aed", "#e11d48", "#f59e0b", "#059669"];
const RISK_TONE: Record<string, string> = {
  High: "text-rose-600 dark:text-rose-400",
  Moderate: "text-amber-600 dark:text-amber-400",
  Low: "text-emerald-600 dark:text-emerald-400",
};

/** Pick up to four what-ifs and overlay their projected balances on one baseline. */
export function ScenarioCompare() {
  const [picked, setPicked] = useState<string[]>(["job_loss", "income_reduction", "emergency_expense"]);
  const compare = useMutation({
    mutationFn: () => api.compareScenarios(OPTIONS.filter((option) => picked.includes(option.key)).map((option) => option.input)),
  });
  const data = compare.data;
  const chart = data
    ? data.months.map((month, index) => {
        const row: Record<string, number | string> = { month };
        data.series.forEach((series) => {
          row[series.key] = Number(series.balances[index]);
        });
        return row;
      })
    : [];

  function toggle(key: string) {
    setPicked((current) => (current.includes(key) ? current.filter((item) => item !== key) : current.length >= 4 ? current : [...current, key]));
  }

  return (
    <section className="ft-card ft-compare p-5" aria-labelledby="ft-compare-title">
      <h2 id="ft-compare-title" className="flex items-center gap-2 font-bold">
        <GitCompareArrows className="h-4 w-4 text-violet-600 dark:text-violet-400" aria-hidden />
        Compare scenarios
      </h2>
      <p className="mt-1 max-w-2xl text-sm text-slate-500 dark:text-zinc-400">
        Choose up to four what-ifs. They all start from the same snapshot of your twin, so the lines differ only because of each scenario&apos;s assumptions.
      </p>

      <div className="ft-compare-chips mt-4 flex flex-wrap gap-2" role="group" aria-label="Scenarios to compare">
        {OPTIONS.map((option) => {
          const on = picked.includes(option.key);
          return (
            <button
              key={option.key}
              type="button"
              aria-pressed={on}
              onClick={() => toggle(option.key)}
              disabled={!on && picked.length >= 4}
              className={cn(
                "rounded-full px-3 py-1.5 text-xs font-semibold ring-1 transition disabled:opacity-40",
                on
                  ? "bg-violet-600 text-white ring-violet-600"
                  : "bg-white text-slate-600 ring-violet-100 hover:ring-violet-300 dark:bg-white/5 dark:text-zinc-300 dark:ring-white/10",
              )}
            >
              {option.label}
            </button>
          );
        })}
      </div>
      <button
        type="button"
        onClick={() => compare.mutate()}
        disabled={picked.length === 0 || compare.isPending}
        className="mt-3 inline-flex h-11 items-center gap-2 rounded-xl bg-violet-600 px-4 text-sm font-semibold text-white hover:bg-violet-700 disabled:opacity-60"
      >
        {compare.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <GitCompareArrows className="h-4 w-4" />}
        Compare {picked.length} scenario{picked.length === 1 ? "" : "s"}
      </button>
      {compare.isError ? <p className="mt-2 text-sm text-rose-600">{(compare.error as Error).message}</p> : null}

      {data ? (
        <>
          <div className="mt-5 h-72 w-full">
            <ResponsiveContainer>
              <LineChart data={chart} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ede9fe" />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: "#64748b" }} />
                <YAxis width={56} tick={{ fontSize: 12, fill: "#64748b" }} tickFormatter={(value: number) => `${Math.round(value / 1000)}k`} />
                <Tooltip formatter={(value) => formatINR(String(value))} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                {data.series.map((series, index) => (
                  <Line
                    key={series.key}
                    type="monotone"
                    dataKey={series.key}
                    name={series.label}
                    stroke={COLORS[index % COLORS.length]}
                    strokeWidth={series.key === "baseline" ? 2 : 2.5}
                    strokeDasharray={series.key === "baseline" ? "5 4" : undefined}
                    dot={false}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>

          {data.most_stressful ? (
            <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">
              Most stressful: <b>{data.most_stressful}</b> — it has the lowest balance in the next six months.
            </p>
          ) : null}

          <div className="ft-compare-table mt-4 overflow-x-auto">
            <table className="w-full min-w-[520px] text-sm">
              <thead>
                <tr className="text-left text-xs text-slate-500 dark:text-zinc-400">
                  <th className="py-2 pr-3 font-semibold">Scenario</th>
                  <th className="py-2 pr-3 font-semibold">Lowest balance</th>
                  <th className="py-2 pr-3 font-semibold">6-month impact</th>
                  <th className="py-2 pr-3 font-semibold">Runway after</th>
                  <th className="py-2 font-semibold">Risk</th>
                </tr>
              </thead>
              <tbody>
                {data.results.map((result) => (
                  <tr key={result.label} className="border-t border-violet-50 dark:border-white/5">
                    <td className="py-2 pr-3 font-semibold text-slate-800 dark:text-zinc-100">{result.label}</td>
                    <td className="py-2 pr-3 tabular-nums">{formatINR(result.lowest_balance)}</td>
                    <td className={cn("py-2 pr-3 tabular-nums", Number(result.net_impact) < 0 ? "text-rose-600 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-400")}>
                      {formatINR(result.net_impact)}
                    </td>
                    <td className="py-2 pr-3 tabular-nums">{result.runway_after} mo</td>
                    <td className={cn("py-2 font-semibold", RISK_TONE[result.risk_level])}>{result.risk_level}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="mt-3 space-y-0.5 text-[11px] text-slate-500 dark:text-zinc-500">
            {data.notes.map((note) => (
              <li key={note}>• {note}</li>
            ))}
          </ul>
        </>
      ) : null}
    </section>
  );
}
