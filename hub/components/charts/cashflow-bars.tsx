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
        <BarChart data={chartData}>
          <CartesianGrid stroke="#f1e9ff" vertical={false} />
          <XAxis dataKey="month" tickLine={false} axisLine={false} />
          <YAxis tickLine={false} axisLine={false} tickFormatter={(value: number) => `₹${Math.round(value / 1000)}k`} />
          <Tooltip formatter={(value) => [`₹${Number(value).toLocaleString("en-IN")}`, ""]} />
          <Bar dataKey="income" fill="#34d399" radius={[8, 8, 0, 0]} />
          <Bar dataKey="expenses" fill="#fb7185" radius={[8, 8, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
