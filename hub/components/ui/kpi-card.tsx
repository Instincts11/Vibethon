import { cn } from "@/lib/cn";
import { formatINR } from "@/lib/money";
import type { ReactNode } from "react";

const tones = {
  green: "from-emerald-50 to-white text-emerald-700 dark:from-emerald-500/10 dark:to-[#111113] dark:text-emerald-400",
  rose: "from-rose-50 to-white text-rose-600 dark:from-rose-500/10 dark:to-[#111113] dark:text-rose-400",
  violet: "from-violet-50 to-white text-violet-700 dark:from-violet-500/10 dark:to-[#111113] dark:text-violet-300",
  amber: "from-amber-50 to-white text-amber-600 dark:from-amber-500/10 dark:to-[#111113] dark:text-amber-400",
  indigo: "from-indigo-50 to-white text-indigo-700 dark:from-indigo-500/10 dark:to-[#111113] dark:text-indigo-300",
  sky: "from-sky-50 to-white text-sky-700 dark:from-sky-500/10 dark:to-[#111113] dark:text-sky-300",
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
    <div className={cn("ft-card bg-gradient-to-br p-5", tones[tone])}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-slate-500 dark:text-zinc-400">{label}</p>
        {icon}
      </div>
      <p className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-zinc-50">{display}</p>
      {hint ? <p className="mt-2 text-xs font-medium">{hint}</p> : null}
    </div>
  );
}
