import {
  AlertTriangle,
  CalendarClock,
  PiggyBank,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  Target,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/cn";

export const MERCHANT_COLORS = ["#f97316", "#e11d48", "#7c3aed", "#0ea5e9", "#94a3b8"];

export function insightIcon(item: { kind?: string; title?: string }): LucideIcon {
  const key = `${item.kind ?? ""} ${item.title ?? ""}`.toLowerCase();
  if (key.includes("spend") || key.includes("spending")) return TrendingUp;
  if (key.includes("bill") || key.includes("recurring")) return CalendarClock;
  if (key.includes("unusual") || key.includes("anomal")) return AlertTriangle;
  if (key.includes("saving") || key.includes("surplus") || key.includes("suggestion")) return PiggyBank;
  return Sparkles;
}

export const METRIC_PASTELS = {
  violet: "bg-violet-50 border border-violet-200 dark:bg-violet-500/10 dark:border-violet-500/20",
  indigo: "bg-indigo-50 border border-indigo-200 dark:bg-indigo-500/10 dark:border-indigo-500/20",
  fuchsia: "bg-fuchsia-50 border border-fuchsia-200 dark:bg-fuchsia-500/10 dark:border-fuchsia-500/20",
  purple: "bg-purple-50 border border-purple-200 dark:bg-purple-500/10 dark:border-purple-500/20",
  sky: "bg-sky-50 border border-sky-200 dark:bg-sky-500/10 dark:border-sky-500/20",
  amber: "bg-amber-50 border border-amber-200 dark:bg-amber-500/10 dark:border-amber-500/20",
  emerald: "bg-emerald-50 border border-emerald-200 dark:bg-emerald-500/10 dark:border-emerald-500/20",
  pink: "bg-pink-50 border border-pink-200 dark:bg-pink-500/10 dark:border-pink-500/20",
  rose: "bg-rose-50 border border-rose-200 dark:bg-rose-500/10 dark:border-rose-500/20",
} as const;

export function Metric({
  label,
  value,
  hint,
  tone,
  accent = "violet",
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: "rose" | "emerald";
  accent?: keyof typeof METRIC_PASTELS;
}) {
  return (
    <div className={cn("ft-intel-metric ft-stat p-3.5", METRIC_PASTELS[accent])}>
      <p
        className={cn(
          "text-lg font-extrabold tracking-tight",
          tone === "rose"
            ? "text-rose-700 dark:text-rose-300"
            : tone === "emerald"
              ? "text-emerald-700 dark:text-emerald-300"
              : "text-slate-900 dark:text-zinc-50",
        )}
      >
        {value}
      </p>
      <p className="mt-1 text-[11px] font-medium text-slate-500 dark:text-zinc-400">{hint || label}</p>
      {hint ? <p className="text-[11px] text-slate-400 dark:text-zinc-500">{label}</p> : null}
    </div>
  );
}

export function Action({
  icon: Icon,
  title,
  body,
  onClick,
}: {
  icon: typeof Target;
  title: string;
  body: string;
  onClick: () => void;
}) {
  return (
    <button type="button" onClick={onClick} className="ft-intel-action rounded-2xl bg-violet-50/80 p-3 text-left ring-1 ring-violet-100 dark:bg-[#0c0c0e] dark:ring-white/8">
      <Icon className="h-4 w-4 text-violet-600 dark:text-violet-400" />
      <p className="mt-2 text-xs font-bold">{title}</p>
      <p className="mt-1 text-[11px] leading-snug text-slate-500 dark:text-zinc-400">{body}</p>
    </button>
  );
}

export function InsightGlyph({ kind }: { kind: string }) {
  if (/bill|recurring/i.test(kind)) return <RefreshCw className="mt-0.5 h-3.5 w-3.5 shrink-0 text-violet-600 dark:text-violet-400" />;
  if (/anomal/i.test(kind)) return <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />;
  if (/save|health/i.test(kind)) return <TrendingUp className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />;
  return <ShoppingBag className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />;
}
