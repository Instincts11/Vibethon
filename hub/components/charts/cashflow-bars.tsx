"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export function CashflowBars({ data }: { data: { month: string; income: string | number; expenses: string | number }[] }) {
  const chartData = data.map((point) => ({
    month: point.month,
    income: Number(point.income),
    expenses: Number(point.expenses),
  }));
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer>
        <BarChart data={chartData} margin={{ top: 8, right: 8, left: 4, bottom: 4 }}>
          <CartesianGrid stroke="currentColor" className="text-violet-100 dark:text-white/10" vertical={false} />
          <XAxis
            dataKey="month"
            tickLine={false}
            axisLine={false}
            tick={{ fill: "currentColor", fontSize: 13, fontWeight: 600 }}
            className="text-slate-500 dark:text-zinc-400"
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            width={52}
            tick={{ fill: "currentColor", fontSize: 12, fontWeight: 600 }}
            className="text-slate-500 dark:text-zinc-400"
            tickFormatter={(value: number) => `₹${Math.round(value / 1000)}k`}
          />
          <Tooltip
            contentStyle={{
              borderRadius: 12,
              border: "1px solid rgba(139,92,246,0.25)",
              fontSize: 13,
              fontWeight: 600,
            }}
            formatter={(value) => [`₹${Number(value).toLocaleString("en-IN")}`, ""]}
          />
          <Bar dataKey="income" name="Income" fill="#34d399" radius={[8, 8, 0, 0]} />
          <Bar dataKey="expenses" name="Expenses" fill="#fb7185" radius={[8, 8, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
