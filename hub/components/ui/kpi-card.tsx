import { cn } from "@/lib/cn";
import { formatINR } from "@/lib/money";
import type { ReactNode } from "react";

const tones = {
  green: "bg-emerald-50 border border-emerald-200 text-emerald-700 dark:bg-emerald-500/10 dark:border-emerald-500/20 dark:text-emerald-400",
  rose: "bg-rose-50 border border-rose-200 text-rose-600 dark:bg-rose-500/10 dark:border-rose-500/20 dark:text-rose-400",
  violet: "bg-violet-50 border border-violet-200 text-violet-700 dark:bg-violet-500/10 dark:border-violet-500/20 dark:text-violet-300",
  amber: "bg-amber-50 border border-amber-200 text-amber-600 dark:bg-amber-500/10 dark:border-amber-500/20 dark:text-amber-400",
  indigo: "bg-indigo-50 border border-indigo-200 text-indigo-700 dark:bg-indigo-500/10 dark:border-indigo-500/20 dark:text-indigo-300",
  sky: "bg-sky-50 border border-sky-200 text-sky-700 dark:bg-sky-500/10 dark:border-sky-500/20 dark:text-sky-300",
};

export function KpiCard({
  label,
  value,
  hint,
  tone = "violet",
  icon,
  format = "money",
}: {
  label: string;
  value: string | number | null | undefined;
  hint?: string;
  tone?: keyof typeof tones;
  icon?: ReactNode;
  format?: "money" | "text";
}) {
  const display =
    format === "text" || (typeof value === "string" && /[%A-Za-z]/.test(value))
      ? (value ?? "—")
      : formatINR(value);
  return (
    <div className={cn("ft-stat p-5", tones[tone])}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-slate-500 dark:text-zinc-400">{label}</p>
        {icon}
      </div>
      <p className="mt-3 text-2xl font-extrabold tracking-tight tabular-nums">{display}</p>
      {hint ? <p className="mt-2 text-xs font-medium">{hint}</p> : null}
    </div>
  );
}
