"use client";

import { useQuery } from "@tanstack/react-query";
import { BellRing, CalendarClock, PauseCircle, Repeat, TrendingUp } from "lucide-react";
import type { ReactNode } from "react";
import { Pager } from "@/components/ui/pager";
import { usePagination } from "@/hooks/use-pagination";
import { api } from "@/lib/api";
import { formatINR } from "@/lib/money";

/** Recurring charges detected from the ledger: price rises, forgotten subs, upcoming. */
export function SubscriptionIntel() {
  const subs = useQuery({ queryKey: ["subscription-intel"], queryFn: () => api.subscriptions() });
  const data = subs.data;

  return (
    <section className="ft-card ft-subs p-5" aria-labelledby="ft-subs-title">
      <div className="min-w-0">
        <h2 id="ft-subs-title" className="flex items-center gap-2 font-bold">
          <Repeat className="h-4 w-4 text-violet-600 dark:text-violet-400" aria-hidden />
          Subscription intelligence
        </h2>
        <p className="mt-1 max-w-2xl text-sm text-slate-500 dark:text-zinc-400">
          Found from your own ledger: 3+ charges at one merchant on a steady weekly, monthly or yearly rhythm.
        </p>
      </div>

      {subs.isLoading ? (
        <p className="mt-4 text-sm text-slate-500">Analysing recurring charges…</p>
      ) : subs.isError || !data ? (
        <p className="mt-4 text-sm text-rose-600">{(subs.error as Error | null)?.message ?? "Unavailable."}</p>
      ) : (
        <>
          <div className="ft-subs-stats mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Stat label="Next 30 days" value={formatINR(data.forecast_30d)} />
            <Stat label="Per year" value={formatINR(data.annualized_commitment)} />
            <Stat label="Price rises" value={String(data.price_increases.length)} tone={data.price_increases.length ? "rose" : undefined} />
            <Stat label="Detected series" value={String(data.detected.length)} />
          </div>

          <div className="ft-subs-grid mt-4 grid gap-3 lg:grid-cols-3">
            <Group
              icon={<TrendingUp className="h-4 w-4" />}
              title="Price increases"
              empty="No price changes spotted."
              rows={data.price_increases.map((item) => (
                <Row key={item.name} title={item.name} value={`+${item.increase_pct}%`} tone="rose" note={item.explanation} />
              ))}
            />
            <Group
              icon={<BellRing className="h-4 w-4" />}
              title="Worth a second look"
              empty="Nothing looks forgotten."
              rows={[
                ...data.forgotten_candidates.map((item) => (
                <Row
                  key={item.name}
                  title={item.name}
                  value={item.annualized_cost ? `${formatINR(item.annualized_cost)}/yr` : formatINR(item.last_amount)}
                  note={item.explanation}
                />
                )),
                ...data.stopped.map((item) => (
                  <Row key={`stopped-${item.name}`} title={item.name} value="Stopped" icon={<PauseCircle className="h-3.5 w-3.5" />} note={item.explanation} />
                )),
              ]}
            />
            <Group
              icon={<CalendarClock className="h-4 w-4" />}
              title="Upcoming charges"
              empty="No upcoming recurring charges."
              rows={data.upcoming.map((item) => (
                <Row
                  key={`${item.name}-${item.next_date}`}
                  title={item.name}
                  value={formatINR(item.expected_amount)}
                  note={`${item.next_date ?? "Date unknown"} · ${item.source === "detected" ? "forecast from your history" : "saved schedule"}`}
                />
              ))}
            />
          </div>
          <p className="mt-3 text-[11px] text-slate-500 dark:text-zinc-500">{data.notes[1]}</p>
        </>
      )}
    </section>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: "rose" }) {
  return (
    <div className="rounded-xl bg-violet-50/60 px-3 py-2 dark:bg-white/[0.03]">
      <p className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">{label}</p>
      <p className={`text-base font-extrabold tabular-nums ${tone === "rose" ? "text-rose-600 dark:text-rose-400" : "text-slate-900 dark:text-zinc-50"}`}>{value}</p>
    </div>
  );
}

function Group({ icon, title, empty, rows }: { icon: ReactNode; title: string; empty: string; rows: ReactNode[] }) {
  const page = usePagination(rows, 4);
  return (
    <div className="rounded-2xl bg-violet-50/50 p-3 dark:bg-white/[0.03]">
      <h3 className="flex items-center gap-2 text-sm font-bold text-slate-800 dark:text-zinc-100">
        <span className="text-violet-600 dark:text-violet-400">{icon}</span>
        {title}
      </h3>
      {rows.length ? <ul className="mt-2 space-y-2">{page.pageItems}</ul> : <p className="mt-2 text-xs text-slate-500 dark:text-zinc-400">{empty}</p>}
      <Pager pagination={page} label="items" compact className="pt-2" />
    </div>
  );
}

function Row({ title, value, note, tone, icon }: { title: string; value: string; note: string; tone?: "rose"; icon?: ReactNode }) {
  return (
    <li className="rounded-xl bg-white p-2.5 ring-1 ring-violet-100 dark:bg-[#111113] dark:ring-white/10">
      <p className="flex items-baseline justify-between gap-2 text-sm">
        <span className="truncate font-semibold text-slate-800 dark:text-zinc-100">{title}</span>
        <span className={`inline-flex shrink-0 items-center gap-1 font-bold tabular-nums ${tone === "rose" ? "text-rose-600 dark:text-rose-400" : "text-slate-700 dark:text-zinc-200"}`}>
          {icon}
          {value}
        </span>
      </p>
      <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500 dark:text-zinc-400">{note}</p>
    </li>
  );
}
