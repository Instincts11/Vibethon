import { Target } from "lucide-react";
import { CashflowBars } from "@/components/charts/cashflow-bars";
import { HealthRing } from "@/components/charts/health-ring";
import { SpendDonut } from "@/components/charts/spend-donut";
import { type OverviewResponse } from "@/lib/api";
import { formatINR } from "@/lib/money";
import { KpiStrip, SectionAside } from "./shared";

export function GoalsPanel({ data }: { data: OverviewResponse }) {
  const avg = data.goals.length ? Math.round(data.goals.reduce((sum, goal) => sum + goal.progress, 0) / data.goals.length) : 0;
  const ranked = [...data.goals].sort((a, b) => a.progress - b.progress);
  const farthest = ranked[0];
  const closest = ranked[ranked.length - 1];
  const remainingTotal = data.goals.reduce((sum, goal) => sum + Math.max(0, Number(goal.target_amount) - Number(goal.current_amount)), 0);
  const fundedTotal = data.goals.reduce((sum, goal) => sum + Number(goal.current_amount || 0), 0);
  const targetTotal = data.goals.reduce((sum, goal) => sum + Number(goal.target_amount || 0), 0);
  return (
    <div className="space-y-4">
      <KpiStrip
        items={[
          { label: "Active goals", value: String(data.goals.length), hint: "on this twin", series: data.goals.map((goal) => goal.progress), color: "#7c3aed", wash: "bg-violet-50 border border-violet-200 dark:bg-violet-500/10 dark:border-violet-500/20" },
          { label: "Avg progress", value: `${avg}%`, hint: closest ? `lead: ${closest.name}` : "across goals", series: data.goals.map((goal) => goal.progress), color: "#059669", wash: "bg-emerald-50 border border-emerald-200 dark:bg-emerald-500/10 dark:border-emerald-500/20" },
          { label: "Still to fund", value: formatINR(remainingTotal), hint: "sum of gaps", series: data.goals.map((goal) => Math.max(0, Number(goal.target_amount) - Number(goal.current_amount))), color: "#d97706", wash: "bg-amber-50 border border-amber-200 dark:bg-amber-500/10 dark:border-amber-500/20" },
          { label: "Liquid savings", value: formatINR(data.kpis.liquid_savings), hint: data.kpis.savings_rate ? `${data.kpis.savings_rate}% savings rate` : data.period.label, series: data.cashflow_trend.map((p) => Number(p.income) - Number(p.expenses)), color: "#0ea5e9", wash: "bg-sky-50 border border-sky-200 dark:bg-sky-500/10 dark:border-sky-500/20" },
        ]}
      />
      <div className="grid items-stretch gap-3 xl:grid-cols-[minmax(0,1.15fr)_0.95fr_300px]">
        <section className="ft-card flex h-full flex-col p-4">
          <h2 className="text-lg font-extrabold text-slate-900 dark:text-zinc-50">Goals tracker</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">Progress against target balances stored on your twin — never projected wishful fills.</p>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {data.goals.map((goal) => {
              const remaining = Math.max(0, Number(goal.target_amount) - Number(goal.current_amount));
              return (
                <div key={goal.id} className="rounded-2xl bg-violet-50 p-4 dark:bg-white/5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="inline-flex items-center gap-2 text-[13px] font-semibold text-slate-800 dark:text-zinc-100">
                      <Target className="h-4 w-4 text-violet-500" />
                      {goal.name}
                    </p>
                    <span className="text-[12px] font-bold text-emerald-600 dark:text-emerald-300">{Math.round(goal.progress)}%</span>
                  </div>
                  <p className="mt-2 text-[15px] font-extrabold tabular-nums text-slate-900 dark:text-zinc-50">
                    {formatINR(goal.current_amount)} <span className="text-xs font-semibold text-slate-400 dark:text-zinc-500">/ {formatINR(goal.target_amount)}</span>
                  </p>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-white dark:bg-black/30">
                    <div className="h-full rounded-full bg-emerald-500" style={{ width: `${Math.min(100, goal.progress)}%` }} />
                  </div>
                  <p className="mt-2 text-[11px] font-semibold text-slate-500 dark:text-zinc-400">
                    {remaining > 0 ? `${formatINR(remaining)} left to target` : "Target reached on the twin"}
                  </p>
                </div>
              );
            })}
            {data.goals.length === 0 ? <p className="text-sm text-slate-500 dark:text-zinc-400">No goals configured on this twin yet.</p> : null}
          </div>
        </section>
        <section className="ft-card flex h-full flex-col overflow-hidden">
          <div className="border-b border-violet-50 px-5 py-4 dark:border-white/5">
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-zinc-50">Priority by progress</h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400">Lowest % first — useful when choosing what to top up.</p>
          </div>
          <ul className="divide-y divide-violet-50 dark:divide-white/5">
            {ranked.map((goal, index) => (
              <li key={goal.id} className="flex items-center justify-between gap-3 px-5 py-3">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-violet-600 text-[11px] font-bold text-white">{index + 1}</span>
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-semibold text-slate-800 dark:text-zinc-100">{goal.name}</p>
                    <p className="text-[10px] uppercase tracking-wide text-slate-400 dark:text-zinc-500">
                      {formatINR(goal.current_amount)} of {formatINR(goal.target_amount)}
                    </p>
                  </div>
                </div>
                <span className="text-[13px] font-extrabold tabular-nums text-emerald-600 dark:text-emerald-300">{Math.round(goal.progress)}%</span>
              </li>
            ))}
          </ul>
        </section>
        <SectionAside
          title="Goal playbook"
          body="Fund emergency and runway goals before discretionary targets. Household shared goals stay under HouseholdIQ."
          points={[
            farthest ? `Farthest behind: ${farthest.name} at ${Math.round(farthest.progress)}%.` : "Add a goal to start tracking.",
            "Progress uses current_amount / target_amount from the twin.",
            "Stress timelines in Simulations before locking transfers.",
            "Ask FinTwin which goal is farthest behind.",
          ]}
        />
      </div>
      <div className="grid items-stretch gap-3 lg:grid-cols-3">
        <section className="ft-card flex h-full flex-col p-4">
          <h3 className="font-bold text-slate-900 dark:text-zinc-50">Funding capacity</h3>
          <dl className="mt-3 space-y-2 text-sm">
            <div className="flex justify-between rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
              <dt className="text-slate-500 dark:text-zinc-400">Funded so far</dt>
              <dd className="font-bold tabular-nums">{formatINR(fundedTotal)}</dd>
            </div>
            <div className="flex justify-between rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
              <dt className="text-slate-500 dark:text-zinc-400">All targets</dt>
              <dd className="font-bold tabular-nums">{formatINR(targetTotal)}</dd>
            </div>
            <div className="flex justify-between rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
              <dt className="text-slate-500 dark:text-zinc-400">Liquid savings</dt>
              <dd className="font-bold tabular-nums">{formatINR(data.kpis.liquid_savings)}</dd>
            </div>
            <div className="flex justify-between rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
              <dt className="text-slate-500 dark:text-zinc-400">Period surplus</dt>
              <dd className="font-bold tabular-nums">{formatINR(data.kpis.net_cash_flow)}</dd>
            </div>
          </dl>
          <p className="mt-3 text-[11px] leading-relaxed text-slate-500 dark:text-zinc-400">Liquid savings fund runway first — do not treat the full pile as available for discretionary goals.</p>
        </section>
        <section className="ft-card flex h-full flex-col p-4">
          <h3 className="font-bold text-slate-900 dark:text-zinc-50">Cash-flow backdrop</h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">Income vs expenses for {data.period.label} — context for monthly transfers.</p>
          <div className="mt-3">
            <CashflowBars data={data.cashflow_trend} />
          </div>
        </section>
        <section className="ft-card flex h-full flex-col p-4">
          <h3 className="font-bold text-slate-900 dark:text-zinc-50">Related twin signals</h3>
          <ul className="mt-3 space-y-2 text-[12px] leading-snug text-slate-600 dark:text-zinc-300">
            <li className="rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
              Savings rate {data.kpis.savings_rate ? `${data.kpis.savings_rate}%` : "n/a"} this period.
            </li>
            <li className="rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
              Runway {data.kpis.runway_months ? `${data.kpis.runway_months} months` : "n/a"} from liquid savings.
            </li>
            {data.upcoming_bills.slice(0, 2).map((bill) => (
              <li key={bill.id} className="rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
                Upcoming {bill.name}: {formatINR(bill.expected_amount)}
                {bill.next_date ? ` · ${bill.next_date}` : ""}
              </li>
            ))}
            {data.insights.slice(0, 1).map((insight) => (
              <li key={insight.title} className="rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
                <span className="font-semibold text-slate-800 dark:text-zinc-100">{insight.title}.</span> {insight.body}
              </li>
            ))}
          </ul>
        </section>
      </div>
      <div className="grid items-stretch gap-3 xl:grid-cols-3">
        <section className="ft-card flex h-full flex-col p-4">
          <h2 className="text-lg font-extrabold text-slate-900 dark:text-zinc-50">Spend mix while saving</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">Where period expenses went — competition for goal transfers.</p>
          <div className="mt-3">
            <SpendDonut data={data.spending_by_category} total={data.kpis.expenses} />
          </div>
        </section>
        <section className="ft-card flex h-full flex-col p-4">
          <h2 className="font-bold text-slate-900 dark:text-zinc-50">Budget headroom nearby</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">Active budget lines — freeing a line can unlock goal funding.</p>
          <ul className="mt-3 space-y-2">
            {(data.budgets[0]?.categories ?? []).map((item) => (
              <li key={item.name} className="rounded-2xl bg-violet-50 px-3 py-2.5 dark:bg-white/5">
                <div className="flex justify-between text-sm">
                  <span className="font-semibold">{item.name}</span>
                  <span className="font-bold">{Math.round(item.progress)}%</span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white dark:bg-black/30">
                  <div className="h-full rounded-full" style={{ width: `${Math.min(100, item.progress)}%`, background: item.color || "#7c3aed" }} />
                </div>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-zinc-400">
                  {formatINR(item.spent)} / {formatINR(item.limit)}
                </p>
              </li>
            ))}
            {(data.budgets[0]?.categories ?? []).length === 0 ? (
              <li className="text-sm text-slate-500 dark:text-zinc-400">No budget lines to compare against.</li>
            ) : null}
          </ul>
        </section>
        <section className="ft-card flex h-full flex-col p-4">
          <h2 className="font-bold text-slate-900 dark:text-zinc-50">Health & anomalies</h2>
          <div className="mt-3 flex flex-wrap items-center gap-4">
            <HealthRing score={data.health.score} label={data.health.label} />
            <ul className="min-w-[140px] space-y-1.5 text-[12px] text-slate-600 dark:text-zinc-300">
              {data.health.flags.slice(0, 3).map((flag) => (
                <li key={flag.label} className="ft-health-flag flex items-center gap-2">
                  <span className={`h-2 w-2 rounded-full ${flag.ok ? "bg-emerald-500" : "bg-amber-400"}`} />
                  {flag.label}
                </li>
              ))}
            </ul>
          </div>
          <ul className="mt-4 space-y-2 text-[12px]">
            {data.anomalies.slice(0, 2).map((item) => (
              <li key={item.id} className="rounded-2xl bg-amber-50 px-3 py-2 dark:bg-amber-500/10">
                <p className="font-semibold text-amber-900 dark:text-amber-200">{item.title}</p>
                <p className="mt-0.5 text-amber-800 dark:text-amber-200/80">{item.explanation}</p>
              </li>
            ))}
            {data.anomalies.length === 0 ? (
              <li className="rounded-2xl bg-emerald-50 px-3 py-2 text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-200">No open anomalies competing with goal funding.</li>
            ) : null}
          </ul>
        </section>
      </div>
    </div>
  );
}
