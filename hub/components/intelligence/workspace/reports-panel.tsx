"use client";

import { useMutation } from "@tanstack/react-query";
import {
  AlertTriangle,
  CalendarClock,
  Download,
  FileText,
  ShoppingBag,
} from "lucide-react";
import { useState } from "react";
import { SpendDonut } from "@/components/charts/spend-donut";
import { api, type OverviewResponse } from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatINR } from "@/lib/money";
import { Metric } from "./shared";

export function ReportsPanel({ data }: { data: OverviewResponse }) {
  const [kind, setKind] = useState<"monthly" | "spending" | "anomaly" | "forecast">("monthly");
  const mutation = useMutation({ mutationFn: () => api.report(kind) });
  const reports = [
    { id: "monthly" as const, label: "Monthly Financial Report", body: "KPIs, cash flow, and health for the selected period.", icon: FileText },
    { id: "spending" as const, label: "Spending Analysis Report", body: "Category and merchant concentration with AI narrative.", icon: ShoppingBag },
    { id: "anomaly" as const, label: "Anomaly Report", body: `${data.anomalies.length} flagged item${data.anomalies.length === 1 ? "" : "s"} with explanations.`, icon: AlertTriangle },
    { id: "forecast" as const, label: "Forecast Report", body: "Runway, surplus, and near-term outlook notes.", icon: CalendarClock },
  ];

  return (
    <div className="space-y-4">
      <div className="ft-intel-metrics grid gap-3 @3xl:grid-cols-4 @lg:grid-cols-2">
        <Metric accent="indigo" label="Period" value={data.period.label} />
        <Metric accent="rose" label="Expenses" value={formatINR(data.kpis.expenses)} />
        <Metric accent="amber" label="Anomalies" value={String(data.anomalies.length)} />
        <Metric accent="emerald" label="Health" value={`${data.health.score}`} hint={data.health.label} />
      </div>
      <div className="grid gap-4 @5xl:grid-cols-[minmax(0,1.15fr)_0.95fr]">
        <section className="ft-card p-5">
          <div className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-violet-600 dark:text-violet-400" />
            <h2 className="font-bold">Report Studio</h2>
          </div>
          <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">
            Generate evidence-backed reports from the same Python totals the dashboard uses. AI writes narrative, not the numbers.
          </p>
          <div className="mt-4 grid gap-3 @2xl:grid-cols-2">
            {reports.map((item) => {
              const active = kind === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setKind(item.id)}
                  className={cn(
                    "rounded-2xl p-4 text-left ring-1 transition",
                    active
                      ? "bg-violet-600 text-white ring-violet-600"
                      : "bg-violet-50 ring-violet-100 dark:bg-[#0c0c0e] dark:ring-white/8",
                  )}
                >
                  <item.icon className={cn("h-4 w-4", active ? "text-white" : "text-violet-600 dark:text-violet-400")} />
                  <p className="mt-2 text-sm font-bold">{item.label}</p>
                  <p className={cn("mt-1 text-xs", active ? "text-violet-100" : "text-slate-500 dark:text-zinc-400")}>{item.body}</p>
                </button>
              );
            })}
          </div>
          <button
            type="button"
            className="mt-4 inline-flex items-center gap-2 rounded-full bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
            disabled={mutation.isPending}
            onClick={() => mutation.mutate()}
          >
            <Download className="h-4 w-4" />
            {mutation.isPending ? "Generating…" : `Generate ${reports.find((item) => item.id === kind)?.label}`}
          </button>
        </section>
        <section className="ft-card p-5">
          <h2 className="font-bold">Snapshot included in reports</h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">Live twin figures that ground every generated narrative.</p>
          <dl className="mt-3 space-y-2 text-sm">
            <div className="flex justify-between rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
              <dt className="text-slate-500 dark:text-zinc-400">Income</dt>
              <dd className="font-bold tabular-nums">{formatINR(data.kpis.income)}</dd>
            </div>
            <div className="flex justify-between rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
              <dt className="text-slate-500 dark:text-zinc-400">Expenses</dt>
              <dd className="font-bold tabular-nums">{formatINR(data.kpis.expenses)}</dd>
            </div>
            <div className="flex justify-between rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
              <dt className="text-slate-500 dark:text-zinc-400">Net cash flow</dt>
              <dd className="font-bold tabular-nums">{formatINR(data.kpis.net_cash_flow)}</dd>
            </div>
            <div className="flex justify-between rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
              <dt className="text-slate-500 dark:text-zinc-400">Liquid savings</dt>
              <dd className="font-bold tabular-nums">{formatINR(data.kpis.liquid_savings)}</dd>
            </div>
            <div className="flex justify-between rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
              <dt className="text-slate-500 dark:text-zinc-400">Runway</dt>
              <dd className="font-bold">{data.kpis.runway_months ? `${data.kpis.runway_months} mo` : "n/a"}</dd>
            </div>
          </dl>
          <ul className="mt-3 space-y-1 text-[11px] text-slate-500 dark:text-zinc-400">
            {data.data_limitations.slice(0, 2).map((item) => (
              <li key={item}>• {item}</li>
            ))}
          </ul>
        </section>
      </div>
      <div className="grid gap-4 @3xl:grid-cols-3">
        <section className="ft-card p-5">
          <h2 className="font-bold">Category preview</h2>
          <div className="mt-3">
            <SpendDonut data={data.spending_by_category} total={data.kpis.expenses} />
          </div>
        </section>
        <section className="ft-card p-5">
          <h2 className="font-bold">Anomaly preview</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {data.anomalies.length === 0 ? (
              <li className="rounded-2xl bg-emerald-50 px-3 py-2 text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-200">No anomalies to pack into the report.</li>
            ) : (
              data.anomalies.slice(0, 3).map((item) => (
                <li key={item.id} className="rounded-2xl bg-amber-50 px-3 py-2 dark:bg-amber-500/10">
                  <p className="font-semibold">{item.title}</p>
                  <p className="mt-0.5 text-[11px] text-slate-600 dark:text-zinc-300">{item.severity}</p>
                </li>
              ))
            )}
          </ul>
        </section>
        <section className="ft-card p-5">
          <h2 className="font-bold">Insights preview</h2>
          <ul className="mt-3 space-y-2 text-[12px] text-slate-600 dark:text-zinc-300">
            {data.insights.slice(0, 3).map((insight) => (
              <li key={insight.title} className="rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
                <span className="font-semibold text-slate-800 dark:text-zinc-100">{insight.title}.</span> {insight.body}
              </li>
            ))}
          </ul>
        </section>
      </div>
      {mutation.data ? (
        <section className="ft-card overflow-hidden p-5">
          <h3 className="font-bold">Report payload</h3>
          <pre className="mt-3 max-h-96 overflow-auto rounded-2xl bg-slate-950 p-4 text-xs text-slate-100">{JSON.stringify(mutation.data, null, 2)}</pre>
        </section>
      ) : null}
    </div>
  );
}
