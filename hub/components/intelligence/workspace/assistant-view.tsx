"use client";

import {
  AlertTriangle,
  ArrowUpRight,
  Bell,
  CalendarClock,
  Download,
  FileText,
  Share2,
  ShoppingBag,
  Sparkles,
  Target,
  TrendingUp,
  Utensils,
} from "lucide-react";
import { useMemo } from "react";
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { CashflowBars } from "@/components/charts/cashflow-bars";
import { HealthRing } from "@/components/charts/health-ring";
import { type ChatResponse, type OverviewResponse } from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatINR } from "@/lib/money";
import { MERCHANT_COLORS, Metric, Action, InsightGlyph } from "./shared";

export function AssistantView({
  data,
  latest,
  merchants,
  onAsk,
  onReports,
}: {
  data?: OverviewResponse;
  latest?: ChatResponse;
  merchants: { name: string; amount: string; share: number }[];
  onAsk: (value: string) => void;
  onReports: () => void;
}) {
  const food = data?.spending_by_category.find((item) => /food/i.test(item.name));
  const trend = useMemo(
    () =>
      (data?.cashflow_trend ?? []).map((point) => ({
        month: point.month,
        expenses: Number(point.expenses),
      })),
    [data?.cashflow_trend],
  );
  const topMerchants = merchants.slice(0, 5);
  const maxMerchant = Math.max(...topMerchants.map((item) => Number(item.amount)), 1);
  const insight = data?.insights[0];
  const change = data?.kpis.expense_change_pct;

  return (
    <div className="ft-assistant-grid grid items-start gap-4 @5xl:grid-cols-[minmax(0,1.6fr)_minmax(260px,0.8fr)]">
      <section className="@container ft-card p-5 @5xl:row-start-1">
        <div className="ft-intel-card-head flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 flex-[1_1_15rem] items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-violet-50 dark:bg-white/5 text-violet-600 dark:text-violet-400">
              <Utensils className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h2 className="font-bold">{latest?.visualization.title || "Food Spending Analysis"}</h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400">A detailed comparison and insights for your food and dining expenses.</p>
            </div>
          </div>
          <div className="ft-intel-card-actions ml-auto flex shrink-0 items-center gap-2">
            <button type="button" className="inline-flex items-center gap-1 rounded-full bg-violet-50 dark:bg-white/5 px-3 py-1.5 text-xs font-semibold text-violet-700 dark:text-violet-300" onClick={onReports}>
              <Download className="h-3.5 w-3.5" /> Export
            </button>
            <button
              type="button"
              aria-label="Copy insight"
              className="ft-intel-icon-btn grid h-8 w-8 shrink-0 place-items-center rounded-full bg-violet-50 dark:bg-white/5 text-violet-700 dark:text-violet-300"
              onClick={() => {
                const text = insight ? `${insight.title}. ${insight.body}` : "Food spending insight";
                void navigator.clipboard?.writeText(text);
              }}
            >
              <Share2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="ft-intel-metrics mt-4 grid grid-cols-2 gap-3 @2xl:grid-cols-4">
          <Metric accent="violet" label="This period" value={food ? formatINR(food.amount) : "—"} hint={food ? food.name : "Food"} />
          <Metric accent="sky" label="Total spend" value={data ? formatINR(data.kpis.expenses) : "—"} />
          <Metric
            accent="amber"
            label="vs previous period"
            value={change === null || change === undefined ? "—" : `${change > 0 ? "+" : ""}${change.toFixed(1)}%`}
            tone={change !== null && change !== undefined && change > 0 ? "rose" : "emerald"}
          />
          <Metric accent="pink" label="of total spend" value={food ? `${food.share}%` : "—"} />
        </div>

        <div className="mt-5 grid gap-4 @2xl:grid-cols-[1.4fr_0.9fr]">
          <div>
            <p className="text-sm font-semibold">Monthly Spending Trend</p>
            <div className="h-48">
              <ResponsiveContainer>
                <AreaChart data={trend}>
                  <defs>
                    <linearGradient id="intel-spend-fill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#7c3aed" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="#7c3aed" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#94a3b8" }} />
                  <YAxis hide />
                  <Tooltip formatter={(value) => [formatINR(Number(value)), "Expenses"]} />
                  <Area type="monotone" dataKey="expenses" stroke="#7c3aed" strokeWidth={2.5} fill="url(#intel-spend-fill)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div>
            <p className="text-sm font-semibold">Top Food Merchants</p>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-zinc-400">
              Debits in Food & Dining for {data?.period.key === "custom" ? "last month" : data?.period.label ?? "last month"} via merchants analytics.
            </p>
            <ul className="mt-3 space-y-2.5">
              {topMerchants.length === 0 ? (
                <li className="text-xs text-slate-500 dark:text-zinc-400">No food merchants in this period.</li>
              ) : null}
              {topMerchants.map((item, index) => (
                <li key={item.name}>
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 font-medium">
                      <span className="h-2 w-2 rounded-full" style={{ background: MERCHANT_COLORS[index % MERCHANT_COLORS.length] }} />
                      {item.name}
                    </span>
                    <span className="font-semibold">
                      {formatINR(item.amount)} <span className="font-medium text-slate-400 dark:text-zinc-500">{Math.round(item.share)}%</span>
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-violet-50 dark:bg-white/5">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.max(6, (Number(item.amount) / maxMerchant) * 100)}%`,
                        background: MERCHANT_COLORS[index % MERCHANT_COLORS.length],
                      }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {insight ? (
          <div className="mt-4 rounded-2xl bg-violet-50 p-4 dark:bg-[#0c0c0e] dark:ring-1 dark:ring-white/8">
            <p className="flex items-center gap-2 text-sm font-bold text-violet-800 dark:text-violet-200">
              <Sparkles className="h-4 w-4" /> AI Insight
            </p>
            <p className="mt-1 text-sm text-slate-600 dark:text-zinc-300">
              <span className="font-semibold text-slate-800 dark:text-zinc-100">{insight.title}.</span> {insight.body}
            </p>
          </div>
        ) : null}

        <div className="mt-4">
          <p className="text-sm font-bold">Recommended Actions</p>
          <div className="ft-intel-actions mt-3 grid grid-cols-2 gap-2 @2xl:grid-cols-4">
            <Action
              icon={Target}
              title="Adjust Food Budget"
              body={food ? `${formatINR(food.amount)} went to ${food.name.toLowerCase()} this period.` : "Ask FinTwin for a food budget."}
              onClick={() => onAsk("Suggest a food budget based on this period.")}
            />
            <Action
              icon={Bell}
              title="Set a Threshold"
              body="Get an alert when food spend crosses your usual level."
              onClick={() => onAsk("Which category increased the most?")}
            />
            <Action
              icon={TrendingUp}
              title="Analyze Habits"
              body="See dining frequency and the merchants behind it."
              onClick={() => onAsk("How much did I spend on food this month compared to last month?")}
            />
            <Action
              icon={Sparkles}
              title="Find Alternatives"
              body="Ask for a lower-spend pattern using your own history."
              onClick={() => onAsk("How much money was saved last month?")}
            />
          </div>
        </div>
      </section>

      <div className="ft-intel-side space-y-4 @3xl:@max-5xl:grid @3xl:@max-5xl:grid-cols-2 @3xl:@max-5xl:items-start @3xl:@max-5xl:gap-4 @3xl:@max-5xl:space-y-0 @5xl:col-start-2 @5xl:row-span-2 @5xl:row-start-1">
        <section className="ft-card p-5">
          <h2 className="font-bold">Financial Health</h2>
          {data ? <HealthRing score={data.health.score} label={data.health.label} /> : null}
          <ul className="mt-2 space-y-2">
            {(data?.health.flags ?? []).map((flag) => (
              <li key={flag.label} className="ft-intel-flag flex items-center gap-2.5 text-sm">
                <span className={cn("ft-intel-flag-dot inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white", flag.ok ? "bg-emerald-700" : "bg-amber-700")}>
                  {flag.ok ? "✓" : "!"}
                </span>
                <span className="min-w-0 flex-1">{flag.label}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="ft-card p-5">
          <h2 className="font-bold">Key Insights {data ? <span className="font-medium text-slate-400 dark:text-zinc-500">({data.period.label})</span> : null}</h2>
          <ul className="mt-3 space-y-2">
            {(data?.insights ?? []).slice(0, 4).map((item) => (
              <li key={item.title} className="flex items-start justify-between gap-2 rounded-2xl bg-violet-50/70 px-3 py-2 text-sm dark:bg-[#0c0c0e] dark:ring-1 dark:ring-white/8">
                <span className="flex min-w-0 flex-1 gap-2">
                  <InsightGlyph kind={item.kind} />
                  <span className="min-w-0">
                    <span className="font-semibold">{item.title}.</span> {item.body}
                  </span>
                </span>
                <ArrowUpRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-zinc-500" />
              </li>
            ))}
          </ul>
        </section>

        <section className="@container ft-card p-5">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-violet-600 dark:text-violet-400" />
            <h2 className="font-bold">Generate a Report</h2>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">Get a detailed financial report with AI insights.</p>
          <div className="mt-3 grid gap-2">
            {[
              { label: "Monthly Financial Report", icon: FileText },
              { label: "Spending Analysis Report", icon: ShoppingBag },
              { label: "Anomaly Report", icon: AlertTriangle },
              { label: "Forecast Report", icon: CalendarClock },
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                className="ft-intel-report-btn flex items-center justify-between gap-2 rounded-2xl bg-violet-50 px-3 py-2 text-left text-xs font-semibold leading-snug text-slate-700 dark:bg-[#0c0c0e] dark:text-zinc-200 dark:ring-1 dark:ring-white/8 @lg:py-2.5 @lg:text-sm"
                onClick={onReports}
              >
                <span className="inline-flex min-w-0 items-center gap-2">
                  <item.icon className="h-3.5 w-3.5 shrink-0 text-violet-600 dark:text-violet-400 @lg:h-4 @lg:w-4" />
                  <span className="min-w-0">{item.label}</span>
                </span>
                <ArrowUpRight className="h-3 w-3 shrink-0 text-slate-400 dark:text-zinc-500 @lg:h-3.5 @lg:w-3.5" />
              </button>
            ))}
          </div>
        </section>
      </div>

      <section className="@container ft-card space-y-4 p-5 @5xl:col-start-1 @5xl:row-start-2">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-bold">Cash flow pulse</h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">
              Income vs expenses for {data?.period.label ?? "this period"} — the same twin series that grounds assistant answers.
            </p>
          </div>
          {data ? (
            <div className="flex flex-wrap gap-2 text-xs font-semibold">
              <span className="rounded-full bg-emerald-50 px-3 py-1 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
                Income {formatINR(data.kpis.income)}
              </span>
              <span className="rounded-full bg-rose-50 px-3 py-1 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
                Expenses {formatINR(data.kpis.expenses)}
              </span>
              <span className="rounded-full bg-violet-50 px-3 py-1 text-violet-700 dark:bg-white/5 dark:text-violet-300">
                Net {formatINR(data.kpis.net_cash_flow)}
              </span>
            </div>
          ) : null}
        </div>
        {data ? <CashflowBars data={data.cashflow_trend} /> : <p className="text-sm text-slate-500 dark:text-zinc-400">Loading twin cash flow…</p>}

        <div className="grid gap-3 @2xl:grid-cols-2 @5xl:grid-cols-3">
          <div className="rounded-2xl bg-violet-50 p-4 dark:bg-white/5">
            <p className="text-xs font-semibold uppercase tracking-wide text-violet-600 dark:text-violet-300">Watch flags</p>
            <ul className="mt-3 space-y-2 text-sm">
              {(data?.anomalies ?? []).slice(0, 2).map((item) => (
                <li key={item.id} className="rounded-xl bg-amber-50 px-3 py-2 dark:bg-amber-500/10">
                  <p className="font-semibold text-amber-900 dark:text-amber-200">{item.title}</p>
                  <p className="mt-0.5 text-[11px] text-amber-800 dark:text-amber-200/80 line-clamp-2">{item.explanation}</p>
                </li>
              ))}
              {!data?.anomalies.length ? (
                <li className="rounded-xl bg-emerald-50 px-3 py-2 text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-200">
                  No open anomalies in this window.
                </li>
              ) : null}
            </ul>
          </div>
          <div className="rounded-2xl bg-violet-50 p-4 dark:bg-white/5">
            <p className="text-xs font-semibold uppercase tracking-wide text-violet-600 dark:text-violet-300">Upcoming bills</p>
            <ul className="mt-3 space-y-2 text-sm">
              {(data?.upcoming_bills ?? []).slice(0, 3).map((bill) => (
                <li key={bill.id} className="flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 dark:bg-[#0c0c0e]">
                  <span className="truncate font-semibold text-slate-800 dark:text-zinc-100">{bill.name}</span>
                  <span className="shrink-0 font-bold tabular-nums">{formatINR(bill.expected_amount)}</span>
                </li>
              ))}
              {!data?.upcoming_bills.length ? (
                <li className="text-slate-500 dark:text-zinc-400">No recurring bills on the twin calendar.</li>
              ) : null}
            </ul>
          </div>
          <div className="rounded-2xl bg-violet-50 p-4 dark:bg-white/5 @2xl:col-span-2 @5xl:col-span-1">
            <p className="text-xs font-semibold uppercase tracking-wide text-violet-600 dark:text-violet-300">Ask next</p>
            <ul className="mt-3 space-y-2">
              {[
                "Why did expenses rise versus the prior period?",
                "Which merchants drove dining spend?",
                "How much runway do my liquid assets cover?",
              ].map((q) => (
                <li key={q}>
                  <button
                    type="button"
                    onClick={() => onAsk(q)}
                    className="ft-intel-ask-next flex w-full items-center justify-between gap-3 rounded-xl bg-white px-3 py-2.5 text-left text-sm font-semibold leading-snug text-slate-800 ring-1 ring-violet-100 transition hover:ring-violet-300 dark:bg-[#0c0c0e] dark:text-zinc-100 dark:ring-white/8"
                  >
                    <span className="min-w-0 flex-1 whitespace-normal break-words">{q}</span>
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-violet-500" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}
