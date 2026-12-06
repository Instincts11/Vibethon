"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowUpRight,
  Bell,
  Bot,
  CalendarClock,
  Download,
  FileText,
  MessageCircle,
  PiggyBank,
  RefreshCw,
  Share2,
  ShoppingBag,
  Sparkles,
  Target,
  TrendingUp,
  UserRound,
  Utensils,
  BarChart3,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { CashflowBars } from "@/components/charts/cashflow-bars";
import { HealthRing } from "@/components/charts/health-ring";
import { SpendDonut } from "@/components/charts/spend-donut";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import { ProvenanceBanner } from "@/components/ui/provenance-banner";
import { api, type ChatResponse, type ForecastResponse, type OverviewResponse } from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatINR } from "@/lib/money";
import { INTELLIGENCE_TABS } from "@/lib/nav";
import { useOverview } from "@/hooks/use-overview";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const SUGGESTIONS = [
  { label: "Why did it increase?", question: "How much did I spend on food last month?" },
  { label: "Show category breakup", question: "How much did I spend on food last month by merchant?" },
  { label: "Compare last 3 months", question: "How much money was saved last month?" },
  { label: "Suggest a budget", question: "What happens if my salary is delayed by 30 days?" },
];

const TABS: { label: (typeof INTELLIGENCE_TABS)[number]; icon: typeof MessageCircle }[] = [
  { label: "AI Assistant", icon: MessageCircle },
  { label: "Analytics", icon: BarChart3 },
  { label: "Anomalies", icon: AlertTriangle },
  { label: "Recurring Payments", icon: RefreshCw },
  { label: "Forecast", icon: TrendingUp },
  { label: "Reports", icon: FileText },
];

const MERCHANT_COLORS = ["#f97316", "#e11d48", "#7c3aed", "#0ea5e9", "#94a3b8"];

type ChatMessage = { role: "user" | "assistant"; text: string; at: string; payload?: ChatResponse };

function rangeChip(start: string, end: string) {
  const fmt = (iso: string) => {
    const [year, month, day] = iso.split("-").map(Number);
    return `${MONTHS[(month || 1) - 1]} ${day}, ${year}`;
  };
  return `${fmt(start)} – ${fmt(end)}`;
}

