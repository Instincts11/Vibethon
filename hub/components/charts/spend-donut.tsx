"use client";

import { Cell, Pie, PieChart, ResponsiveContainer } from "recharts";
import { formatINR } from "@/lib/money";

export function SpendDonut({
  data,
  total,
}: {
  data: { name: string; amount: string; share: number; color: string }[];
  total: string | number | null | undefined;
}) {
  const chartData = data.map((item) => ({ ...item, value: Number(item.amount) }));
  return (
    <div className="flex items-center gap-6">
      <div className="relative h-44 w-44">
        <ResponsiveContainer>
          <PieChart>
            <Pie data={chartData} dataKey="value" innerRadius={52} outerRadius={72} paddingAngle={3}>
              {chartData.map((entry) => (
                <Cell key={entry.name} fill={entry.color} />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <div className="text-center">
            <p className="text-sm font-extrabold text-slate-900 dark:text-zinc-50">{formatINR(total)}</p>
            <p className="text-[11px] text-slate-400 dark:text-zinc-500">Total Expense</p>
          </div>
        </div>
      </div>
      <ul className="space-y-2 text-sm">
        {data.slice(0, 6).map((item) => (
          <li key={item.name} className="flex items-center justify-between gap-6">
            <span className="flex items-center gap-2 text-slate-600 dark:text-zinc-300">
              <i className="h-2.5 w-2.5 rounded-full" style={{ background: item.color }} />
              {item.name}
            </span>
            <span className="font-semibold text-slate-800 dark:text-zinc-100">
              {item.share}% · {formatINR(item.amount)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
