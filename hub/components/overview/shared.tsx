import Link from "next/link";
import { Wallet } from "lucide-react";
import { Sparkline } from "@/components/charts/sparkline";
import { type OverviewResponse } from "@/lib/api";
import { formatCompactINR, formatINR, moneyToneClass } from "@/lib/money";

export const SUMMARY_PASTELS = [
  "bg-emerald-50 border border-emerald-200 dark:bg-emerald-500/10 dark:border-emerald-500/20",
  "bg-amber-50 border border-amber-200 dark:bg-amber-500/10 dark:border-amber-500/20",
  "bg-violet-50 border border-violet-200 dark:bg-violet-500/10 dark:border-violet-500/20",
  "bg-rose-50 border border-rose-200 dark:bg-rose-500/10 dark:border-rose-500/20",
] as const;

export function SummaryTile({
  icon: Icon,
  label,
  value,
  hint,
  href,
  tone = 0,
}: {
  icon: typeof Wallet;
  label: string;
  value: string;
  hint: string;
  href: string;
  tone?: number;
}) {
  return (
    <Link href={href} className={`ft-stat ft-summary-tile block p-4 transition hover:brightness-[0.98] ${SUMMARY_PASTELS[tone % SUMMARY_PASTELS.length]}`}>
      <div className="flex items-start justify-between gap-2">
        <p className="ft-summary-tile-label text-sm text-slate-500 dark:text-zinc-400">{label}</p>
        <span className="ft-summary-tile-icon grid h-8 w-8 place-items-center rounded-xl bg-white/70 text-violet-600 dark:bg-white/5 dark:text-violet-400">
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <p className="ft-summary-tile-value mt-2 text-xl font-extrabold tracking-tight tabular-nums text-slate-900 dark:text-zinc-50">{value}</p>
      <p className="ft-summary-tile-hint mt-1 truncate text-xs font-medium text-slate-500 dark:text-zinc-400">{hint}</p>
    </Link>
  );
}