function clockLabel() {
  return new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

export default function IntelligencePage() {
  useQuery({ queryKey: ["seed"], queryFn: () => api.seed(), staleTime: Infinity });
  const [tab, setTab] = useState<(typeof INTELLIGENCE_TABS)[number]>("AI Assistant");
  const [question, setQuestion] = useState("");
  const [conversationId, setConversationId] = useState<string>();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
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
  const chat = useMutation({
    mutationFn: (value: string) => api.chat(value, conversationId),
    onSuccess: (payload, sent) => {
      const at = clockLabel();
      setConversationId(payload.conversation_id);
      setMessages((current) => [
        ...current,
        { role: "user", text: sent, at },
        { role: "assistant", text: payload.answer, at, payload },
      ]);
    },
  });
  const data = overview.data;

  function ask(value: string) {
    const trimmed = value.trim();
    if (!trimmed || chat.isPending) return;
    chat.mutate(trimmed);
    setQuestion("");
  }

  return (
    <div className="ft-violet-surface space-y-5">
      <div className="relative overflow-hidden rounded-[28px] bg-[linear-gradient(135deg,#faf8ff_0%,#ffffff_45%,#f3edff_100%)] p-5 shadow-[var(--ft-shadow)] ring-1 ring-violet-100/80 dark:bg-none dark:bg-transparent dark:p-0 dark:shadow-none dark:ring-0 sm:p-6 dark:sm:p-0">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_20%_0%,rgba(167,139,250,0.34),transparent_58%),radial-gradient(ellipse_at_70%_40%,rgba(124,58,237,0.18),transparent_55%)] dark:bg-[radial-gradient(ellipse_at_35%_10%,rgba(139,92,246,0.42),transparent_52%),radial-gradient(ellipse_at_75%_50%,rgba(76,29,149,0.28),transparent_60%),linear-gradient(90deg,rgba(8,9,10,0.2),transparent_55%)]"
        />
        <div className="relative flex flex-wrap items-end justify-between gap-4 px-1 py-2">
          <div className="flex items-start gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-2xl bg-white text-violet-600 shadow-sm ring-1 ring-violet-100 dark:bg-[#111113] dark:text-violet-300 dark:ring-white/10 dark:shadow-[0_0_24px_rgba(139,92,246,0.25)]">
              <Sparkles className="h-5 w-5" />
            </span>
            <div>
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

      <div className="flex gap-1 overflow-x-auto border-b border-violet-100 dark:border-white/10">
        {TABS.map((item) => {
          const Icon = item.icon;
          const active = tab === item.label;
          return (
            <button
              key={item.label}
              type="button"
              onClick={() => setTab(item.label)}
              className={cn(
                "inline-flex items-center gap-2 whitespace-nowrap border-b-2 px-3 py-3 text-sm font-semibold transition",
                active
                  ? "border-violet-600 text-violet-700 dark:border-violet-400 dark:text-violet-300"
                  : "border-transparent text-slate-500 hover:text-violet-700 dark:text-zinc-400 dark:hover:text-violet-300",
              )}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      {data ? <ProvenanceBanner provenance={data.provenance} limitations={data.data_limitations} /> : null}

      {tab === "AI Assistant" ? (
        <AssistantView
          data={data}
          messages={messages}
          pending={chat.isPending}
          question={question}
          merchants={merchants.data?.items ?? []}
          onQuestion={setQuestion}
          onAsk={ask}
          onReports={() => setTab("Reports")}
        />
      ) : null}

      {tab === "Analytics" && data ? <AnalyticsPanel data={data} /> : null}
      {tab === "Anomalies" && data ? <AnomaliesPanel data={data} /> : null}
      {tab === "Recurring Payments" && data ? <RecurringPanel data={data} /> : null}
      {tab === "Forecast" && data ? <ForecastPanel data={data} /> : null}
      {tab === "Reports" && data ? <ReportsPanel data={data} /> : null}
    </div>
  );
}

function AssistantView({
  data,
  messages,
  pending,
  question,
  merchants,
  onQuestion,
  onAsk,
  onReports,
}: {
  data?: OverviewResponse;
  messages: ChatMessage[];
  pending: boolean;
  question: string;
  merchants: { name: string; amount: string; share: number }[];
  onQuestion: (value: string) => void;
  onAsk: (value: string) => void;
  onReports: () => void;
}) {
  const food = data?.spending_by_category.find((item) => /food/i.test(item.name));
  const latest = [...messages].reverse().find((item) => item.payload)?.payload;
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
  const threadRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const thread = threadRef.current;
    if (!thread) return;
    thread.scrollTop = thread.scrollHeight;
  }, [messages, pending]);

  return (
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(280px,0.9fr)_minmax(420px,1.35fr)_minmax(240px,0.72fr)]">
      <section className="ft-card flex h-[34rem] max-h-[34rem] min-h-0 flex-col overflow-hidden p-4 xl:row-start-1">
        <div className="flex shrink-0 items-center gap-3">
          <RobotIcon />
          <div>
            <h2 className="font-bold">Ask FinTwin AI</h2>
            <p className="flex items-center gap-1.5 text-xs text-emerald-600">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Online · Your Financial Intelligence Partner
            </p>
          </div>
        </div>

        <div ref={threadRef} className="ft-scroll-hide mt-3 min-h-0 flex-1 space-y-3 overflow-y-auto pr-0.5">
          {messages.length === 0 ? (
            <div className="space-y-3">
              <AssistantBubble at="">
                <p className="font-semibold text-slate-800 dark:text-zinc-100">Hi — I&apos;m your FinTwin assistant.</p>
                <p className="mt-1.5 text-slate-600 dark:text-zinc-300">
                  I read your live twin: income, expenses, merchants, bills, and anomalies. Numbers stay grounded in your ledger — balances are never invented.
                </p>
              </AssistantBubble>
              <div className="rounded-2xl bg-violet-50/80 p-3 dark:bg-[#0c0c0e] dark:ring-1 dark:ring-white/8">
                <p className="text-xs font-semibold uppercase tracking-wide text-violet-600 dark:text-violet-300">Try asking</p>
                <ul className="mt-2 space-y-2">
                  {[
                    { q: "How much did I spend on food last month?", hint: "Category total + vs prior period" },
                    { q: "Which merchants drove dining spend?", hint: "Breakup by restaurant & delivery" },
                    { q: "How much money was saved last month?", hint: "Surplus, savings rate, runway" },
                    { q: "What happens if my salary is delayed by 30 days?", hint: "Liquidity stress test" },
                  ].map((item) => (
                    <li key={item.q}>
                      <button
                        type="button"
                        onClick={() => onAsk(item.q)}
                        className="w-full rounded-xl bg-white px-3 py-2.5 text-left text-sm ring-1 ring-violet-100 transition hover:ring-violet-300 dark:bg-[#161618] dark:ring-white/8 dark:hover:ring-violet-500/40"
                      >
                        <span className="font-semibold text-slate-800 dark:text-zinc-100">{item.q}</span>
                        <span className="mt-0.5 block text-[11px] text-slate-500 dark:text-zinc-400">{item.hint}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
              {data ? (
                <AssistantBubble at="">
                  <p className="text-slate-600 dark:text-zinc-300">
                    For <span className="font-semibold text-slate-800 dark:text-zinc-100">{data.period.label}</span>, expenses are{" "}
                    <span className="font-semibold text-slate-800 dark:text-zinc-100">{formatINR(data.kpis.expenses)}</span>
                    {change !== null && change !== undefined
                      ? `, ${change > 0 ? "up" : "down"} ${Math.abs(change).toFixed(1)}% vs the previous period`
                      : ""}
                    {food ? (
                      <>
                        . Food & dining alone is <span className="font-semibold text-slate-800 dark:text-zinc-100">{formatINR(food.amount)}</span> ({food.share}% of spend).
                      </>
                    ) : (
                      "."
                    )}
                  </p>
                </AssistantBubble>
              ) : null}
            </div>
          ) : null}
          {messages.map((message, index) =>
            message.role === "user" ? (
              <UserBubble key={`${message.role}-${index}`} at={message.at} text={message.text} />
            ) : (
              <AssistantBubble key={`${message.role}-${index}`} at={message.at}>
                <p>{message.text}</p>
                {message.payload?.insights?.length ? (
                  <div className="mt-3">
                    <p className="font-semibold">Key takeaways:</p>
                    <ul className="mt-1 space-y-1 text-slate-600 dark:text-zinc-300">
                      {message.payload.insights.map((item) => (
                        <li key={item} className="flex gap-2">
                          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-violet-500" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </AssistantBubble>
            ),
          )}
          {pending ? (
            <AssistantBubble at="">
              <span className="inline-flex items-center gap-2 text-slate-500 dark:text-zinc-400">
                Analyzing your transactions
                <span className="inline-flex gap-1">
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-violet-400 [animation-delay:0ms]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-violet-400 [animation-delay:120ms]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-violet-400 [animation-delay:240ms]" />
                </span>
              </span>
            </AssistantBubble>
          ) : null}
        </div>

        <div className="mt-3 flex shrink-0 flex-wrap gap-2">
          {SUGGESTIONS.map((item) => (
            <button
              key={item.label}
              type="button"
              className="rounded-full bg-violet-50 dark:bg-white/5 px-3 py-1.5 text-xs font-semibold text-violet-700 dark:text-violet-300 ring-1 ring-violet-100 dark:ring-white/10"
              onClick={() => onAsk(item.question)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <form
          className="mt-3 flex shrink-0 items-center gap-2 rounded-full bg-violet-50 dark:bg-white/5 p-1.5 ring-1 ring-violet-100 dark:ring-white/10"
          onSubmit={(event) => {
            event.preventDefault();
            onAsk(question);
          }}
        >
          <Sparkles className="ml-2 h-4 w-4 shrink-0 text-violet-500" />
          <input
            value={question}
            onChange={(event) => onQuestion(event.target.value)}
            className="min-w-0 flex-1 bg-transparent px-1 py-2 text-sm outline-none"
            placeholder="Ask anything about your finances..."
          />
          <button type="submit" aria-label="Send" className="grid h-9 w-9 place-items-center rounded-full bg-violet-600 text-white">
            <ArrowUpRight className="h-4 w-4" />
          </button>
        </form>
      </section>

      <section className="ft-card p-5 xl:row-start-1">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-2xl bg-violet-50 dark:bg-white/5 text-violet-600 dark:text-violet-400">
              <Utensils className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-bold">{latest?.visualization.title || "Food Spending Analysis"}</h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400">A detailed comparison and insights for your food and dining expenses.</p>
            </div>
          </div>
          <div className="flex gap-2">
            <button type="button" className="inline-flex items-center gap-1 rounded-full bg-violet-50 dark:bg-white/5 px-3 py-1.5 text-xs font-semibold text-violet-700 dark:text-violet-300" onClick={onReports}>
              <Download className="h-3.5 w-3.5" /> Export
            </button>
            <button
              type="button"
              aria-label="Copy insight"
              className="grid h-8 w-8 place-items-center rounded-full bg-violet-50 dark:bg-white/5 text-violet-700 dark:text-violet-300"
              onClick={() => {
                const text = insight ? `${insight.title}. ${insight.body}` : "Food spending insight";
                void navigator.clipboard?.writeText(text);
              }}
            >
              <Share2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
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

        <div className="mt-5 grid gap-4 lg:grid-cols-[1.4fr_0.9fr]">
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
          <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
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

      <div className="space-y-4 xl:row-span-2 xl:row-start-1 xl:col-start-3">
        <section className="ft-card p-5">
          <h2 className="font-bold">Financial Health</h2>
          {data ? <HealthRing score={data.health.score} label={data.health.label} /> : null}
          <ul className="mt-2 space-y-2">
            {(data?.health.flags ?? []).map((flag) => (
              <li key={flag.label} className="flex items-center gap-2 text-sm">
                <span className={cn("grid h-4 w-4 place-items-center rounded-full text-[10px] text-white", flag.ok ? "bg-emerald-500" : "bg-amber-500")}>
                  {flag.ok ? "✓" : "!"}
                </span>
                {flag.label}
              </li>
            ))}
          </ul>
        </section>

        <section className="ft-card p-5">
          <h2 className="font-bold">Key Insights {data ? <span className="font-medium text-slate-400 dark:text-zinc-500">({data.period.label})</span> : null}</h2>
          <ul className="mt-3 space-y-2">
            {(data?.insights ?? []).slice(0, 4).map((item) => (
              <li key={item.title} className="flex items-start justify-between gap-2 rounded-2xl bg-violet-50/70 px-3 py-2 text-sm dark:bg-[#0c0c0e] dark:ring-1 dark:ring-white/8">
                <span className="flex gap-2">
                  <InsightGlyph kind={item.kind} />
                  <span>
                    <span className="font-semibold">{item.title}.</span> {item.body}
                  </span>
                </span>
                <ArrowUpRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-zinc-500" />
              </li>
            ))}
          </ul>
        </section>

        <section className="ft-card p-5">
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
                className="flex items-center justify-between rounded-2xl bg-violet-50 px-3 py-2.5 text-left text-sm font-semibold text-slate-700 dark:bg-[#0c0c0e] dark:text-zinc-200 dark:ring-1 dark:ring-white/8"
                onClick={onReports}
              >
                <span className="inline-flex items-center gap-2">
                  <item.icon className="h-4 w-4 text-violet-600 dark:text-violet-400" />
                  {item.label}
                </span>
                <ArrowUpRight className="h-3.5 w-3.5 text-slate-400 dark:text-zinc-500" />
              </button>
            ))}
          </div>
        </section>
      </div>

      <section className="ft-card space-y-4 p-5 xl:col-span-2 xl:col-start-1 xl:row-start-2">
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

        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          <div className="rounded-2xl bg-violet-50 p-4 dark:bg-white/5">
            <p className="text-xs font-semibold uppercase tracking-wide text-violet-600 dark:text-violet-300">Watch flags</p>
            <ul className="mt-3 space-y-2 text-sm">
              {(data?.anomalies ?? []).slice(0, 2).map((item) => (
                <li key={item.id} className="rounded-xl bg-amber-50 px-3 py-2 dark:bg-amber-500/10">
                  <p className="font-semibold text-amber-900 dark:text-amber-200">{item.title}</p>
                  <p className="mt-0.5 text-[11px] text-amber-800/80 dark:text-amber-200/80 line-clamp-2">{item.explanation}</p>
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
          <div className="rounded-2xl bg-violet-50 p-4 dark:bg-white/5 md:col-span-2 xl:col-span-1">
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
                    className="flex w-full items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 text-left text-sm font-semibold text-slate-800 ring-1 ring-violet-100 transition hover:ring-violet-300 dark:bg-[#0c0c0e] dark:text-zinc-100 dark:ring-white/8"
                  >
                    <span className="min-w-0 truncate">{q}</span>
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

function RobotIcon() {
  return (
    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-violet-600 text-white shadow-sm" aria-hidden>
      <Bot className="h-5 w-5" />
    </span>
  );
}

function HumanIcon() {
  return (
    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-orange-100 text-orange-700 ring-2 ring-white dark:ring-white/20" aria-label="You">
      <UserRound className="h-5 w-5" />
    </span>
  );
}

function AssistantBubble({ children, at }: { children: ReactNode; at: string }) {
  return (
    <div className="flex items-start gap-2">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-2xl bg-violet-600 text-white" aria-label="FinTwin AI">
        <Bot className="h-5 w-5" />
      </span>
      <div className="min-w-0 flex-1 rounded-2xl rounded-tl-md bg-white px-3 py-2 text-sm shadow-sm ring-1 ring-violet-100 dark:bg-[#0c0c0e] dark:ring-white/8">
        {children}
        {at ? <p className="mt-1 text-right text-[10px] text-slate-400 dark:text-zinc-500">{at}</p> : null}
      </div>
    </div>
  );
}

function UserBubble({ text, at }: { text: string; at: string }) {
  return (
    <div className="flex items-start gap-2">
      <div className="min-w-0 flex-1 rounded-2xl rounded-tr-md bg-violet-50 px-3 py-2 text-sm text-slate-800 dark:bg-[#161618] dark:text-zinc-100 dark:ring-1 dark:ring-white/8">
        {text}
        {at ? <p className="mt-1 text-right text-[10px] text-slate-400 dark:text-zinc-500">{at}</p> : null}
      </div>
      <HumanIcon />
    </div>
  );
}

function insightIcon(item: { kind?: string; title?: string }): LucideIcon {
  const key = `${item.kind ?? ""} ${item.title ?? ""}`.toLowerCase();
  if (key.includes("spend") || key.includes("spending")) return TrendingUp;
  if (key.includes("bill") || key.includes("recurring")) return CalendarClock;
  if (key.includes("unusual") || key.includes("anomal")) return AlertTriangle;
  if (key.includes("saving") || key.includes("surplus") || key.includes("suggestion")) return PiggyBank;
  return Sparkles;
}

const METRIC_PASTELS = {
  violet: "bg-violet-50 border border-violet-200 dark:bg-violet-500/10 dark:border-violet-500/20",
  indigo: "bg-indigo-50 border border-indigo-200 dark:bg-indigo-500/10 dark:border-indigo-500/20",
  fuchsia: "bg-fuchsia-50 border border-fuchsia-200 dark:bg-fuchsia-500/10 dark:border-fuchsia-500/20",
  purple: "bg-purple-50 border border-purple-200 dark:bg-purple-500/10 dark:border-purple-500/20",
  sky: "bg-sky-50 border border-sky-200 dark:bg-sky-500/10 dark:border-sky-500/20",
  amber: "bg-amber-50 border border-amber-200 dark:bg-amber-500/10 dark:border-amber-500/20",
  emerald: "bg-emerald-50 border border-emerald-200 dark:bg-emerald-500/10 dark:border-emerald-500/20",
  pink: "bg-pink-50 border border-pink-200 dark:bg-pink-500/10 dark:border-pink-500/20",
  rose: "bg-rose-50 border border-rose-200 dark:bg-rose-500/10 dark:border-rose-500/20",
} as const;

function Metric({
  label,
  value,
  hint,
  tone,
  accent = "violet",
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: "rose" | "emerald";
  accent?: keyof typeof METRIC_PASTELS;
}) {
  return (
    <div className={cn("ft-stat p-3.5", METRIC_PASTELS[accent])}>
      <p
        className={cn(
          "text-lg font-extrabold tracking-tight",
          tone === "rose"
            ? "text-rose-700 dark:text-rose-300"
            : tone === "emerald"
              ? "text-emerald-700 dark:text-emerald-300"
              : "text-slate-900 dark:text-zinc-50",
        )}
      >
        {value}
      </p>
      <p className="mt-1 text-[11px] font-medium text-slate-500 dark:text-zinc-400">{hint || label}</p>
      {hint ? <p className="text-[11px] text-slate-400 dark:text-zinc-500">{label}</p> : null}
    </div>
  );
}

function Action({
  icon: Icon,
  title,
  body,
  onClick,
}: {
  icon: typeof Target;
  title: string;
  body: string;
  onClick: () => void;
}) {
  return (
    <button type="button" onClick={onClick} className="rounded-2xl bg-violet-50/80 p-3 text-left ring-1 ring-violet-100 dark:bg-[#0c0c0e] dark:ring-white/8">
      <Icon className="h-4 w-4 text-violet-600 dark:text-violet-400" />
      <p className="mt-2 text-xs font-bold">{title}</p>
      <p className="mt-1 text-[11px] leading-snug text-slate-500 dark:text-zinc-400">{body}</p>
    </button>
  );
}

function InsightGlyph({ kind }: { kind: string }) {
  if (/bill|recurring/i.test(kind)) return <RefreshCw className="mt-0.5 h-3.5 w-3.5 shrink-0 text-violet-600 dark:text-violet-400" />;
  if (/anomal/i.test(kind)) return <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />;
  if (/save|health/i.test(kind)) return <TrendingUp className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />;
  return <ShoppingBag className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />;
}

function AnalyticsPanel({ data }: { data: OverviewResponse }) {
  const categories = [...data.spending_by_category].sort((a, b) => Number(b.amount) - Number(a.amount));
  const top = categories[0];
  const budgetLines = data.budgets[0]?.categories ?? [];
  const trend = data.cashflow_trend.map((point) => ({
    month: point.month,
    expenses: Number(point.expenses),
    income: Number(point.income),
  }));

  return (
    <div className="space-y-4">
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <Metric accent="rose" label="Total expenses" value={formatINR(data.kpis.expenses)} hint={data.period.label} />
        <Metric
          accent="amber"
          label="vs previous period"
          value={
            data.kpis.expense_change_pct === null || data.kpis.expense_change_pct === undefined
              ? "—"
              : `${data.kpis.expense_change_pct > 0 ? "+" : ""}${data.kpis.expense_change_pct.toFixed(1)}%`
          }
          tone={data.kpis.expense_change_pct !== null && data.kpis.expense_change_pct > 0 ? "rose" : "emerald"}
        />
        <Metric accent="violet" label="Top category" value={top ? formatINR(top.amount) : "—"} hint={top ? `${top.name} · ${top.share}%` : undefined} />
        <Metric accent="emerald" label="Net cash flow" value={formatINR(data.kpis.net_cash_flow)} tone={Number(data.kpis.net_cash_flow) >= 0 ? "emerald" : "rose"} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.25fr_1fr_0.9fr]">
        <section className="ft-card p-5">
          <h2 className="font-bold">Spend trend</h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">Income vs expenses across {data.period.label}.</p>
          <div className="mt-2 h-56">
            <ResponsiveContainer>
              <AreaChart data={trend}>
                <defs>
                  <linearGradient id="analytics-expense-fill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#7c3aed" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="#7c3aed" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#94a3b8" }} />
                <YAxis hide />
                <Tooltip
                  formatter={(value, name) => [formatINR(Number(value)), name === "expenses" ? "Expenses" : "Income"]}
                />
                <Area type="monotone" dataKey="income" stroke="#34d399" strokeWidth={2} fillOpacity={0} />
                <Area type="monotone" dataKey="expenses" stroke="#7c3aed" strokeWidth={2.5} fill="url(#analytics-expense-fill)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="ft-card p-5">
          <h2 className="font-bold">Category breakup</h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">Share of total spend for this period.</p>
          <ul className="mt-4 space-y-3">
            {categories.map((item) => (
              <li key={item.name}>
                <div className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2 font-medium">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: item.color || "#7c3aed" }} />
                    {item.name}
                  </span>
                  <span className="font-semibold">
                    {formatINR(item.amount)} <span className="font-medium text-slate-400 dark:text-zinc-500">{item.share}%</span>
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-violet-50 dark:bg-white/5">
                  <div className="h-full rounded-full" style={{ width: `${Math.max(4, item.share)}%`, background: item.color || "#7c3aed" }} />
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="ft-card p-5">
          <h2 className="font-bold">Category mix</h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">Same shares as Overview.</p>
          <div className="mt-3">
            <SpendDonut data={data.spending_by_category} total={data.kpis.expenses} />
          </div>
        </section>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <section className="ft-card p-5">
          <h2 className="font-bold">Budget pressure</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">Twin budget lines vs analytics categories.</p>
          <ul className="mt-3 space-y-2">
            {budgetLines.length === 0 ? (
              <li className="text-sm text-slate-500 dark:text-zinc-400">No budget lines on this twin.</li>
            ) : (
              budgetLines.map((item) => (
                <li key={item.name} className="rounded-2xl bg-violet-50 p-3 dark:bg-white/5">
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
              ))
            )}
          </ul>
        </section>
        <section className="ft-card p-5">
          <h2 className="font-bold">Recent ledger sample</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {data.recent_transactions.slice(0, 5).map((txn) => (
              <li key={txn.id} className="flex justify-between gap-2 rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{txn.merchant ?? txn.description}</p>
                  <p className="text-[11px] text-slate-500 dark:text-zinc-400">{txn.category}</p>
                </div>
                <span className={`shrink-0 font-bold tabular-nums ${Number(txn.amount) < 0 ? "text-rose-600" : "text-emerald-600"}`}>{formatINR(txn.amount)}</span>
              </li>
            ))}
          </ul>
        </section>
        <section className="ft-card p-5">
          <h2 className="font-bold">Health & goals</h2>
          <div className="mt-3 flex flex-wrap items-center gap-4">
            <HealthRing score={data.health.score} label={data.health.label} />
            <ul className="min-w-[140px] space-y-1.5 text-xs text-slate-600 dark:text-zinc-300">
              {data.health.flags.slice(0, 3).map((flag) => (
                <li key={flag.label} className="flex items-center gap-2">
                  <span className={`h-2 w-2 rounded-full ${flag.ok ? "bg-emerald-500" : "bg-amber-400"}`} />
                  {flag.label}
                </li>
              ))}
            </ul>
          </div>
          <ul className="mt-4 space-y-2 text-sm">
            {data.goals.slice(0, 3).map((goal) => (
              <li key={goal.id} className="rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
                <div className="flex justify-between">
                  <span className="font-semibold">{goal.name}</span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-300">{Math.round(goal.progress)}%</span>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="ft-card p-5">
        <h2 className="font-bold">AI reading</h2>
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          {(data.insights.length ? data.insights : [{ title: "No insight yet", body: "Ask the assistant for a deeper category reading.", kind: "info" }]).slice(0, 4).map((item) => {
            const Icon = insightIcon(item);
            return (
              <div key={item.title} className="rounded-2xl bg-violet-50 p-4 dark:bg-[#0c0c0e] dark:ring-1 dark:ring-white/8">
                <p className="flex items-center gap-2 text-sm font-bold">
                  <Icon className="h-4 w-4 text-violet-600 dark:text-violet-400" />
                  {item.title}
                </p>
                <p className="mt-1 text-sm text-slate-600 dark:text-zinc-300">{item.body}</p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function AnomaliesPanel({ data }: { data: OverviewResponse }) {
  const high = data.anomalies.filter((item) => item.severity.toLowerCase() === "high").length;
  const topSpend = [...data.spending_by_category].sort((a, b) => Number(b.amount) - Number(a.amount))[0];
  return (
    <div className="space-y-4">
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <Metric accent="amber" label="Flagged this period" value={String(data.anomalies.length)} />
        <Metric accent="rose" label="High severity" value={String(high)} tone={high ? "rose" : "emerald"} />
        <Metric
          accent="pink"
          label="Expense change"
          value={data.kpis.expense_change_pct === null || data.kpis.expense_change_pct === undefined ? "—" : `${data.kpis.expense_change_pct.toFixed(1)}%`}
          tone={data.kpis.expense_change_pct !== null && data.kpis.expense_change_pct > 0 ? "rose" : "emerald"}
        />
        <Metric accent="indigo" label="Period" value={data.period.label} />
      </div>

      <section className="ft-card p-5">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-bold">Detected anomalies</h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">Unusual amounts or merchants compared with your recent pattern — amounts stay twin-authored.</p>
          </div>
          <span className="rounded-full bg-violet-50 px-3 py-1 text-xs font-semibold text-violet-700 dark:bg-white/5 dark:text-violet-300">{data.period.label}</span>
        </div>
        {data.anomalies.length === 0 ? (
          <p className="mt-4 rounded-2xl bg-emerald-50 p-4 text-sm text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-200">
            No anomalies in this range. Spending looks consistent with your recent twin.
          </p>
        ) : (
          <ul className="mt-4 grid gap-3 md:grid-cols-2">
            {data.anomalies.map((item) => (
              <li key={item.id} className="rounded-2xl bg-amber-50 p-4 dark:bg-amber-500/10 dark:ring-1 dark:ring-amber-500/20">
                <div className="flex h-full flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex min-w-0 items-start gap-2">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 dark:text-zinc-50">{item.title}</p>
                      <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-zinc-300">{item.explanation}</p>
                    </div>
                  </div>
                  <div className="shrink-0 text-left sm:text-right">
                    {item.actual_amount ? <p className="text-sm font-bold tabular-nums text-slate-900 dark:text-zinc-50">{formatINR(item.actual_amount)}</p> : null}
                    <p className="mt-0.5 text-[11px] font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-300">{item.severity}</p>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
        <section className="ft-card flex h-full flex-col p-5">
          <h2 className="font-bold">Context from the twin</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">Period totals that frame the flags above.</p>
          <dl className="mt-4 flex flex-1 flex-col gap-2 text-sm">
            <div className="flex items-center justify-between gap-3 rounded-2xl bg-violet-50 px-3 py-2.5 dark:bg-white/5">
              <dt className="text-slate-500 dark:text-zinc-400">Period expenses</dt>
              <dd className="font-bold tabular-nums text-slate-900 dark:text-zinc-50">{formatINR(data.kpis.expenses)}</dd>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-2xl bg-violet-50 px-3 py-2.5 dark:bg-white/5">
              <dt className="text-slate-500 dark:text-zinc-400">Top category</dt>
              <dd className="truncate font-bold text-slate-900 dark:text-zinc-50">{topSpend ? topSpend.name : "—"}</dd>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-2xl bg-violet-50 px-3 py-2.5 dark:bg-white/5">
              <dt className="text-slate-500 dark:text-zinc-400">Recent rows</dt>
              <dd className="font-bold text-slate-900 dark:text-zinc-50">{data.recent_transactions.length}</dd>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-2xl bg-violet-50 px-3 py-2.5 dark:bg-white/5">
              <dt className="text-slate-500 dark:text-zinc-400">Net cash flow</dt>
              <dd className="font-bold tabular-nums text-slate-900 dark:text-zinc-50">{formatINR(data.kpis.net_cash_flow)}</dd>
            </div>
          </dl>
        </section>

        <section className="ft-card flex h-full flex-col p-5">
          <h2 className="font-bold">Related transactions</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">Recent twin rows for cross-checking merchants and categories.</p>
          <ul className="mt-4 flex flex-1 flex-col gap-2 text-sm">
            {data.recent_transactions.slice(0, 4).map((txn) => (
              <li key={txn.id} className="flex items-start justify-between gap-3 rounded-2xl bg-violet-50 px-3 py-2.5 dark:bg-white/5">
                <div className="min-w-0">
                  <p className="truncate font-semibold text-slate-900 dark:text-zinc-50">{txn.description}</p>
                  <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-zinc-400">
                    {txn.merchant ?? "—"} · {txn.category}
                  </p>
                </div>
                <span className={`shrink-0 text-sm font-bold tabular-nums ${Number(txn.amount) < 0 ? "text-rose-600" : "text-emerald-600"}`}>
                  {formatINR(txn.amount)}
                </span>
              </li>
            ))}
            {data.recent_transactions.length === 0 ? (
              <li className="rounded-2xl bg-violet-50 px-3 py-2.5 text-slate-500 dark:bg-white/5 dark:text-zinc-400">No recent transactions available.</li>
            ) : null}
          </ul>
        </section>

        <section className="ft-card flex h-full flex-col p-5 md:col-span-2 xl:col-span-1">
          <h2 className="font-bold">How to act</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">Next steps without inventing balances.</p>
          <ul className="mt-4 flex flex-1 flex-col gap-2 text-[12px] leading-snug text-slate-600 dark:text-zinc-300">
            <li className="rounded-2xl bg-violet-50 px-3 py-2.5 dark:bg-white/5">Confirm or dismiss after checking the merchant and category.</li>
            <li className="rounded-2xl bg-violet-50 px-3 py-2.5 dark:bg-white/5">Ask AI Assistant why a charge spiked versus the prior period.</li>
            <li className="rounded-2xl bg-violet-50 px-3 py-2.5 dark:bg-white/5">Generate an Anomaly Report for a shareable evidence pack.</li>
          </ul>
        </section>
      </div>

      <section className="ft-card p-5">
        <h2 className="font-bold">Spend backdrop</h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">Cash-flow bars help show whether flags sit inside a rising expense month.</p>
        <div className="mt-3">
          <CashflowBars data={data.cashflow_trend} />
        </div>
      </section>
    </div>
  );
}

function RecurringPanel({ data }: { data: OverviewResponse }) {
  const total = data.upcoming_bills.reduce((sum, bill) => sum + Number(bill.expected_amount || 0), 0);
  const ranked = [...data.upcoming_bills].sort((a, b) => Number(b.expected_amount) - Number(a.expected_amount));
  const largest = ranked[0];
  return (
    <div className="space-y-4">
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <Metric accent="violet" label="Upcoming bills" value={String(data.upcoming_bills.length)} />
        <Metric accent="rose" label="Expected outflow" value={formatINR(total)} />
        <Metric accent="amber" label="Largest bill" value={largest ? formatINR(largest.expected_amount) : "—"} hint={largest?.name} />
        <Metric accent="sky" label="Coverage" value={data.kpis.runway_months ? `${data.kpis.runway_months} mo runway` : "n/a"} hint={`Liquid ${formatINR(data.kpis.liquid_savings)}`} />
      </div>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.2fr)_0.9fr]">
        <section className="ft-card p-5">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="font-bold">BillGuard calendar</h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">Recurring obligations FinTwin can see. It does not pay or cancel subscriptions.</p>
            </div>
            <span className="rounded-full bg-violet-50 px-3 py-1 text-xs font-semibold text-violet-700 dark:bg-white/5 dark:text-violet-300">{data.period.label}</span>
          </div>
          {data.upcoming_bills.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500 dark:text-zinc-400">No recurring payments scheduled in this window.</p>
          ) : (
            <ul className="mt-4 divide-y divide-violet-50 dark:divide-white/5">
              {data.upcoming_bills.map((item) => (
                <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                  <div className="flex items-center gap-3">
                    <span className="grid h-9 w-9 place-items-center rounded-2xl bg-violet-50 text-violet-600 dark:bg-white/5 dark:text-violet-300">
                      <CalendarClock className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="font-semibold">{item.name}</p>
                      <p className="text-xs text-slate-500 dark:text-zinc-400">
                        {item.frequency}
                        {item.next_date ? ` · next ${item.next_date}` : ""}
                      </p>
                    </div>
                  </div>
                  <p className="font-bold">{formatINR(item.expected_amount)}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
        <aside className="space-y-4">
          <section className="ft-card p-5">
            <h2 className="font-bold">Outflow ranking</h2>
            <ul className="mt-3 space-y-2">
              {ranked.map((item, index) => (
                <li key={item.id} className="flex items-center justify-between gap-2 rounded-2xl bg-violet-50 px-3 py-2 text-sm dark:bg-white/5">
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="grid h-6 w-6 place-items-center rounded-full bg-violet-600 text-[10px] font-bold text-white">{index + 1}</span>
                    <span className="truncate font-semibold">{item.name}</span>
                  </span>
                  <span className="shrink-0 font-bold tabular-nums">{formatINR(item.expected_amount)}</span>
                </li>
              ))}
            </ul>
          </section>
          <section className="ft-card p-5">
            <h2 className="font-bold">Affordability check</h2>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
                <dt className="text-slate-500 dark:text-zinc-400">Expected bills</dt>
                <dd className="font-bold tabular-nums">{formatINR(total)}</dd>
              </div>
              <div className="flex justify-between rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
                <dt className="text-slate-500 dark:text-zinc-400">Period income</dt>
                <dd className="font-bold tabular-nums">{formatINR(data.kpis.income)}</dd>
              </div>
              <div className="flex justify-between rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
                <dt className="text-slate-500 dark:text-zinc-400">Period expenses</dt>
                <dd className="font-bold tabular-nums">{formatINR(data.kpis.expenses)}</dd>
              </div>
              <div className="flex justify-between rounded-2xl bg-sky-50 px-3 py-2 dark:bg-sky-500/10">
                <dt className="text-slate-500 dark:text-zinc-400">Liquid savings</dt>
                <dd className="font-bold tabular-nums text-sky-700 dark:text-sky-300">{formatINR(data.kpis.liquid_savings)}</dd>
              </div>
            </dl>
          </section>
        </aside>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="ft-card p-5">
          <h2 className="font-bold">Cash-flow backdrop</h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">Whether recurring drag sits inside a surplus or deficit month.</p>
          <div className="mt-3">
            <CashflowBars data={data.cashflow_trend} />
          </div>
        </section>
        <section className="ft-card p-5">
          <h2 className="font-bold">Twin notes</h2>
          <ul className="mt-3 space-y-2 text-sm text-slate-600 dark:text-zinc-300">
            {data.insights.slice(0, 3).map((insight) => (
              <li key={insight.title} className="rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
                <span className="font-semibold text-slate-800 dark:text-zinc-100">{insight.title}.</span> {insight.body}
              </li>
            ))}
            {data.anomalies.slice(0, 1).map((item) => (
              <li key={item.id} className="rounded-2xl bg-amber-50 px-3 py-2 dark:bg-amber-500/10">
                <span className="font-semibold">{item.title}.</span> {item.explanation}
              </li>
            ))}
            {!data.insights.length && !data.anomalies.length ? (
              <li className="rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">Ask AI Assistant which recurring payment to review first.</li>
            ) : null}
          </ul>
        </section>
      </div>
    </div>
  );
}

function ForecastPanel({ data }: { data: OverviewResponse }) {
  const forecast = useQuery({ queryKey: ["intelligence-forecast"], queryFn: () => api.forecasts() });
  const forecastData = forecast.data as ForecastResponse | undefined;
  const trend = data.cashflow_trend.map((point) => ({
    month: point.month,
    net: Number(point.income) - Number(point.expenses),
  }));
  const projection = (forecastData?.projection ?? []).map((point) => ({
    month: point.month,
    balance: Number(point.balance),
  }));
  const surplus = Number(data.kpis.net_cash_flow);

  return (
    <div className="space-y-4">
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <Metric accent="emerald" label="Liquid savings" value={formatINR(forecastData?.available_cash ?? data.kpis.liquid_savings)} />
        <Metric accent="sky" label="Runway" value={(forecastData?.runway_months ?? data.kpis.runway_months) ? `${forecastData?.runway_months ?? data.kpis.runway_months} months` : "n/a"} />
        <Metric accent="violet" label="Net cash flow" value={formatINR(data.kpis.net_cash_flow)} tone={surplus >= 0 ? "emerald" : "rose"} />
        <Metric accent="amber" label="Monthly burn" value={forecastData ? formatINR(forecastData.total_monthly) : formatINR(data.kpis.expenses)} hint={forecastData ? "forecast total" : data.period.label} />
      </div>
      <div className="grid gap-4 xl:grid-cols-[1.25fr_1fr_0.9fr]">
        <section className="ft-card p-5">
          <h2 className="font-bold">Cash-flow momentum</h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">Recent net flow used as the baseline for near-term outlook.</p>
          <div className="mt-2 h-52">
            <ResponsiveContainer>
              <AreaChart data={trend}>
                <defs>
                  <linearGradient id="forecast-net-fill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#34d399" stopOpacity={0.28} />
                    <stop offset="100%" stopColor="#34d399" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#94a3b8" }} />
                <YAxis hide />
                <Tooltip formatter={(value) => [formatINR(Number(value)), "Net"]} />
                <Area type="monotone" dataKey="net" stroke="#34d399" strokeWidth={2.5} fill="url(#forecast-net-fill)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>
        <section className="ft-card p-5">
          <h2 className="font-bold">Forward balances</h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">
            {forecast.isPending ? "Loading LiquidityOS projection…" : "Deterministic projection from forecasts API — labeled as simulation, not live balances."}
          </p>
          <div className="mt-2 h-52">
            {projection.length ? (
              <ResponsiveContainer>
                <AreaChart data={projection}>
                  <defs>
                    <linearGradient id="forecast-balance-fill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#7c3aed" stopOpacity={0.28} />
                      <stop offset="100%" stopColor="#7c3aed" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#94a3b8" }} />
                  <YAxis hide />
                  <Tooltip formatter={(value) => [formatINR(Number(value)), "Balance"]} />
                  <Area type="monotone" dataKey="balance" stroke="#7c3aed" strokeWidth={2.5} fill="url(#forecast-balance-fill)" />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <p className="grid h-full place-items-center text-sm text-slate-500 dark:text-zinc-400">Projection unavailable.</p>
            )}
          </div>
        </section>
        <section className="ft-card p-5">
          <h2 className="font-bold">Outlook notes</h2>
          <ul className="mt-3 space-y-3 text-sm">
            <li className="rounded-2xl bg-violet-50 p-3 dark:bg-[#0c0c0e] dark:ring-1 dark:ring-white/8">
              <p className="font-semibold">Runway buffer</p>
              <p className="mt-1 text-slate-600 dark:text-zinc-300">
                Liquid savings cover about {forecastData?.runway_months ?? data.kpis.runway_months ?? "n/a"} months of essential spend at the current burn.
              </p>
            </li>
            <li className="rounded-2xl bg-violet-50 p-3 dark:bg-[#0c0c0e] dark:ring-1 dark:ring-white/8">
              <p className="font-semibold">Period surplus</p>
              <p className="mt-1 text-slate-600 dark:text-zinc-300">
                This period closed {surplus >= 0 ? "with a surplus" : "in deficit"} of {formatINR(Math.abs(surplus))}.
              </p>
            </li>
            <li className="rounded-2xl bg-violet-50 p-3 dark:bg-[#0c0c0e] dark:ring-1 dark:ring-white/8">
              <p className="font-semibold">Stress tests</p>
              <p className="mt-1 text-slate-600 dark:text-zinc-300">Open Simulations → LiquidityOS for salary-delay and job-loss scenarios on this twin.</p>
            </li>
          </ul>
        </section>
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <section className="ft-card p-5">
          <h2 className="font-bold">Burn breakdown</h2>
          <dl className="mt-3 space-y-2 text-sm">
            <div className="flex justify-between rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
              <dt>Essential</dt>
              <dd className="font-bold tabular-nums">{forecastData ? formatINR(forecastData.essential_monthly) : "—"}</dd>
            </div>
            <div className="flex justify-between rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
              <dt>Discretionary</dt>
              <dd className="font-bold tabular-nums">{forecastData ? formatINR(forecastData.discretionary_monthly) : "—"}</dd>
            </div>
            <div className="flex justify-between rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
              <dt>Total monthly</dt>
              <dd className="font-bold tabular-nums">{forecastData ? formatINR(forecastData.total_monthly) : formatINR(data.kpis.expenses)}</dd>
            </div>
            <div className="flex justify-between rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
              <dt>Monthly inflow</dt>
              <dd className="font-bold tabular-nums">{forecastData ? formatINR(forecastData.monthly_inflow) : formatINR(data.kpis.income)}</dd>
            </div>
          </dl>
        </section>
        <section className="ft-card p-5">
          <h2 className="font-bold">Assumptions in force</h2>
          <ul className="mt-3 space-y-2 text-[12px] text-slate-600 dark:text-zinc-300">
            {(forecastData?.assumptions ?? ["Projection uses last complete month income and expenses as a repeating baseline."]).map((item) => (
              <li key={item} className="rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
                {item}
              </li>
            ))}
          </ul>
        </section>
        <section className="ft-card p-5">
          <h2 className="font-bold">Upcoming obligations</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {data.upcoming_bills.slice(0, 4).map((bill) => (
              <li key={bill.id} className="flex justify-between gap-2 rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
                <span className="truncate font-semibold">{bill.name}</span>
                <span className="shrink-0 font-bold tabular-nums">{formatINR(bill.expected_amount)}</span>
              </li>
            ))}
            {data.upcoming_bills.length === 0 ? <li className="text-slate-500 dark:text-zinc-400">No upcoming bills on the twin.</li> : null}
          </ul>
        </section>
      </div>
    </div>
  );
}

function ReportsPanel({ data }: { data: OverviewResponse }) {
  const [kind, setKind] = useState<"monthly" | "spending" | "anomaly" | "forecast">("monthly");
  const mutation = useMutation({ mutationFn: () => api.report(kind) });
  const reports = [
    { id: "monthly" as const, label: "Monthly Financial Report", body: "KPIs, cash flow, and health for the selected period.", icon: FileText },
    { id: "spending" as const, label: "Spending Analysis Report", body: "Category and merchant concentration with AI narrative.", icon: ShoppingBag },
    { id: "anomaly" as const, label: "Anomaly Report", body: `${data.anomalies.length} flagged item${data.anomalies.length === 1 ? "" : "s"} with explanations.`, icon: AlertTriangle },
    { id: "forecast" as const, label: "Forecast Report", body: "Runway, surplus, and near-term outlook notes.", icon: CalendarClock },
  ];

  return (
    <div className="space-y-4">
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <Metric accent="indigo" label="Period" value={data.period.label} />
        <Metric accent="rose" label="Expenses" value={formatINR(data.kpis.expenses)} />
        <Metric accent="amber" label="Anomalies" value={String(data.anomalies.length)} />
        <Metric accent="emerald" label="Health" value={`${data.health.score}`} hint={data.health.label} />
      </div>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.15fr)_0.95fr]">
        <section className="ft-card p-5">
          <div className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-violet-600 dark:text-violet-400" />
            <h2 className="font-bold">Report Studio</h2>
          </div>
          <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">
            Generate evidence-backed reports from the same Python totals the dashboard uses. AI writes narrative, not the numbers.
          </p>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {reports.map((item) => {
              const active = kind === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setKind(item.id)}
                  className={cn(
                    "rounded-2xl p-4 text-left ring-1 transition",
                    active
                      ? "bg-violet-600 text-white ring-violet-600"
                      : "bg-violet-50 ring-violet-100 dark:bg-[#0c0c0e] dark:ring-white/8",
                  )}
                >
                  <item.icon className={cn("h-4 w-4", active ? "text-white" : "text-violet-600 dark:text-violet-400")} />
                  <p className="mt-2 text-sm font-bold">{item.label}</p>
                  <p className={cn("mt-1 text-xs", active ? "text-violet-100" : "text-slate-500 dark:text-zinc-400")}>{item.body}</p>
                </button>
              );
            })}
          </div>
          <button
            type="button"
            className="mt-4 inline-flex items-center gap-2 rounded-full bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
            disabled={mutation.isPending}
            onClick={() => mutation.mutate()}
          >
            <Download className="h-4 w-4" />
            {mutation.isPending ? "Generating…" : `Generate ${reports.find((item) => item.id === kind)?.label}`}
          </button>
        </section>
        <section className="ft-card p-5">
          <h2 className="font-bold">Snapshot included in reports</h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">Live twin figures that ground every generated narrative.</p>
          <dl className="mt-3 space-y-2 text-sm">
            <div className="flex justify-between rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
              <dt className="text-slate-500 dark:text-zinc-400">Income</dt>
              <dd className="font-bold tabular-nums">{formatINR(data.kpis.income)}</dd>
            </div>
            <div className="flex justify-between rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
              <dt className="text-slate-500 dark:text-zinc-400">Expenses</dt>
              <dd className="font-bold tabular-nums">{formatINR(data.kpis.expenses)}</dd>
            </div>
            <div className="flex justify-between rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
              <dt className="text-slate-500 dark:text-zinc-400">Net cash flow</dt>
              <dd className="font-bold tabular-nums">{formatINR(data.kpis.net_cash_flow)}</dd>
            </div>
            <div className="flex justify-between rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
              <dt className="text-slate-500 dark:text-zinc-400">Liquid savings</dt>
              <dd className="font-bold tabular-nums">{formatINR(data.kpis.liquid_savings)}</dd>
            </div>
            <div className="flex justify-between rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
              <dt className="text-slate-500 dark:text-zinc-400">Runway</dt>
              <dd className="font-bold">{data.kpis.runway_months ? `${data.kpis.runway_months} mo` : "n/a"}</dd>
            </div>
          </dl>
          <ul className="mt-3 space-y-1 text-[11px] text-slate-500 dark:text-zinc-400">
            {data.data_limitations.slice(0, 2).map((item) => (
              <li key={item}>• {item}</li>
            ))}
          </ul>
        </section>
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <section className="ft-card p-5">
          <h2 className="font-bold">Category preview</h2>
          <div className="mt-3">
            <SpendDonut data={data.spending_by_category} total={data.kpis.expenses} />
          </div>
        </section>
        <section className="ft-card p-5">
          <h2 className="font-bold">Anomaly preview</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {data.anomalies.length === 0 ? (
              <li className="rounded-2xl bg-emerald-50 px-3 py-2 text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-200">No anomalies to pack into the report.</li>
            ) : (
              data.anomalies.slice(0, 3).map((item) => (
                <li key={item.id} className="rounded-2xl bg-amber-50 px-3 py-2 dark:bg-amber-500/10">
                  <p className="font-semibold">{item.title}</p>
                  <p className="mt-0.5 text-[11px] text-slate-600 dark:text-zinc-300">{item.severity}</p>
                </li>
              ))
            )}
          </ul>
        </section>
        <section className="ft-card p-5">
          <h2 className="font-bold">Insights preview</h2>
          <ul className="mt-3 space-y-2 text-[12px] text-slate-600 dark:text-zinc-300">
            {data.insights.slice(0, 3).map((insight) => (
              <li key={insight.title} className="rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
                <span className="font-semibold text-slate-800 dark:text-zinc-100">{insight.title}.</span> {insight.body}
              </li>
            ))}
          </ul>
        </section>
      </div>
      {mutation.data ? (
        <section className="ft-card overflow-hidden p-5">
          <h3 className="font-bold">Report payload</h3>
          <pre className="mt-3 max-h-96 overflow-auto rounded-2xl bg-slate-950 p-4 text-xs text-slate-100">{JSON.stringify(mutation.data, null, 2)}</pre>
        </section>
      ) : null}
    </div>
  );
}
