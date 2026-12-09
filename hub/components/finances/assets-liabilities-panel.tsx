import { CashflowBars } from "@/components/charts/cashflow-bars";
import { HealthRing } from "@/components/charts/health-ring";
import { type OverviewResponse } from "@/lib/api";
import { formatINR, moneyToneClass } from "@/lib/money";
import { KpiStrip, SectionAside } from "./shared";

export function AssetsLiabilitiesPanel({ data }: { data: OverviewResponse }) {
  const assetsTotal = Number(data.kpis.total_assets || 0);
  const liabilitiesTotal = Number(data.kpis.total_liabilities || 0);
  const emiTotal = data.liabilities.reduce((sum, item) => sum + Number(item.emi_amount || 0), 0);
  const liquidAccounts = data.accounts.filter((item) => item.is_liquid);
  const rankedAssets = [...data.assets].sort((a, b) => Number(b.current_value) - Number(a.current_value));
  return (
    <div className="space-y-4">
      <KpiStrip
        items={[
          { label: "Total assets", value: formatINR(data.kpis.total_assets), hint: `${data.assets.length} positions`, series: data.assets.map((item) => Number(item.current_value)), color: "#059669", wash: "bg-emerald-50 border border-emerald-200 dark:bg-emerald-500/10 dark:border-emerald-500/20" },
          { label: "Total liabilities", value: formatINR(data.kpis.total_liabilities), hint: `${data.liabilities.length} obligations`, series: data.liabilities.map((item) => Number(item.outstanding_amount)), color: "#e11d48", wash: "bg-rose-50 border border-rose-200 dark:bg-rose-500/10 dark:border-rose-500/20" },
          { label: "Net worth", value: formatINR(data.kpis.net_worth), hint: "assets − liabilities", series: data.cashflow_trend.map((p) => Number(p.income) - Number(p.expenses)), color: "#7c3aed", wash: "bg-violet-50 border border-violet-200 dark:bg-violet-500/10 dark:border-violet-500/20" },
          { label: "Liquid savings", value: formatINR(data.kpis.liquid_savings), hint: data.kpis.runway_months ? `${data.kpis.runway_months} mo runway` : "runway n/a", series: liquidAccounts.map((item) => Number(item.current_balance)), color: "#0ea5e9", wash: "bg-sky-50 border border-sky-200 dark:bg-sky-500/10 dark:border-sky-500/20" },
        ]}
      />
      <div className="grid items-stretch gap-3 xl:grid-cols-[1fr_1fr_300px]">
        <section className="ft-card flex h-full flex-col p-4">
          <h2 className="text-lg font-extrabold text-emerald-700 dark:text-emerald-300">Assets</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">Current values with type, share of assets, and provenance.</p>
          <ul className="mt-4 space-y-2">
            {rankedAssets.map((item) => {
              const value = Number(item.current_value);
              const share = assetsTotal ? (value / assetsTotal) * 100 : 0;
              return (
                <li key={item.id} className="rounded-2xl bg-violet-50/90 px-4 py-3 dark:bg-white/5">
                  <div className="flex justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-semibold text-slate-800 dark:text-zinc-100">{item.name}</p>
                      <p className="text-[10px] uppercase tracking-wide text-slate-400 dark:text-zinc-500">
                        {item.asset_type} · {item.provenance}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-[15px] font-extrabold tabular-nums text-emerald-600 dark:text-emerald-300">{formatINR(item.current_value)}</p>
                      <p className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-300/80">{share.toFixed(1)}% of assets</p>
                    </div>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-violet-100 dark:bg-white/10">
                    <div className="h-full rounded-full bg-emerald-500" style={{ width: `${Math.max(4, Math.min(100, share))}%` }} />
                  </div>
                </li>
              );
            })}
            {rankedAssets.length === 0 ? <li className="text-sm text-slate-500 dark:text-zinc-400">No asset positions on this twin.</li> : null}
          </ul>
        </section>
        <section className="ft-card flex h-full flex-col p-4">
          <h2 className="text-lg font-extrabold text-rose-700 dark:text-rose-300">Liabilities</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">Outstanding balances, EMI where available, and share of liabilities.</p>
          <ul className="mt-4 space-y-2">
            {data.liabilities.map((item) => {
              const value = Number(item.outstanding_amount);
              const share = liabilitiesTotal ? (value / liabilitiesTotal) * 100 : 0;
              return (
                <li key={item.id} className="rounded-2xl bg-violet-50/90 px-4 py-3 dark:bg-white/5">
                  <div className="flex justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-semibold text-slate-800 dark:text-zinc-100">{item.name}</p>
                      <p className="text-[10px] uppercase tracking-wide text-slate-400 dark:text-zinc-500">
                        {item.liability_type}
                        {item.emi_amount ? ` · EMI ${formatINR(item.emi_amount)}` : ""} · {item.provenance}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-[15px] font-extrabold tabular-nums text-rose-600 dark:text-rose-300">{formatINR(item.outstanding_amount)}</p>
                      <p className="text-[10px] font-semibold text-rose-600 dark:text-rose-300/80">{share.toFixed(1)}% of liabilities</p>
                    </div>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-violet-100 dark:bg-white/10">
                    <div className="h-full rounded-full bg-rose-500" style={{ width: `${Math.max(4, Math.min(100, share))}%` }} />
                  </div>
                </li>
              );
            })}
            {data.liabilities.length === 0 ? <li className="text-sm text-slate-500 dark:text-zinc-400">No liabilities on this twin.</li> : null}
          </ul>
          {emiTotal > 0 ? (
            <p className="mt-4 rounded-2xl bg-violet-50/90 px-3 py-2 text-[12px] font-semibold text-rose-600 dark:bg-white/5 dark:text-rose-300">
              Scheduled EMI total {formatINR(emiTotal)} / month across liability rows with EMI set.
            </p>
          ) : null}
        </section>
        <SectionAside
          title="Leverage checks"
          body="EMIs and credit lines affect Simulations even when they are not this period’s cash outflow."
          points={[
            `${liquidAccounts.length} liquid accounts feed runway.`,
            "New EMI scenarios live under Simulations.",
            "Goals should not raid emergency liquid savings.",
            "Import keeps asset marks separate from spend.",
          ]}
        />
      </div>
      <div className="grid items-stretch gap-3 xl:grid-cols-[1.1fr_1fr_0.9fr]">
        <section className="ft-card flex h-full flex-col p-4">
          <h2 className="text-lg font-extrabold text-violet-700 dark:text-violet-300">Balance sheet reading</h2>
          <p className="mt-2 text-[13px] leading-relaxed text-slate-600 dark:text-zinc-300">
            Net worth equals assets minus liabilities on this twin. Liquid savings are the cash-ready subset used for runway — not a second invented pile.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-6">
            <HealthRing score={data.health.score} label={data.health.label} />
            <ul className="min-w-[180px] space-y-2 text-sm">
              {data.health.flags.slice(0, 4).map((flag) => (
                <li key={flag.label} className="ft-health-flag flex items-center gap-2 text-slate-600 dark:text-zinc-300">
                  <span className={`h-2 w-2 rounded-full ${flag.ok ? "bg-emerald-500" : "bg-amber-400"}`} />
                  {flag.label}
                </li>
              ))}
            </ul>
          </div>
        </section>
        <section className="ft-card flex h-full flex-col p-4">
          <h2 className="font-bold text-slate-900 dark:text-zinc-50">Liquid accounts</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">Balances that roll into liquid savings / runway.</p>
          <ul className="mt-3 space-y-2">
            {liquidAccounts.map((account) => (
              <li key={account.id} className="flex items-center justify-between gap-3 rounded-2xl bg-sky-50 px-3 py-2.5 dark:bg-sky-500/10">
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-semibold text-slate-800 dark:text-zinc-100">{account.name}</p>
                  <p className="text-[10px] uppercase tracking-wide text-slate-400 dark:text-zinc-500">
                    {account.institution ?? account.account_type} · {account.provenance}
                  </p>
                </div>
                <span className={`shrink-0 text-[14px] font-extrabold tabular-nums ${moneyToneClass(account.current_balance)}`}>{formatINR(account.current_balance)}</span>
              </li>
            ))}
          </ul>
        </section>
        <section className="ft-card flex h-full flex-col p-4">
          <h2 className="font-bold text-slate-900 dark:text-zinc-50">Composition</h2>
          <dl className="mt-3 space-y-2 text-sm">
            <div className="rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
              <dt className="text-xs text-slate-500 dark:text-zinc-400">Assets</dt>
              <dd className="mt-1 font-extrabold tabular-nums text-emerald-700 dark:text-emerald-300">{formatINR(data.kpis.total_assets)}</dd>
            </div>
            <div className="rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
              <dt className="text-xs text-slate-500 dark:text-zinc-400">Liabilities</dt>
              <dd className="mt-1 font-extrabold tabular-nums text-rose-700 dark:text-rose-300">{formatINR(data.kpis.total_liabilities)}</dd>
            </div>
            <div className="rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
              <dt className="text-xs text-slate-500 dark:text-zinc-400">Net worth</dt>
              <dd className="mt-1 font-extrabold tabular-nums text-violet-700 dark:text-violet-300">{formatINR(data.kpis.net_worth)}</dd>
            </div>
            <div className="rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
              <dt className="text-xs text-slate-500 dark:text-zinc-400">Period net cash flow</dt>
              <dd className="mt-1 font-extrabold tabular-nums">{formatINR(data.kpis.net_cash_flow)}</dd>
            </div>
          </dl>
        </section>
      </div>
      <div className="grid items-stretch gap-3 xl:grid-cols-[1.15fr_0.95fr_0.9fr]">
        <section className="ft-card flex h-full flex-col p-4">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-zinc-50">Cash flow vs balance sheet</h2>
            <span className="rounded-full bg-violet-50 px-3 py-1 text-[11px] font-semibold text-violet-700 dark:bg-white/5 dark:text-violet-300">{data.period.label}</span>
          </div>
          <p className="mb-3 text-xs text-slate-500 dark:text-zinc-400">Period income and expenses — separate from asset marks, but they decide how fast liquid savings rebuild.</p>
          <CashflowBars data={data.cashflow_trend} />
        </section>
        <section className="ft-card flex h-full flex-col p-4">
          <h2 className="font-bold text-slate-900 dark:text-zinc-50">Goals drawing on liquidity</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">Targets on the twin that compete with emergency liquid savings.</p>
          <ul className="mt-3 space-y-2">
            {data.goals.map((goal) => (
              <li key={goal.id} className="rounded-2xl bg-violet-50 px-3 py-2.5 dark:bg-white/5">
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="font-semibold text-slate-800 dark:text-zinc-100">{goal.name}</span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-300">{Math.round(goal.progress)}%</span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white dark:bg-black/30">
                  <div className="h-full rounded-full bg-emerald-500" style={{ width: `${Math.min(100, goal.progress)}%` }} />
                </div>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-zinc-400">
                  {formatINR(goal.current_amount)} / {formatINR(goal.target_amount)}
                </p>
              </li>
            ))}
            {data.goals.length === 0 ? <li className="text-sm text-slate-500 dark:text-zinc-400">No goals linked yet.</li> : null}
          </ul>
        </section>
        <section className="ft-card flex h-full flex-col p-4">
          <h2 className="font-bold text-slate-900 dark:text-zinc-50">Obligations calendar</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">Recurring bills plus liability EMI context.</p>
          <ul className="mt-3 space-y-2 text-sm">
            {data.upcoming_bills.slice(0, 4).map((bill) => (
              <li key={bill.id} className="flex justify-between gap-2 rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
                <span className="truncate font-semibold">{bill.name}</span>
                <span className="shrink-0 font-bold tabular-nums">{formatINR(bill.expected_amount)}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-3 space-y-2 text-sm">
            <div className="flex justify-between rounded-2xl bg-rose-50 px-3 py-2 dark:bg-rose-500/10">
              <dt className="text-slate-500 dark:text-zinc-400">EMI total</dt>
              <dd className="font-bold tabular-nums text-rose-700 dark:text-rose-300">{formatINR(emiTotal)}</dd>
            </div>
            <div className="flex justify-between rounded-2xl bg-sky-50 px-3 py-2 dark:bg-sky-500/10">
              <dt className="text-slate-500 dark:text-zinc-400">Liquid savings</dt>
              <dd className="font-bold tabular-nums text-sky-700 dark:text-sky-300">{formatINR(data.kpis.liquid_savings)}</dd>
            </div>
            <div className="flex justify-between rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
              <dt className="text-slate-500 dark:text-zinc-400">Runway</dt>
              <dd className="font-bold">{data.kpis.runway_months ? `${data.kpis.runway_months} mo` : "n/a"}</dd>
            </div>
          </dl>
        </section>
      </div>
    </div>
  );
}