export function AllocationBar({
  segments,
}: {
  segments: { label: string; value: number; color: string }[];
}) {
  const usable = segments.filter((segment) => Number.isFinite(segment.value) && segment.value > 0);
  const total = usable.reduce((sum, segment) => sum + segment.value, 0);
  if (!total) {
    return <p className="text-xs text-slate-500 dark:text-zinc-400">No allocation data on twin.</p>;
  }
  return (
    <div>
      <div className="flex h-3 overflow-hidden rounded-full bg-violet-100 dark:bg-violet-500/15">
        {usable.map((segment) => (
          <div
            key={segment.label}
            title={`${segment.label}: ${formatCompactINR(segment.value)}`}
            style={{ width: `${(segment.value / total) * 100}%`, background: segment.color }}
          />
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
        {usable.map((segment) => (
          <span key={segment.label} className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 dark:text-zinc-300">
            <i className="h-2 w-2 rounded-full" style={{ background: segment.color }} />
            {segment.label}
            <span className="tabular-nums text-slate-400 dark:text-zinc-500">{formatCompactINR(segment.value)}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

export function MetricChip({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: "emerald" | "rose" | "violet" | "amber";
}) {
  const tones = {
    emerald: "bg-emerald-50 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300",
    rose: "bg-rose-50 text-rose-800 dark:bg-rose-500/15 dark:text-rose-300",
    violet: "bg-violet-50 text-violet-800 dark:bg-violet-500/15 dark:text-violet-300",
    amber: "bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
  };
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${tones[tone]}`}>
      <span className="opacity-70">{label}</span>
      <span className="tabular-nums font-extrabold">{value}</span>
    </span>
  );
}

export function Pulse({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: "emerald" | "rose" | "violet";
}) {
  const tones = {
    emerald: "text-emerald-700 dark:text-emerald-300",
    rose: "text-rose-600 dark:text-rose-300",
    violet: "text-violet-700 dark:text-violet-300",
  };
  return (
    <div className="rounded-2xl bg-violet-50/70 px-3 py-2.5 dark:bg-white/5">
      <p className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">{label}</p>
      <PulseValue value={value} className={tones[tone]} />
    </div>
  );
}

/** Splits "↑ 4.2% vs previous period" so the suffix can be styled smaller. */
function PulseValue({ value, className }: { value: string; className: string }) {
  const suffix = " vs previous period";
  const cut = value.endsWith(suffix) ? value.length - suffix.length : -1;
  return (
    <p className={`ft-pulse-value mt-0.5 text-sm font-extrabold tabular-nums ${/^[A-Za-z]/.test(value) ? "ft-pulse-word" : ""} ${className}`}>
      {cut >= 0 ? (
        <>
          {value.slice(0, cut)} <span className="ft-pulse-suffix">vs previous period</span>
        </>
      ) : (
        value
      )}
    </p>
  );
}

export function MiniStat({
  label,
  value,
  hint,
  series,
  color,
  details = [],
  footnote,
}: {
  label: string;
  value: string;
  hint?: string;
  series: number[];
  color: string;
  details?: { label: string; value: string }[];
  footnote?: string;
}) {
  return (
    <div className="ft-mini-stat rounded-[22px] bg-white/70 p-4 ring-1 ring-violet-100/80 backdrop-blur-sm dark:bg-white/[0.04] dark:ring-white/10">
      <div className="flex items-start justify-between gap-2">
        <p className="ft-mini-stat-label text-sm font-semibold text-slate-500 dark:text-zinc-400">{label}</p>
        <Sparkline values={series} color={color} wide />
      </div>
      <p className="ft-mini-stat-value mt-2 text-2xl font-extrabold tabular-nums tracking-tight text-slate-900 dark:text-zinc-50">{value}</p>
      {hint ? (
        <p className="ft-mini-stat-hint mt-1 text-sm font-semibold" style={{ color }}>
          {hint}
        </p>
      ) : null}
      {details.length ? (
        <dl className="ft-mini-stat-details mt-3 grid grid-cols-2 gap-2">
          {details.map((item) => (
            <div key={item.label} className="rounded-xl bg-violet-50/80 px-2.5 py-2 dark:bg-white/5">
              <dt className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">{item.label}</dt>
              <dd className="ft-mini-stat-detail-value mt-0.5 text-sm font-extrabold tabular-nums text-slate-800 dark:text-zinc-100">{item.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {footnote ? (
        <p className="ft-mini-stat-footnote mt-3 border-t border-violet-100/80 pt-2 text-[12px] leading-snug text-slate-500 dark:border-white/10 dark:text-zinc-400">
          {footnote}
        </p>
      ) : null}
    </div>
  );
}

export function seriesAvg(values: number[]) {
  const usable = values.filter((value) => Number.isFinite(value));
  if (!usable.length) return 0;
  return usable.reduce((sum, value) => sum + value, 0) / usable.length;
}

export function seriesPeak(values: number[]) {
  const usable = values.filter((value) => Number.isFinite(value));
  if (!usable.length) return 0;
  return Math.max(...usable);
}

export function Stat({ label, value }: { label: string; value: string }) {
  const display = value.startsWith("₹") || Number.isNaN(Number(value)) || /%|month/i.test(value) ? value : formatINR(value);
  const tone = /liabilit/i.test(label)
    ? "text-rose-600 dark:text-rose-300"
    : /asset|liquid|runway|savings/i.test(label)
      ? "text-emerald-600 dark:text-emerald-300"
    : moneyToneClass(value);
  return (
    <div className="rounded-2xl bg-violet-50 p-3 dark:bg-white/5">
      <dt className="text-[11px] text-slate-500 dark:text-zinc-400">{label}</dt>
      <dd className={`mt-0.5 text-sm font-extrabold tabular-nums ${tone}`}>{display}</dd>
    </div>
  );
}

export function buildCategoryRows(
  spending: OverviewResponse["spending_by_category"],
  budgets: { name: string; spent: string; limit: string; progress: number; color: string }[],
) {
  const spendByName = new Map(spending.map((item) => [item.name, item]));
  const budgetNames = new Set(budgets.map((item) => item.name));
  const fromBudgets = budgets.map((budget) => {
    const spent = spendByName.get(budget.name);
    const amount = spent?.amount ?? budget.spent ?? "0";
    const share = spent?.share ?? 0;
    const progress = budget.progress ?? 0;
    const remaining = Math.max(0, Number(budget.limit) - Number(amount));
    return {
      name: budget.name,
      amount,
      color: spent?.color || budget.color || "#7c3aed",
      bar: spent ? Math.max(share, 4) : Math.max(progress, Number(amount) > 0 ? 4 : 2),
      barLabel: spent ? `${share.toFixed(0)}% of spend` : `${Math.round(progress)}% of budget`,
      caption: `Budget ${formatINR(budget.limit)} · ${formatINR(remaining)} left`,
    };
  });
  const extras = spending
    .filter((item) => !budgetNames.has(item.name))
    .map((item) => ({
      name: item.name,
      amount: item.amount,
      color: item.color || "#7c3aed",
      bar: Math.max(item.share, 4),
      barLabel: `${item.share.toFixed(0)}% of spend`,
      caption: "Period spend",
    }));
  if (fromBudgets.length || extras.length) return [...fromBudgets, ...extras].slice(0, 8);
  return spending.slice(0, 8).map((item) => ({
    name: item.name,
    amount: item.amount,
    color: item.color || "#7c3aed",
    bar: Math.max(item.share, 4),
    barLabel: `${item.share.toFixed(0)}% of spend`,
    caption: "Period spend",
  }));
}

export function changeHint(value: number | null) {
  if (value === null || value === undefined) return undefined;
  const prefix = value >= 0 ? "↑" : "↓";
  return `${prefix} ${Math.abs(value).toFixed(1)}% vs previous period`;
}
