"use client";

import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  FileText,
  MessageCircle,
  RefreshCw,
  Sparkles,
  TrendingUp,
  BarChart3,
} from "lucide-react";
import { useState } from "react";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import { ProvenanceBanner } from "@/components/ui/provenance-banner";
import { api } from "@/lib/api";
import { TabFromUrl } from "@/components/ui/tab-from-url";
import { WorkspaceTabs } from "@/components/ui/workspace-tabs";
import { INTELLIGENCE_TAB_MOBILE, INTELLIGENCE_TABS } from "@/lib/nav";
import { useOverview } from "@/hooks/use-overview";
import { DetectionLab } from "@/components/intelligence/detection-lab";
import { RiskScores } from "@/components/intelligence/risk-scores";
import { SubscriptionIntel } from "@/components/intelligence/subscription-intel";
import { useFinTwinChat } from "@/components/chat/fintwin-chat";
import { AssistantView } from "@/components/intelligence/workspace/assistant-view";
import { AnalyticsPanel } from "@/components/intelligence/workspace/analytics-panel";
import { AnomaliesPanel } from "@/components/intelligence/workspace/anomalies-panel";
import { RecurringPanel } from "@/components/intelligence/workspace/recurring-panel";
import { ForecastPanel } from "@/components/intelligence/workspace/forecast-panel";
import { ReportsPanel } from "@/components/intelligence/workspace/reports-panel";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const TABS: { label: (typeof INTELLIGENCE_TABS)[number]; icon: typeof MessageCircle }[] = [
  { label: "Smart Insights", icon: MessageCircle },
  { label: "Analytics", icon: BarChart3 },
  { label: "Anomalies", icon: AlertTriangle },
  { label: "Recurring Payments", icon: RefreshCw },
  { label: "Forecast", icon: TrendingUp },
  { label: "Reports", icon: FileText },
];

function rangeChip(start: string, end: string) {
  const fmt = (iso: string) => {
    const [year, month, day] = iso.split("-").map(Number);
    return `${MONTHS[(month || 1) - 1]} ${day}, ${year}`;
  };
  return `${fmt(start)} – ${fmt(end)}`;
}

export default function IntelligencePage() {
  useQuery({ queryKey: ["seed"], queryFn: () => api.seed(), staleTime: Infinity });
  const [tab, setTab] = useState<(typeof INTELLIGENCE_TABS)[number]>("Smart Insights");
  const [range, setRange] = useState<{ start: string; end: string } | null>(null);
  const overview = useOverview("last_month", range);
  const merchantsPeriod =
    overview.data?.period.key && overview.data.period.key !== "custom" ? overview.data.period.key : "last_month";
  const merchants = useQuery({
    queryKey: ["food-merchants", merchantsPeriod],
    queryFn: () =>
      api.merchants(merchantsPeriod, "Food") as Promise<{
        period?: { label: string };
        items: { name: string; amount: string; share: number }[];
      }>,
    enabled: Boolean(overview.data),
  });
  const { ask, latest } = useFinTwinChat();
  const data = overview.data;

  return (
    <div className="@container ft-intel ft-violet-surface space-y-5">
      <div className="ft-intel-hero relative overflow-hidden rounded-[28px] bg-[linear-gradient(135deg,#faf8ff_0%,#ffffff_45%,#f3edff_100%)] p-5 shadow-[var(--ft-shadow)] ring-1 ring-violet-100/80 dark:bg-none dark:bg-transparent dark:p-0 dark:shadow-none dark:ring-0 sm:p-6 dark:sm:p-0">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_20%_0%,rgba(167,139,250,0.34),transparent_58%),radial-gradient(ellipse_at_70%_40%,rgba(124,58,237,0.18),transparent_55%)] dark:bg-[radial-gradient(ellipse_at_35%_10%,rgba(139,92,246,0.42),transparent_52%),radial-gradient(ellipse_at_75%_50%,rgba(76,29,149,0.28),transparent_60%),linear-gradient(90deg,rgba(8,9,10,0.2),transparent_55%)]"
        />
        <div className="ft-intel-head relative flex flex-wrap items-end justify-between gap-4 px-1 py-2">
          <div className="ft-intel-title flex min-w-0 items-start gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-white text-violet-600 shadow-sm ring-1 ring-violet-100 dark:bg-[#111113] dark:text-violet-300 dark:ring-white/10 dark:shadow-[0_0_24px_rgba(139,92,246,0.25)]">
              <Sparkles className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-zinc-50">Intelligence</h1>
              <p className="text-sm text-slate-500 dark:text-zinc-400">AI-powered financial analysis, insights, detections, forecasts, and reports.</p>
            </div>
          </div>
          {data ? (
            <DateRangePicker
              label={rangeChip(data.period.start, data.period.end)}
              applied={{ start: data.period.start, end: data.period.end }}
              busy={overview.isFetching && Boolean(range)}
              chevron
              onSubmit={setRange}
            />
          ) : null}
        </div>
      </div>

      <TabFromUrl tabs={INTELLIGENCE_TABS} onTab={setTab} />
      <WorkspaceTabs
        tabs={TABS}
        value={tab}
        onChange={(value) => setTab(value as (typeof INTELLIGENCE_TABS)[number])}
        mobileLabels={INTELLIGENCE_TAB_MOBILE}
      />

      {data ? <ProvenanceBanner provenance={data.provenance} limitations={data.data_limitations} /> : null}

      {tab === "Smart Insights" ? (
        <AssistantView
          data={data}
          latest={latest}
          merchants={merchants.data?.items ?? []}
          onAsk={ask}
          onReports={() => setTab("Reports")}
        />
      ) : null}

      {tab === "Analytics" && data ? <AnalyticsPanel data={data} /> : null}
      {tab === "Anomalies" && data ? (
        <div className="space-y-4">
          <DetectionLab />
          <RiskScores />
          <AnomaliesPanel data={data} />
        </div>
      ) : null}
      {tab === "Recurring Payments" && data ? (
        <div className="space-y-4">
          <SubscriptionIntel />
          <RecurringPanel data={data} />
        </div>
      ) : null}
      {tab === "Forecast" && data ? <ForecastPanel data={data} /> : null}
      {tab === "Reports" && data ? <ReportsPanel data={data} /> : null}
    </div>
  );
}
