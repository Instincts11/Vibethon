import Link from "next/link";
import { Landmark, Sparkles, TriangleAlert } from "lucide-react";
import type { OverviewModel } from "./model";

export function TwinSummary({ model }: { model: OverviewModel }) {
  const { data, ledgerRows } = model;
  return (
    <section className="ft-card p-6 sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-3xl">
          <h2 className="text-2xl font-extrabold tracking-tight text-violet-700 dark:text-violet-300 sm:text-3xl">
            How this twin works
          </h2>
          <p className="ft-twin-explainer-copy mt-3 text-sm leading-relaxed text-slate-600 dark:text-zinc-300 sm:text-base">
          Overview never invents balances. Income, expenses, runway, and category shares are computed from your ledger for{" "}
          <span className="font-bold text-violet-700 dark:text-violet-300">{data.period.label}</span>.
            Every card on this page reads the same twin snapshot — no marketing placeholders.
          </p>
        </div>
        <span className="rounded-full bg-violet-50 px-4 py-1.5 text-sm font-semibold text-violet-700 dark:bg-white/5 dark:text-violet-300">
          {data.provenance}
        </span>
      </div>
      <div className="ft-twin-points mt-6 grid gap-4 md:grid-cols-3">
        <div className="flex flex-col rounded-2xl bg-violet-50/90 p-5 dark:bg-white/5">
          <span className="ft-twin-point-icon inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-violet-100 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300">
            <Sparkles className="h-5 w-5" />
          </span>
          <h3 className="mt-4 text-lg font-extrabold text-slate-900 dark:text-zinc-50">Numbers stay deterministic</h3>
          <p className="mt-2 text-[15px] leading-relaxed text-slate-600 dark:text-zinc-300">
            AI writes narrative only. KPI totals, runway, category shares, and cash-flow bars stay in Python ledger math for{" "}
            {data.period.label}.
          </p>
          <p className="mt-4 text-sm font-semibold text-violet-700 dark:text-violet-300">
            As of {data.as_of} · {ledgerRows.length} ledger {ledgerRows.length === 1 ? "row" : "rows"} in view
          </p>
        </div>
        <div className="flex flex-col rounded-2xl bg-violet-50/90 p-5 dark:bg-white/5">
          <span className="ft-twin-point-icon inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
            <TriangleAlert className="h-5 w-5" />
          </span>
          <h3 className="mt-4 text-lg font-extrabold text-slate-900 dark:text-zinc-50">Provenance on every insight</h3>
          <p className="mt-2 text-[15px] leading-relaxed text-slate-600 dark:text-zinc-300">
            Anomalies and insights are labeled with provenance and limitations so you can tell demo synthetic rows from
            confirmed ledger facts.
          </p>
          <p className="mt-4 text-sm font-semibold text-amber-700 dark:text-amber-300">
            {data.anomalies.length} anomalies · {data.insights.length} insights this period
          </p>
        </div>
        <div className="flex flex-col rounded-2xl bg-violet-50/90 p-5 dark:bg-white/5">
          <span className="ft-twin-point-icon inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
            <Landmark className="h-5 w-5" />
          </span>
          <h3 className="mt-4 text-lg font-extrabold text-slate-900 dark:text-zinc-50">Go deeper elsewhere</h3>
          <p className="mt-2 text-[15px] leading-relaxed text-slate-600 dark:text-zinc-300">
            Open Finances for ledger detail, Intelligence for questions, and Simulations for stress tests.
          </p>
          <div className="mt-4 flex flex-wrap gap-2 text-sm font-semibold">
            <Link href="/dashboard/finances" className="text-violet-700 dark:text-violet-300">
              Finances →
            </Link>
            <Link href="/dashboard/intelligence" className="text-violet-700 dark:text-violet-300">
              Intelligence →
            </Link>
            <Link href="/dashboard/simulations" className="text-violet-700 dark:text-violet-300">
              Simulations →
            </Link>
          </div>
        </div>
      </div>
      {data.data_limitations.length ? (
        <div className="ft-limitations mt-6 rounded-2xl bg-amber-50/70 p-4 dark:bg-amber-500/10 sm:p-5">
          <p className="ft-limitations-title text-xs font-bold uppercase tracking-[0.14em] text-amber-700 dark:text-amber-300">Limitations</p>
          <ul className="ft-limitations-list mt-2.5 grid grid-cols-1 gap-2 text-xs leading-snug text-slate-600 dark:text-zinc-300 sm:grid-cols-2 sm:text-[13px] sm:leading-relaxed">
            {data.data_limitations.map((item) => (
              <li key={item} className="ft-limitations-item rounded-xl bg-white/70 px-2.5 py-2 dark:bg-black/20">
                • {item}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
