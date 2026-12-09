"use client";

import { useQuery } from "@tanstack/react-query";
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api, type ForecastResponse, type OverviewResponse } from "@/lib/api";
import { formatINR } from "@/lib/money";
import { Metric } from "./shared";

export function ForecastPanel({ data }: { data: OverviewResponse }) {
  const forecast = useQuery({ queryKey: ["intelligence-forecast"], queryFn: () => api.forecasts() });
  const forecastData = forecast.data as ForecastResponse | undefined;
  const trend = data.cashflow_trend.map((point) => ({
    month: point.month,
    net: Number(point.income) - Number(point.expenses),
  }));
  const projection = (forecastData?.projection ?? []).map((point) => ({
    month: point.month,
    balance: Number(point.balance),
  }));
  const surplus = Number(data.kpis.net_cash_flow);

  return (
    <div className="space-y-4">
      <div className="ft-intel-metrics grid gap-3 @3xl:grid-cols-4 @lg:grid-cols-2">
        <Metric accent="emerald" label="Liquid savings" value={formatINR(forecastData?.available_cash ?? data.kpis.liquid_savings)} />
        <Metric accent="sky" label="Runway" value={(forecastData?.runway_months ?? data.kpis.runway_months) ? `${forecastData?.runway_months ?? data.kpis.runway_months} months` : "n/a"} />
        <Metric accent="violet" label="Net cash flow" value={formatINR(data.kpis.net_cash_flow)} tone={surplus >= 0 ? "emerald" : "rose"} />
        <Metric accent="amber" label="Monthly burn" value={forecastData ? formatINR(forecastData.total_monthly) : formatINR(data.kpis.expenses)} hint={forecastData ? "forecast total" : data.period.label} />
      </div>
      <div className="grid gap-4 @5xl:grid-cols-2 @6xl:grid-cols-[1.25fr_1fr_0.9fr]">
        <section className="ft-card p-5">
          <h2 className="font-bold">Cash-flow momentum</h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">Recent net flow used as the baseline for near-term outlook.</p>
          <div className="mt-2 h-52">
            <ResponsiveContainer>
              <AreaChart data={trend}>
                <defs>
                  <linearGradient id="forecast-net-fill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#34d399" stopOpacity={0.28} />
                    <stop offset="100%" stopColor="#34d399" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#94a3b8" }} />
                <YAxis hide />
                <Tooltip formatter={(value) => [formatINR(Number(value)), "Net"]} />
                <Area type="monotone" dataKey="net" stroke="#34d399" strokeWidth={2.5} fill="url(#forecast-net-fill)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>
        <section className="ft-card p-5">
          <h2 className="font-bold">Forward balances</h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">
            {forecast.isPending ? "Loading LiquidityOS projection…" : "Deterministic projection from forecasts API — labeled as simulation, not live balances."}
          </p>
          <div className="mt-2 h-52">
            {projection.length ? (
              <ResponsiveContainer>
                <AreaChart data={projection}>
                  <defs>
                    <linearGradient id="forecast-balance-fill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#7c3aed" stopOpacity={0.28} />
                      <stop offset="100%" stopColor="#7c3aed" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#94a3b8" }} />
                  <YAxis hide />
                  <Tooltip formatter={(value) => [formatINR(Number(value)), "Balance"]} />
                  <Area type="monotone" dataKey="balance" stroke="#7c3aed" strokeWidth={2.5} fill="url(#forecast-balance-fill)" />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <p className="grid h-full place-items-center text-sm text-slate-500 dark:text-zinc-400">Projection unavailable.</p>
            )}
          </div>
        </section>
        <section className="ft-card p-5">
          <h2 className="font-bold">Outlook notes</h2>
          <ul className="mt-3 space-y-3 text-sm">
            <li className="rounded-2xl bg-violet-50 p-3 dark:bg-[#0c0c0e] dark:ring-1 dark:ring-white/8">
              <p className="font-semibold">Runway buffer</p>
              <p className="mt-1 text-slate-600 dark:text-zinc-300">
                Liquid savings cover about {forecastData?.runway_months ?? data.kpis.runway_months ?? "n/a"} months of essential spend at the current burn.
              </p>
            </li>
            <li className="rounded-2xl bg-violet-50 p-3 dark:bg-[#0c0c0e] dark:ring-1 dark:ring-white/8">
              <p className="font-semibold">Period surplus</p>
              <p className="mt-1 text-slate-600 dark:text-zinc-300">
                This period closed {surplus >= 0 ? "with a surplus" : "in deficit"} of {formatINR(Math.abs(surplus))}.
              </p>
            </li>
            <li className="rounded-2xl bg-violet-50 p-3 dark:bg-[#0c0c0e] dark:ring-1 dark:ring-white/8">
              <p className="font-semibold">Stress tests</p>
              <p className="mt-1 text-slate-600 dark:text-zinc-300">Open Simulations → LiquidityOS for salary-delay and job-loss scenarios on this twin.</p>
            </li>
          </ul>
        </section>
      </div>
      <div className="grid gap-4 @3xl:grid-cols-3">
        <section className="ft-card p-5">
          <h2 className="font-bold">Burn breakdown</h2>
          <dl className="mt-3 space-y-2 text-sm">
            <div className="flex justify-between rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
              <dt>Essential</dt>
              <dd className="font-bold tabular-nums">{forecastData ? formatINR(forecastData.essential_monthly) : "—"}</dd>
            </div>
            <div className="flex justify-between rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
              <dt>Discretionary</dt>
              <dd className="font-bold tabular-nums">{forecastData ? formatINR(forecastData.discretionary_monthly) : "—"}</dd>
            </div>
            <div className="flex justify-between rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
              <dt>Total monthly</dt>
              <dd className="font-bold tabular-nums">{forecastData ? formatINR(forecastData.total_monthly) : formatINR(data.kpis.expenses)}</dd>
            </div>
            <div className="flex justify-between rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
              <dt>Monthly inflow</dt>
              <dd className="font-bold tabular-nums">{forecastData ? formatINR(forecastData.monthly_inflow) : formatINR(data.kpis.income)}</dd>
            </div>
          </dl>
        </section>
        <section className="ft-card p-5">
          <h2 className="font-bold">Assumptions in force</h2>
          <ul className="mt-3 space-y-2 text-[12px] text-slate-600 dark:text-zinc-300">
            {(forecastData?.assumptions ?? ["Projection uses last complete month income and expenses as a repeating baseline."]).map((item) => (
              <li key={item} className="rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
                {item}
              </li>
            ))}
          </ul>
        </section>
        <section className="ft-card p-5">
          <h2 className="font-bold">Upcoming obligations</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {data.upcoming_bills.slice(0, 4).map((bill) => (
              <li key={bill.id} className="flex justify-between gap-2 rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
                <span className="truncate font-semibold">{bill.name}</span>
                <span className="shrink-0 font-bold tabular-nums">{formatINR(bill.expected_amount)}</span>
              </li>
            ))}
            {data.upcoming_bills.length === 0 ? <li className="text-slate-500 dark:text-zinc-400">No upcoming bills on the twin.</li> : null}
          </ul>
        </section>
      </div>
    </div>
  );
}
