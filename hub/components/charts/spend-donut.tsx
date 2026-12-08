"use client";

import { Cell, Pie, PieChart, ResponsiveContainer } from "recharts";
import { formatINR } from "@/lib/money";

export function SpendDonut({
  data,
  total,
  fill = false,
}: {
  data: { name: string; amount: string; share: number; color: string }[];
  total: string | number | null | undefined;
  fill?: boolean;
}) {
  const chartData = data
    .map((item) => ({ ...item, value: Math.max(Number(item.amount), 0) }))
    .filter((item) => item.value > 0);
  const legend = data.length ? data : chartData;

  return (
    <div className={`ft-spend-donut ${fill ? "flex h-full min-h-0 flex-1 flex-col gap-3" : "flex flex-col gap-3"}`}>
      <div className="ft-spend-donut-total-mobile">
        <p className="text-base font-extrabold tabular-nums text-slate-900 dark:text-zinc-50">{formatINR(total)}</p>
        <p className="mt-0.5 text-xs font-semibold text-slate-500 dark:text-zinc-400">Total Expense</p>
      </div>
      <div className={fill ? "flex min-h-0 flex-1 flex-wrap items-stretch gap-5" : "ft-spend-donut-body flex flex-wrap items-center gap-4"}>
        <div className="ft-spend-donut-chart relative h-40 w-40 shrink-0 self-center">
          <ResponsiveContainer>
            <PieChart>
              <Pie
                data={chartData.length ? chartData : [{ name: "No spend", value: 1, color: "#a78bfa" }]}
                dataKey="value"
                innerRadius={48}
                outerRadius={68}
                paddingAngle={chartData.length > 1 ? 3 : 0}
              >
                {(chartData.length ? chartData : [{ name: "No spend", color: "#a78bfa" }]).map((entry) => (
                  <Cell key={entry.name} fill={entry.color || "#7c3aed"} />
                ))}
              </Pie>
            </PieChart>
          </ResponsiveContainer>
          <div className="ft-spend-donut-center pointer-events-none absolute inset-0 grid place-items-center">
            <div className="text-center px-2">
              <p className="text-sm font-extrabold tabular-nums text-slate-900 dark:text-zinc-50">{formatINR(total)}</p>
              <p className="text-[10px] font-semibold leading-tight text-slate-500 dark:text-zinc-400">Total Expense</p>
            </div>
          </div>
        </div>
        <ul
          className={
            fill
              ? "ft-spend-donut-legend flex min-w-0 flex-1 basis-48 flex-col justify-evenly gap-1 text-sm"
              : "ft-spend-donut-legend min-w-0 flex-1 basis-48 space-y-1.5 text-sm"
          }
        >
          {legend.length === 0 ? (
            <li className="text-slate-500 dark:text-zinc-400">No category spend in this range.</li>
          ) : (
            legend.slice(0, 6).map((item) => (
              <li key={item.name} className={fill ? "rounded-xl px-1 py-1 dark:bg-transparent" : "flex items-center justify-between gap-3"}>
                <div className="flex w-full min-w-0 items-center justify-between gap-3">
                  <span className="flex min-w-0 items-center gap-2 text-slate-600 dark:text-zinc-300">
                    <i className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: item.color || "#7c3aed" }} />
                    <span className="truncate">{item.name}</span>
                  </span>
                  <span className="shrink-0 font-semibold tabular-nums text-slate-800 dark:text-zinc-100">
                    {Number(item.share).toFixed(0)}% · {formatINR(item.amount)}
                  </span>
                </div>
                {fill ? (
                  <div className="mt-1 h-1 overflow-hidden rounded-full bg-violet-50 dark:bg-white/5">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${Math.max(4, item.share)}%`, background: item.color || "#7c3aed" }}
                    />
                  </div>
                ) : null}
              </li>
            ))
          )}
        </ul>
      </div>
    </div>
  );
}
