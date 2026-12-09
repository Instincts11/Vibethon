"use client";

import { useQuery } from "@tanstack/react-query";
import { CalendarClock, Target, TriangleAlert, Wallet } from "lucide-react";
import { useState } from "react";
import { ActivityCard } from "@/components/overview/activity-card";
import { BalanceSheetRow } from "@/components/overview/balance-sheet";
import { OverviewHeader } from "@/components/overview/header";
import { InsightsSidebar } from "@/components/overview/insights-sidebar";
import { MiniStats } from "@/components/overview/mini-stats";
import { type ActivityTab, type DateRange, deriveOverview, type OverviewModel } from "@/components/overview/model";
import { NetWorthPanels } from "@/components/overview/net-worth-panels";
import { SummaryTile } from "@/components/overview/shared";
import { SnapshotCards } from "@/components/overview/snapshot-cards";
import { CashflowCard, CategoryBreakdownCard, SpendCard } from "@/components/overview/trend-cards";
import { TwinSummary } from "@/components/overview/twin-summary";
import { ProvenanceBanner } from "@/components/ui/provenance-banner";
import { useOverview } from "@/hooks/use-overview";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { timeGreeting } from "@/lib/greeting";
import { formatINR } from "@/lib/money";

/** Overview: one snapshot of the twin. Each section lives in components/overview. */
export default function OverviewPage() {
  const [range, setRange] = useState<DateRange>(null);
  const [activityTab, setActivityTab] = useState<ActivityTab>("transactions");
  const { user } = useAuth();
  useQuery({ queryKey: ["seed"], queryFn: () => api.seed(), staleTime: Infinity });
  const { data, isPending, isFetching } = useOverview("auto", range);

  const period = data?.period;
  const txns = useQuery({
    queryKey: ["overview-txns", period?.start ?? null, period?.end ?? null],
    queryFn: () => api.transactions("custom", { start: period!.start, end: period!.end }),
    enabled: Boolean(period?.start && period?.end),
  });

  if (isPending && !data) return <p className="p-10 text-slate-500 dark:text-zinc-400">Loading your financial twin…</p>;
  if (!data) {
    return (
      <div className="ft-card p-10">
        <h1 className="text-2xl font-extrabold">Overview</h1>
        <p className="mt-3 text-slate-500 dark:text-zinc-400">
          The API is unavailable. Start the FastAPI backend, then refresh. No figures are invented on this page.
        </p>
      </div>
    );
  }

  const model: OverviewModel = {
    ...deriveOverview(data, txns.data?.items),
    data,
    firstName: user?.full_name.split(" ")[0] || "Priya",
    greeting: timeGreeting(new Date().getHours()),
    range,
    setRange,
    isFetching,
    ledgerLoading: txns.isPending && !txns.data,
    activityTab,
    setActivityTab,
  };

  return (
    <div className="space-y-3">
      <section className="ft-app-panel ft-overview-shell relative overflow-hidden rounded-[28px] border border-violet-100/80 bg-[linear-gradient(135deg,#faf8ff_0%,#ffffff_42%,#f3f7ff_100%)] p-5 shadow-[var(--ft-shadow)] dark:border-white/10 dark:bg-[linear-gradient(135deg,#16141f_0%,#111113_45%,#121820_100%)] sm:p-6">
        <div aria-hidden className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-violet-400/20 blur-3xl dark:bg-violet-500/20" />
        <div aria-hidden className="pointer-events-none absolute -bottom-24 left-1/3 h-48 w-48 rounded-full bg-fuchsia-300/15 blur-3xl dark:bg-sky-500/10" />
        <OverviewHeader model={model} />
        <NetWorthPanels model={model} />
        <MiniStats model={model} />
      </section>

      <ProvenanceBanner provenance={data.provenance} limitations={data.data_limitations} />

      <div className="ft-summary-tiles grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryTile tone={0} icon={Wallet} label="Period income" value={formatINR(data.kpis.income)} hint={`${data.income_sources.length} sources`} href="/dashboard/finances" />
        <SummaryTile tone={1} icon={CalendarClock} label="Upcoming bills" value={formatINR(model.billTotal)} hint={`${data.upcoming_bills.length} on calendar`} href="/dashboard/finances" />
        <SummaryTile tone={2} icon={Target} label="Goals in progress" value={String(data.goals.length)} hint={data.goals[0] ? `${data.goals[0].progress}% on ${data.goals[0].name}` : "none yet"} href="/dashboard/finances" />
        <SummaryTile tone={3} icon={TriangleAlert} label="Anomalies" value={String(data.anomalies.length)} hint={data.anomalies[0]?.title ?? "all clear"} href="/dashboard/intelligence" />
      </div>

      <div className="ft-trend-spend-grid grid items-stretch gap-3 xl:grid-cols-[1.25fr_1fr_0.95fr]">
        <CashflowCard model={model} />
        <SpendCard model={model} />
        <CategoryBreakdownCard model={model} />
      </div>

      <div className="grid items-start gap-3 xl:grid-cols-[1.45fr_.9fr]">
        <ActivityCard model={model} />
        <InsightsSidebar model={model} />
      </div>

      <BalanceSheetRow model={model} />
      <SnapshotCards model={model} />
      <TwinSummary model={model} />
    </div>
  );
}
