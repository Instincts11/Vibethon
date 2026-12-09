import { CashflowBars } from "@/components/charts/cashflow-bars";
import { type OverviewResponse } from "@/lib/api";
import { formatINR, moneyToneClass } from "@/lib/money";
import { KpiStrip, SectionAside } from "./shared";

export function AccountsPanel({ data }: { data: OverviewResponse }) {
  const liquid = data.accounts.filter((item) => item.is_liquid);
  const balanceSeries = data.accounts.map((item) => Math.abs(Number(item.current_balance)));
  const liquidSeries = liquid.map((item) => Number(item.current_balance));
  const expenseSeries = data.cashflow_trend.map((point) => Number(point.expenses));
  return (
    <div className="space-y-4">
      <KpiStrip
        items={[
          { label: "Linked accounts", value: String(data.accounts.length), hint: "on this twin", series: balanceSeries, color: "#7c3aed", wash: "bg-violet-50 border border-violet-200 dark:bg-violet-500/10 dark:border-violet-500/20" },
          { label: "Liquid accounts", value: String(liquid.length), hint: "cash-ready", series: liquidSeries, color: "#059669", wash: "bg-emerald-50 border border-emerald-200 dark:bg-emerald-500/10 dark:border-emerald-500/20" },
          { label: "Liquid savings", value: formatINR(data.kpis.liquid_savings), hint: data.kpis.runway_months ? `${data.kpis.runway_months} mo runway` : "runway n/a", series: liquidSeries, color: "#0ea5e9", wash: "bg-sky-50 border border-sky-200 dark:bg-sky-500/10 dark:border-sky-500/20" },
          { label: "Period expenses", value: formatINR(data.kpis.expenses), hint: data.period.label, series: expenseSeries, color: "#6366f1", wash: "bg-indigo-50 border border-indigo-200 dark:bg-indigo-500/10 dark:border-indigo-500/20" },
        ]}
      />
      <div className="grid items-stretch gap-3 xl:grid-cols-[minmax(0,1fr)_300px]">
        <section className="ft-card flex h-full flex-col overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-violet-50 px-5 py-4 dark:border-white/5">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-zinc-50">Account ledger</h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400">Institution, type, liquidity, and provenance for every linked account.</p>
            </div>
            <span className="rounded-full bg-violet-50 px-3 py-1 text-[11px] font-semibold text-violet-700 dark:bg-white/5 dark:text-violet-300">{data.period.label}</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="text-[11px] uppercase tracking-wide text-slate-400 dark:text-zinc-500">
                <tr>
                  <th className="px-5 py-3">Account</th>
                  <th>Institution</th>
                  <th>Type</th>
                  <th>Liquidity</th>
                  <th className="pr-5 text-right">Balance</th>
                </tr>
              </thead>
              <tbody>
                {data.accounts.map((item) => (
                  <tr key={item.id} className="border-t border-violet-50 dark:border-white/5">
                    <td className="px-5 py-3">
                      <p className="font-semibold text-slate-800 dark:text-zinc-100">{item.name}</p>
                      <p className="text-[10px] uppercase tracking-wide text-slate-400 dark:text-zinc-500">{item.provenance}</p>
                    </td>
                    <td className="text-slate-600 dark:text-zinc-300">{item.institution ?? "—"}</td>
                    <td>
                      <span className="rounded-full bg-violet-50 px-2 py-1 text-[11px] font-semibold text-violet-700 dark:bg-white/5 dark:text-violet-300">{item.account_type}</span>
                    </td>
                    <td className="text-xs font-semibold text-slate-500 dark:text-zinc-400">{item.is_liquid ? "Liquid" : "Illiquid"}</td>
                    <td className={`pr-5 text-right text-[15px] font-extrabold tabular-nums ${moneyToneClass(item.current_balance)}`}>
                      {formatINR(item.current_balance)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <SectionAside
          title="Why accounts matter"
          body="Liquid balances feed runway and Simulations. Credit and loan accounts stay visible so net worth never hides leverage."
          points={[
            "Liquid tags drive LiquidityOS available cash.",
            "Provenance stays on every row — synthetic or manual.",
            "Negative credit balances are liabilities, not spend.",
            "Open Simulations to stress salary delay against liquid cash.",
          ]}
        />
      </div>
      <div className="grid items-stretch gap-3 lg:grid-cols-3">
        <section className="ft-card flex h-full flex-col p-4">
          <h3 className="font-bold text-slate-900 dark:text-zinc-50">Liquidity snapshot</h3>
          <dl className="mt-3 space-y-2 text-sm">
            <div className="flex justify-between rounded-2xl bg-sky-50 px-3 py-2 dark:bg-sky-500/10">
              <dt className="text-slate-500 dark:text-zinc-400">Liquid savings</dt>
              <dd className="font-bold tabular-nums">{formatINR(data.kpis.liquid_savings)}</dd>
            </div>
            <div className="flex justify-between rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
              <dt className="text-slate-500 dark:text-zinc-400">Runway</dt>
              <dd className="font-bold">{data.kpis.runway_months ? `${data.kpis.runway_months} mo` : "n/a"}</dd>
            </div>
            <div className="flex justify-between rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
              <dt className="text-slate-500 dark:text-zinc-400">Net worth</dt>
              <dd className="font-bold tabular-nums">{formatINR(data.kpis.net_worth)}</dd>
            </div>
          </dl>
        </section>
        <section className="ft-card flex h-full flex-col p-4">
          <h3 className="font-bold text-slate-900 dark:text-zinc-50">Cash flow context</h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">How linked accounts are being used this period.</p>
          <div className="mt-2">
            <CashflowBars data={data.cashflow_trend} />
          </div>
        </section>
        <section className="ft-card flex h-full flex-col p-4">
          <h3 className="font-bold text-slate-900 dark:text-zinc-50">Health flags</h3>
          <ul className="mt-3 space-y-2 text-sm text-slate-600 dark:text-zinc-300">
            {data.health.flags.map((flag) => (
              <li key={flag.label} className="ft-health-flag flex items-center gap-2 rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
                <span className={`h-2 w-2 rounded-full ${flag.ok ? "bg-emerald-500" : "bg-amber-400"}`} />
                {flag.label}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
