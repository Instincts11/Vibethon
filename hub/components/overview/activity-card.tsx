import Link from "next/link";
import {
  ArrowRight,
  CalendarClock,
  PiggyBank,
  Target,
  Wallet,
} from "lucide-react";
import { formatINR, moneyToneClass } from "@/lib/money";
import { LedgerTable, BillsList, BudgetsList, AnomaliesList } from "./activity-lists";
import { changeHint } from "./shared";
import type { OverviewModel } from "./model";

export function ActivityCard({ model }: { model: OverviewModel }) {
  const { data, activityTab, setActivityTab, budgetCategories, ledgerRows, ledgerLoading, billTotal, liquidAccounts } = model;
  return (
    <div className="ft-card ft-activity-card overflow-hidden">
      <div className="ft-activity-tabs flex flex-wrap items-center gap-2 border-b border-violet-50 px-4 py-3 dark:border-white/5">
        {(
          [
            ["transactions", "Ledger", ledgerRows.length],
            ["bills", "Bills", data.upcoming_bills.length],
            ["budgets", "Budgets", budgetCategories.length],
            ["anomalies", "Anomalies", data.anomalies.length],
          ] as const
        ).map(([key, label, count]) => (
          <button
            key={key}
            type="button"
            onClick={() => setActivityTab(key)}
            className={`ft-activity-tab inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold transition ${
              activityTab === key
                ? "is-active bg-violet-600 text-white"
                : "text-slate-500 hover:bg-violet-50 dark:text-zinc-400 dark:hover:bg-white/5"
            }`}
          >
            {label}
            <span
              className={`rounded-full px-1.5 text-[10px] font-bold ${
                activityTab === key ? "bg-white text-violet-700" : "bg-violet-100 text-violet-700 dark:bg-white/10 dark:text-violet-300"
              }`}
            >
              {count}
            </span>
          </button>
        ))}
        <Link
          href="/dashboard/finances"
          className="ft-activity-finances ml-auto inline-flex items-center gap-1 text-xs font-semibold text-violet-600 hover:text-violet-700 dark:text-violet-400"
        >
          Open Finances <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {activityTab === "transactions" ? <LedgerTable rows={ledgerRows} loading={ledgerLoading} /> : null}
      {activityTab === "bills" ? <BillsList bills={data.upcoming_bills} /> : null}
      {activityTab === "budgets" ? <BudgetsList categories={budgetCategories} /> : null}
      {activityTab === "anomalies" ? <AnomaliesList anomalies={data.anomalies} /> : null}

      <div className="grid gap-3 border-t border-violet-50 p-3 dark:border-white/5 md:grid-cols-2">
        <div className="flex flex-col rounded-2xl bg-violet-50/40 p-3 dark:bg-white/[0.03]">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-800 dark:text-zinc-100">
            <Wallet className="h-4 w-4 text-emerald-600" /> Income sources
          </h3>
          <ul className="space-y-2">
            {data.income_sources.length === 0 ? (
              <li className="rounded-2xl bg-white/80 px-3 py-3 text-sm text-slate-500 dark:bg-white/5 dark:text-zinc-400">
                No income sources on the twin.
              </li>
            ) : (
              data.income_sources.map((source) => (
                <li
                  key={source.id}
                  className="flex items-center justify-between gap-3 rounded-2xl bg-emerald-50/90 px-3 py-2.5 dark:bg-emerald-500/10"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-semibold text-slate-800 dark:text-zinc-100">{source.name}</p>
                    <p className="text-[10px] font-medium uppercase tracking-wide text-emerald-700 dark:text-emerald-300/70">
                      {source.provenance}
                    </p>
                  </div>
                  <span className="shrink-0 text-sm font-extrabold tabular-nums text-emerald-700 dark:text-emerald-300">
                    {formatINR(source.monthly_amount)}
                    <span className="ml-1 text-[10px] font-semibold opacity-70">/mo</span>
                  </span>
                </li>
              ))
            )}
            <li className="rounded-2xl bg-white/80 px-3 py-2.5 dark:bg-white/5">
              <div className="flex items-center justify-between gap-2 text-[12px]">
                <span className="font-semibold text-slate-600 dark:text-zinc-300">Period income</span>
                <span className="font-extrabold tabular-nums text-emerald-700 dark:text-emerald-300">
                  {formatINR(data.kpis.income)}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-zinc-400">
                From ledger for {data.period.label}
                {changeHint(data.kpis.income_change_pct) ? ` · ${changeHint(data.kpis.income_change_pct)}` : ""}
              </p>
            </li>
            {data.spending_by_category.slice(0, 2).map((cat) => (
              <li key={cat.name} className="rounded-2xl bg-white/80 px-3 py-2.5 dark:bg-white/5">
                <div className="flex items-center justify-between gap-2 text-[12px]">
                  <span className="truncate font-semibold text-slate-600 dark:text-zinc-300">Top spend · {cat.name}</span>
                  <span className="shrink-0 font-extrabold tabular-nums text-slate-800 dark:text-zinc-100">
                    {formatINR(cat.amount)}
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 rounded-full bg-violet-100 dark:bg-violet-500/15">
                  <div
                    className="h-1.5 rounded-full"
                    style={{ width: `${Math.min(Math.max(cat.share, 4), 100)}%`, background: cat.color || "#7c3aed" }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="flex flex-col rounded-2xl bg-violet-50/40 p-3 dark:bg-white/[0.03]">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-800 dark:text-zinc-100">
            <PiggyBank className="h-4 w-4 text-violet-600" /> Budget pulse
          </h3>
          <ul className="space-y-3">
            {budgetCategories.length === 0 ? (
              <li className="rounded-2xl bg-white/80 px-3 py-3 text-sm text-slate-500 dark:bg-white/5 dark:text-zinc-400">
                No budgets configured yet.
              </li>
            ) : (
              budgetCategories.map((item) => (
                <li key={item.name}>
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <span className="truncate font-semibold text-slate-700 dark:text-zinc-200">{item.name}</span>
                    <span className="shrink-0 tabular-nums text-slate-500 dark:text-zinc-400">
                      {formatINR(item.spent)} / {formatINR(item.limit)}
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 rounded-full bg-violet-100 dark:bg-violet-500/15">
                    <div
                      className="h-2 rounded-full"
                      style={{ width: `${Math.min(item.progress, 100)}%`, background: item.color || "#7c3aed" }}
                    />
                  </div>
                  <p className="mt-1 text-right text-[11px] font-semibold text-slate-400 dark:text-zinc-500">
                    {Math.round(item.progress)}% used · {formatINR(Math.max(0, Number(item.limit) - Number(item.spent)))} left
                  </p>
                </li>
              ))
            )}
          </ul>
        </div>

        <div className="flex flex-col rounded-2xl bg-violet-50/40 p-3 dark:bg-white/[0.03]">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-800 dark:text-zinc-100">
            <CalendarClock className="h-4 w-4 text-rose-500" /> Next bills
          </h3>
          <ul className="space-y-2">
            {data.upcoming_bills.length === 0 ? (
              <li className="rounded-2xl bg-white/80 px-3 py-3 text-sm text-slate-500 dark:bg-white/5 dark:text-zinc-400">
                No upcoming bills.
              </li>
            ) : (
              data.upcoming_bills.slice(0, 5).map((bill) => (
                <li
                  key={bill.id}
                  className="flex items-center justify-between gap-3 rounded-2xl bg-white/80 px-3 py-2.5 dark:bg-white/5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-semibold text-slate-800 dark:text-zinc-100">{bill.name}</p>
                    <p className="text-[10px] font-medium uppercase tracking-wide text-slate-400 dark:text-zinc-500">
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
            <li className="rounded-2xl bg-rose-50/80 px-3 py-2.5 dark:bg-rose-500/10">
              <div className="flex items-center justify-between text-[12px]">
                <span className="font-semibold text-rose-800 dark:text-rose-200">Calendar total</span>
                <span className="font-extrabold tabular-nums text-rose-700 dark:text-rose-300">{formatINR(billTotal)}</span>
              </div>
            </li>
          </ul>
        </div>

        <div className="flex flex-col rounded-2xl bg-violet-50/40 p-3 dark:bg-white/[0.03]">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-800 dark:text-zinc-100">
            <Target className="h-4 w-4 text-violet-600" /> Goals & accounts
          </h3>
          <ul className="mb-3 space-y-2">
            {data.goals.length === 0 ? (
              <li className="rounded-2xl bg-white/80 px-3 py-2.5 text-sm text-slate-500 dark:bg-white/5 dark:text-zinc-400">
                No goals yet.
              </li>
            ) : (
              data.goals.slice(0, 3).map((goal) => (
                <li key={goal.id} className="rounded-2xl bg-white/80 px-3 py-2.5 dark:bg-white/5">
                  <div className="flex items-center justify-between gap-2 text-[12px]">
                    <span className="truncate font-semibold text-slate-700 dark:text-zinc-200">{goal.name}</span>
                    <span className="font-bold text-violet-700 dark:text-violet-300">{goal.progress}%</span>
                  </div>
                  <div className="mt-1.5 h-1.5 rounded-full bg-violet-100 dark:bg-violet-500/15">
                    <div className="h-1.5 rounded-full bg-violet-600" style={{ width: `${Math.min(goal.progress, 100)}%` }} />
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-zinc-400">
                    {formatINR(goal.current_amount)} of {formatINR(goal.target_amount)}
                  </p>
                </li>
              ))
            )}
          </ul>
          <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400 dark:text-zinc-500">Liquid accounts</p>
          <ul className="space-y-2">
            {liquidAccounts.slice(0, 3).map((account) => (
              <li
                key={account.id}
                className="flex items-center justify-between gap-2 rounded-2xl bg-white/80 px-3 py-2 dark:bg-white/5"
              >
                <span className="truncate text-[12px] font-semibold text-slate-700 dark:text-zinc-200">{account.name}</span>
                <span className={`shrink-0 text-[12px] font-extrabold tabular-nums ${moneyToneClass(account.current_balance)}`}>
                  {formatINR(account.current_balance)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
