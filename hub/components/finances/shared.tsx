import { Sparkline } from "@/components/charts/sparkline";
import { inkStyle } from "@/lib/ink";

export const LEDGER_TABS = ["Recent Transactions", "Upcoming Bills", "Recurring Payments", "Anomalies", "Import History"] as const;

export function KpiStrip({
  items,
}: {
  items: { label: string; value: string; hint?: string; series: number[]; color: string; wash: string }[];
}) {
  return (
    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
      {items.map((item) => (
        <div key={item.label} className={`ft-stat p-4 ${item.wash}`}>
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-zinc-400">{item.label}</p>
          <div className="mt-2 flex items-end justify-between gap-2">
            <p className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-zinc-50">{item.value}</p>
            <Sparkline values={item.series} color={item.color} />
          </div>
          {item.hint ? (
            <p className="ft-ink mt-2 text-xs font-semibold" style={inkStyle(item.color)}>
              {item.hint}
            </p>
          ) : null}
        </div>
      ))}
    </div>
  );
}

export function SectionAside({
  title,
  body,
  points,
}: {
  title: string;
  body: string;
  points: string[];
}) {
  return (
    <aside className="flex h-full min-h-0">
      <div className="ft-card flex h-full w-full flex-col p-4">
        <h3 className="text-lg font-extrabold tracking-tight text-violet-700 dark:text-violet-300">{title}</h3>
        <p className="mt-2 text-[13px] leading-relaxed text-slate-600 dark:text-zinc-300">{body}</p>
        <ul className="mt-4 flex flex-1 flex-col justify-evenly gap-2">
          {points.map((point) => (
            <li key={point} className="rounded-2xl bg-violet-50 px-3 py-2.5 text-[12px] leading-snug text-slate-600 dark:bg-white/5 dark:text-zinc-300">
              {point}
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}

export function pct(value: number | null) {
  if (value === null || value === undefined) return undefined;
  return `${value >= 0 ? "↑" : "↓"} ${Math.abs(value).toFixed(1)}% vs prior period`;
}

export function prettyDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}
