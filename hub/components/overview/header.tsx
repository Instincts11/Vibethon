import { DateRangePicker } from "@/components/ui/date-range-picker";
import type { OverviewModel } from "./model";

export function OverviewHeader({ model }: { model: OverviewModel }) {
  const { data, firstName, greeting, range, setRange, isFetching, ledgerRows } = model;
  return (
      <div className="relative flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-xl">
          <div className="ft-twin-chips flex flex-wrap items-center gap-2">
            <span className="ft-chip">Live twin</span>
            <span className="rounded-full bg-white/80 px-3 py-1 text-xs font-semibold text-slate-500 ring-1 ring-violet-100 dark:bg-white/5 dark:text-zinc-400 dark:ring-white/10">
              As of {data.as_of}
            </span>
            <span className="rounded-full bg-white/80 px-3 py-1 text-xs font-semibold text-slate-500 ring-1 ring-violet-100 dark:bg-white/5 dark:text-zinc-400 dark:ring-white/10">
              {data.accounts.length} accounts · {ledgerRows.length} ledger {ledgerRows.length === 1 ? "row" : "rows"}
            </span>
          </div>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900 dark:text-zinc-50 sm:text-4xl">
            {greeting}, {firstName}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-500 dark:text-zinc-400">
            Snapshot for <span className="font-semibold text-violet-700 dark:text-violet-300">{data.period.label}</span>
            {" — "}every figure below comes from your twin ledger.
          </p>
      </div>
      <DateRangePicker
        label={data.period.label}
        applied={{ start: data.period.start, end: data.period.end }}
        busy={isFetching && Boolean(range)}
        onSubmit={setRange}
      />
    </div>
  );
}
