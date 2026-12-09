import Link from "next/link";
import { Landmark, Lightbulb, Sparkles } from "lucide-react";
import { formatINR, moneyToneClass } from "@/lib/money";
import { Stat } from "./shared";
import type { OverviewModel } from "./model";

export function SnapshotCards({ model }: { model: OverviewModel }) {
  const { data, savings, billTotal, liquidAccounts } = model;
  return (
    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
      <section className="ft-card p-5">
        <h2 className="text-base font-extrabold tracking-tight text-violet-700 dark:text-violet-300">Linked accounts</h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
          {liquidAccounts.length} liquid of {data.accounts.length} total
        </p>
        <ul className="mt-3 space-y-2">
          {data.accounts.slice(0, 6).map((account) => (
            <li key={account.id} className="flex items-center justify-between gap-2 rounded-2xl bg-violet-50/90 px-3 py-2 dark:bg-white/5">
              <div className="min-w-0">
                <p className="truncate text-[13px] font-semibold text-slate-800 dark:text-zinc-100">{account.name}</p>
                <p className="text-[10px] uppercase tracking-wide text-slate-400 dark:text-zinc-500">
                  {account.account_type}
                  {account.is_liquid ? " · liquid" : ""}
                </p>
              </div>
              <span className={`shrink-0 text-sm font-extrabold tabular-nums ${moneyToneClass(account.current_balance)}`}>
                {formatINR(account.current_balance)}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="ft-card p-5">
        <h2 className="text-base font-extrabold tracking-tight text-violet-700 dark:text-violet-300">Upcoming bills</h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">{formatINR(billTotal)} due on calendar</p>
        <ul className="mt-3 space-y-2">
          {data.upcoming_bills.length === 0 ? (
            <li className="text-sm text-slate-500 dark:text-zinc-400">No upcoming bills.</li>
          ) : (
            data.upcoming_bills.slice(0, 6).map((bill) => (
              <li key={bill.id} className="flex items-center justify-between gap-2 rounded-2xl bg-violet-50/90 px-3 py-2 dark:bg-white/5">
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-semibold text-slate-800 dark:text-zinc-100">{bill.name}</p>
                  <p className="text-[10px] uppercase tracking-wide text-violet-500 dark:text-violet-300/70">
                    {bill.frequency}
                    {bill.next_date ? ` · ${bill.next_date}` : ""}
                  </p>
                </div>
                <span className="shrink-0 text-sm font-extrabold tabular-nums text-rose-600 dark:text-rose-300">
                  {formatINR(bill.expected_amount)}
                </span>
              </li>
            ))
          )}
        </ul>
      </section>

      <section className="ft-card p-5">
        <h2 className="text-base font-extrabold tracking-tight text-violet-700 dark:text-violet-300">Financial DNA</h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">Timestamped twin as of {data.as_of}</p>
        <dl className="mt-3 grid grid-cols-2 gap-2">
          <Stat label="Assets" value={data.kpis.total_assets} />
          <Stat label="Liabilities" value={data.kpis.total_liabilities} />
          <Stat label="Liquid savings" value={data.kpis.liquid_savings} />
          <Stat label="Runway" value={data.kpis.runway_months ? `${data.kpis.runway_months} months` : "n/a"} />
          <Stat label="Savings rate" value={savings} />
          <Stat label="Net flow" value={data.kpis.net_cash_flow} />
        </dl>
      </section>

      <section className="ft-card ft-jump-card p-5">
        <h2 className="ft-jump-title mb-3 text-base font-extrabold tracking-tight text-violet-700 dark:text-violet-300">Jump anywhere</h2>
        <div className="ft-jump-list space-y-2">
          {(
            [
              ["/dashboard/finances", Landmark, "Finances", "Ledger, budgets, import"],
              ["/dashboard/intelligence", Lightbulb, "Intelligence", "Ask the twin questions"],
              ["/dashboard/simulations", Sparkles, "Simulations", "Stress-test cash flow"],
            ] as const
          ).map(([href, Icon, title, body]) => (
            <Link
              key={href}
              href={href}
              className="ft-jump-link flex w-full items-center gap-3 rounded-2xl px-2 py-2.5 transition hover:bg-violet-50 dark:hover:bg-white/5"
            >
              <span className="ft-jump-icon grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-violet-100 text-violet-600 dark:bg-violet-500/15 dark:text-violet-400">
                <Icon className="h-4 w-4" />
              </span>
              <span className="ft-jump-copy min-w-0 flex-1">
                <span className="block truncate text-sm font-bold text-slate-800 dark:text-zinc-100">{title}</span>
                <span className="block truncate text-xs text-slate-500 dark:text-zinc-400">{body}</span>
              </span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
