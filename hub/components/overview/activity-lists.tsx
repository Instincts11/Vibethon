import { CalendarClock, PiggyBank } from "lucide-react";
import { AnomalyAlerts } from "@/components/intelligence/anomaly-alerts";
import { type OverviewResponse, type Txn } from "@/lib/api";
import { inkStyle } from "@/lib/ink";
import { formatINR, moneyToneClass } from "@/lib/money";

export function LedgerTable({ rows, loading }: { rows: Txn[]; loading?: boolean }) {
  if (loading) {
    return <p className="px-5 py-8 text-sm text-slate-500 dark:text-zinc-400">Loading ledger rows…</p>;
  }
  return (
    <>
      <div className="ft-mobile-txn-list hidden">
        <table className="ft-mobile-ledger-table w-full text-left text-sm">
          <thead>
            <tr className="text-[10px] uppercase tracking-wide text-slate-400 dark:text-zinc-500">
              <th className="px-3 py-2 font-bold">Txn</th>
              <th className="px-2 py-2 font-bold">Date</th>
              <th className="px-3 py-2 text-right font-bold">Amount</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={3} className="px-3 py-6 text-sm text-slate-500 dark:text-zinc-400">
                  No transactions in this date range.
                </td>
              </tr>
            ) : (
              rows.map((txn) => (
                <tr key={txn.id} className="border-t border-violet-50 dark:border-white/5">
                  <td className="px-3 py-2.5">
                    <div className="ft-ledger-txn-cell flex min-w-0 items-center gap-2">
                      <i
                        className="ft-ledger-avatar inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white"
                        style={{ background: txn.category_color || "#7c3aed" }}
                      >
                        {(txn.merchant ?? txn.description).slice(0, 1).toUpperCase()}
                      </i>
                      <span className="ft-ledger-txn-copy min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-semibold text-slate-800 dark:text-zinc-100">
                          {txn.merchant ?? txn.description}
                        </span>
                        <span className="block truncate text-[10px] text-slate-400 dark:text-zinc-500">{txn.category}</span>
                      </span>
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-2 py-2.5 text-[11px] text-slate-500 dark:text-zinc-400">{txn.date}</td>
                  <td className={`whitespace-nowrap px-3 py-2.5 text-right text-[12px] font-extrabold tabular-nums ${moneyToneClass(txn.amount)}`}>
                    {formatINR(txn.amount)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <div className="ft-desktop-ledger overflow-x-auto">
        <table className="ft-ledger-table w-full min-w-[720px] text-left text-sm">
          <thead className="text-xs uppercase text-slate-400 dark:text-zinc-500">
            <tr>
              <th className="px-5 py-2">Date</th>
              <th>Description</th>
              <th>Category</th>
              <th>Account</th>
              <th>Status</th>
              <th className="px-5 text-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr className="border-t border-violet-50 dark:border-white/5">
                <td colSpan={6} className="px-5 py-6 text-slate-500 dark:text-zinc-400">
                  No transactions in this date range.
                </td>
              </tr>
            ) : (
              rows.map((txn) => (
                <tr key={txn.id} className="border-t border-violet-50 dark:border-white/5">
                  <td className="whitespace-nowrap px-5 py-3 text-slate-500 dark:text-zinc-400">{txn.date}</td>
                  <td className="ft-ledger-desc font-medium">
                    <span className="inline-flex items-center gap-2">
                      <i
                        className="ft-ledger-avatar inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white"
                        style={{ background: txn.category_color || "#7c3aed" }}
                      >
                        {(txn.merchant ?? txn.description).slice(0, 1).toUpperCase()}
                      </i>
                      <span>
                        <span className="block text-slate-800 dark:text-zinc-100">{txn.description}</span>
                        {txn.merchant ? <span className="block text-[11px] text-slate-400 dark:text-zinc-500">{txn.merchant}</span> : null}
                      </span>
                    </span>
                  </td>
                  <td>
                    <span
                      className="ft-ink rounded-full px-2 py-1 text-xs font-semibold"
                      style={inkStyle(txn.category_color || "#7c3aed", true)}
                    >
                      {txn.category}
                    </span>
                  </td>
                  <td className="text-slate-500 dark:text-zinc-400">{txn.account ?? "—"}</td>
                  <td>
                    <span
                      className={`rounded-full px-2 py-1 text-xs font-semibold ${
                        txn.status.toLowerCase() === "pending"
                          ? "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
                          : "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                      }`}
                    >
                      {txn.status}
                    </span>
                  </td>
                  <td className={`px-5 text-right font-extrabold tabular-nums ${moneyToneClass(txn.amount)}`}>
                    {formatINR(txn.amount)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}

export function BillsList({ bills }: { bills: OverviewResponse["upcoming_bills"] }) {
  if (bills.length === 0) {
    return <p className="px-5 py-8 text-sm text-slate-500 dark:text-zinc-400">No upcoming bills in this window.</p>;
  }
  return (
    <ul className="divide-y divide-violet-50 dark:divide-white/5">
      {bills.map((bill) => (
        <li key={bill.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
          <div className="flex min-w-0 items-start gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300">
              <CalendarClock className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-slate-800 dark:text-zinc-100">{bill.name}</p>
              <p className="mt-0.5 text-[11px] font-medium uppercase tracking-wide text-slate-400 dark:text-zinc-500">
                {bill.frequency}
                {bill.next_date ? ` · next ${bill.next_date}` : ""}
              </p>
            </div>
          </div>
          <span className="text-sm font-extrabold tabular-nums text-rose-600 dark:text-rose-300">{formatINR(bill.expected_amount)}</span>
            </li>
      ))}
          </ul>
  );
}

export function BudgetsList({
  categories,
}: {
  categories: { name: string; spent: string; limit: string; progress: number; color: string }[];
}) {
  if (categories.length === 0) {
    return <p className="px-5 py-8 text-sm text-slate-500 dark:text-zinc-400">No budgets on this twin yet.</p>;
  }
  return (
    <div className="space-y-3 px-5 py-4">
      {categories.map((item) => (
        <div key={item.name}>
          <div className="flex items-center justify-between gap-3 text-sm">
            <span className="inline-flex items-center gap-2 font-semibold text-slate-700 dark:text-zinc-200">
              <PiggyBank className="h-4 w-4 text-violet-500" />
              {item.name}
            </span>
            <span className="tabular-nums text-slate-500 dark:text-zinc-400">
              {formatINR(item.spent)} / {formatINR(item.limit)}
            </span>
          </div>
          <div className="mt-1.5 h-2 rounded-full bg-violet-100 dark:bg-violet-500/15">
            <div
              className="h-2 rounded-full"
              style={{ width: `${Math.min(item.progress, 100)}%`, background: item.color || "#7c3aed" }}
            />
          </div>
          <p className="mt-1 text-right text-xs font-semibold text-slate-400 dark:text-zinc-500">{Math.round(item.progress)}% used</p>
        </div>
      ))}
    </div>
  );
}

export function AnomaliesList({ anomalies }: { anomalies: OverviewResponse["anomalies"] }) {
  return <AnomalyAlerts items={anomalies} pageSize={5} variant="rows" />;
}
