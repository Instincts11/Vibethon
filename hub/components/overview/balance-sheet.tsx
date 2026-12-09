import { Landmark, Scale } from "lucide-react";
import { formatINR } from "@/lib/money";
import type { OverviewModel } from "./model";

export function BalanceSheetRow({ model }: { model: OverviewModel }) {
  const { data } = model;
  return (
    <div className="grid gap-3 xl:grid-cols-2">
      <section className="ft-card p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-bold">
            <Landmark className="h-4 w-4 text-emerald-600" /> Assets
          </h2>
          <span className="text-sm font-extrabold tabular-nums text-emerald-700 dark:text-emerald-300">
            {formatINR(data.kpis.total_assets)}
          </span>
        </div>
        <ul className="space-y-2">
          {data.assets.length === 0 ? (
            <li className="text-sm text-slate-500 dark:text-zinc-400">No assets recorded.</li>
          ) : (
            data.assets.slice(0, 8).map((asset) => (
              <li key={asset.id} className="flex items-center justify-between gap-3 rounded-2xl bg-emerald-50/70 px-3 py-2.5 dark:bg-emerald-500/10">
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-semibold text-slate-800 dark:text-zinc-100">{asset.name}</p>
                  <p className="text-[10px] font-medium uppercase tracking-wide text-emerald-700 dark:text-emerald-300/70">
                    {asset.asset_type} · {asset.provenance}
                  </p>
                </div>
                <span className="shrink-0 text-sm font-extrabold tabular-nums text-emerald-700 dark:text-emerald-300">
                  {formatINR(asset.current_value)}
                </span>
              </li>
            ))
          )}
        </ul>
      </section>

      <section className="ft-card p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-bold">
            <Scale className="h-4 w-4 text-rose-600" /> Liabilities
          </h2>
          <span className="text-sm font-extrabold tabular-nums text-rose-600 dark:text-rose-300">
            {formatINR(data.kpis.total_liabilities)}
          </span>
        </div>
        <ul className="space-y-2">
          {data.liabilities.length === 0 ? (
            <li className="text-sm text-slate-500 dark:text-zinc-400">No liabilities recorded.</li>
          ) : (
            data.liabilities.slice(0, 8).map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-3 rounded-2xl bg-rose-50/70 px-3 py-2.5 dark:bg-rose-500/10">
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-semibold text-slate-800 dark:text-zinc-100">{item.name}</p>
                  <p className="text-[10px] font-medium uppercase tracking-wide text-rose-700 dark:text-rose-300/70">
                    {item.liability_type}
                    {item.emi_amount ? ` · EMI ${formatINR(item.emi_amount)}` : ""}
                  </p>
                </div>
                <span className="shrink-0 text-sm font-extrabold tabular-nums text-rose-600 dark:text-rose-300">
                  {formatINR(item.outstanding_amount)}
                </span>
              </li>
            ))
          )}
        </ul>
      </section>
    </div>
  );
}
