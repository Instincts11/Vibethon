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
  RefreshCw,
  Share2,
  ShoppingBag,
  Sparkles,
  Target,
  TrendingUp,
  UserRound,
  Utensils,
  BarChart3,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { HealthRing } from "@/components/charts/health-ring";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import { ProvenanceBanner } from "@/components/ui/provenance-banner";
import { api, type ChatResponse, type OverviewResponse } from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatINR } from "@/lib/money";
import { INTELLIGENCE_TABS } from "@/lib/nav";
import { useOverview } from "@/hooks/use-overview";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const SUGGESTIONS = [
  { label: "Why did it increase?", question: "How much did I spend on food this month compared to last month?" },
  { label: "Show category breakup", question: "Which category increased the most?" },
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
  const merchants = useQuery({
    queryKey: ["food-merchants"],
    queryFn: () =>
      api.merchants("last_month", "Food") as Promise<{ items: { name: string; amount: string; share: number }[] }>,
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
    <div className="space-y-5">
      <div className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-x-8 -top-8 h-28 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(196,181,253,0.55),transparent_70%)]" />
        <div className="relative flex flex-wrap items-end justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-2xl bg-white text-violet-600 shadow-sm ring-1 ring-violet-100">
              <Sparkles className="h-5 w-5" />
            </span>
            <div>
              <h1 className="text-3xl font-extrabold tracking-tight">Intelligence</h1>
              <p className="text-sm text-slate-500">AI-powered financial analysis, insights, detections, forecasts, and reports.</p>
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

      <div className="flex gap-1 overflow-x-auto border-b border-violet-100">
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
                active ? "border-violet-600 text-violet-700" : "border-transparent text-slate-500 hover:text-violet-700",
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

      {tab === "Analytics" && data ? (
        <div className="ft-card p-6">
          <h2 className="font-bold">Category analytics</h2>
          <ul className="mt-4 space-y-2">
            {data.spending_by_category.map((item) => (
              <li key={item.name} className="flex justify-between text-sm">
                <span>{item.name}</span>
                <span>
                  {formatINR(item.amount)} · {item.share}%
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {tab === "Anomalies" && data ? (
        <div className="ft-card p-6">
          <h2 className="font-bold">Anomalies</h2>
          {data.anomalies.length === 0 ? <p className="mt-3 text-sm text-slate-500">No anomalies in this range.</p> : null}
          {data.anomalies.map((item) => (
            <div key={item.id} className="mt-4 rounded-2xl bg-amber-50 p-4">
              <p className="font-semibold">{item.title}</p>
              <p className="text-sm text-slate-600">{item.explanation}</p>
            </div>
          ))}
        </div>
      ) : null}
      {tab === "Recurring Payments" && data ? (
        <div className="ft-card p-6">
          <h2 className="font-bold">BillGuard</h2>
          <p className="text-sm text-slate-500">FinTwin does not pay or cancel subscriptions.</p>
          {data.upcoming_bills.map((item) => (
            <div key={item.id} className="mt-3 flex justify-between rounded-2xl bg-violet-50 p-3 text-sm">
              <span>{item.name}</span>
              <span>
                {formatINR(item.expected_amount)} · {item.next_date}
              </span>
            </div>
          ))}
        </div>
      ) : null}
      {tab === "Forecast" && data ? (
        <div className="ft-card p-6">
          <h2 className="font-bold">Forecast summary</h2>
          <p className="mt-2 text-sm text-slate-600">
            Runway {data.kpis.runway_months ?? "n/a"} months of essential expenses from liquid savings. Open Simulations for LiquidityOS.
          </p>
        </div>
      ) : null}
      {tab === "Reports" ? <ReportsPanel /> : null}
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
      <section className="ft-card flex h-[34rem] max-h-[34rem] min-h-0 flex-col overflow-hidden p-4">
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

        <div className="mt-3 flex min-h-0 flex-1 flex-col gap-3 overflow-hidden">
          <div ref={threadRef} className="max-h-40 shrink-0 space-y-3 overflow-y-auto pr-0.5">
            {messages.length === 0 ? (
              <AssistantBubble at="">
                Ask about food, savings, or a delayed salary. Answers come from your live twin, and balances are never invented.
              </AssistantBubble>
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
                      <ul className="mt-1 space-y-1 text-slate-600">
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
                <span className="inline-flex items-center gap-2 text-slate-500">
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
          <ChatBrief data={data} food={food} merchants={topMerchants} />
        </div>

        <div className="mt-3 flex shrink-0 flex-wrap gap-2">
          {SUGGESTIONS.map((item) => (
            <button
              key={item.label}
              type="button"
              className="rounded-full bg-violet-50 px-3 py-1.5 text-xs font-semibold text-violet-700 ring-1 ring-violet-100"
              onClick={() => onAsk(item.question)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <form
          className="mt-3 flex shrink-0 items-center gap-2 rounded-full bg-violet-50 p-1.5 ring-1 ring-violet-100"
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

      <section className="ft-card p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-2xl bg-violet-50 text-violet-600">
              <Utensils className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-bold">{latest?.visualization.title || "Food Spending Analysis"}</h2>
              <p className="text-xs text-slate-500">A detailed comparison and insights for your food and dining expenses.</p>
            </div>
          </div>
          <div className="flex gap-2">
            <button type="button" className="inline-flex items-center gap-1 rounded-full bg-violet-50 px-3 py-1.5 text-xs font-semibold text-violet-700" onClick={onReports}>
              <Download className="h-3.5 w-3.5" /> Export
            </button>
            <button
              type="button"
              aria-label="Copy insight"
              className="grid h-8 w-8 place-items-center rounded-full bg-violet-50 text-violet-700"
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
          <Metric label="This period" value={food ? formatINR(food.amount) : "—"} hint={food ? food.name : "Food"} />
          <Metric label="Total spend" value={data ? formatINR(data.kpis.expenses) : "—"} />
          <Metric
            label="vs previous period"
            value={change === null || change === undefined ? "—" : `${change > 0 ? "+" : ""}${change.toFixed(1)}%`}
            tone={change !== null && change !== undefined && change > 0 ? "rose" : "emerald"}
          />
          <Metric label="of total spend" value={food ? `${food.share}%` : "—"} />
        </div>

        <div className="mt-5 grid gap-4 lg:grid-cols-[1.4fr_0.9fr]">
          <div>
            <p className="text-sm font-semibold">Monthly Spending Trend</p>
            <div className="h-48">
              <ResponsiveContainer>
                <AreaChart data={trend}>
                  <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#94a3b8" }} />
                  <YAxis hide />
                  <Tooltip formatter={(value) => [formatINR(Number(value)), "Expenses"]} />
                  <Area type="monotone" dataKey="expenses" stroke="#7c3aed" strokeWidth={2.5} fill="#ddd6fe" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div>
            <p className="text-sm font-semibold">Top Food Merchants</p>
            <ul className="mt-3 space-y-2.5">
              {topMerchants.map((item, index) => (
                <li key={item.name}>
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 font-medium">
                      <span className="h-2 w-2 rounded-full" style={{ background: MERCHANT_COLORS[index % MERCHANT_COLORS.length] }} />
                      {item.name}
                    </span>
                    <span className="font-semibold">
                      {formatINR(item.amount)} <span className="font-medium text-slate-400">{Math.round(item.share)}%</span>
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-violet-50">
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
          <div className="mt-4 rounded-2xl bg-violet-50 p-4">
            <p className="flex items-center gap-2 text-sm font-bold text-violet-800">
              <Sparkles className="h-4 w-4" /> AI Insight
            </p>
            <p className="mt-1 text-sm text-slate-600">
              <span className="font-semibold text-slate-800">{insight.title}.</span> {insight.body}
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

      <div className="space-y-4">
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
          <h2 className="font-bold">Key Insights {data ? <span className="font-medium text-slate-400">({data.period.label})</span> : null}</h2>
          <ul className="mt-3 space-y-2">
            {(data?.insights ?? []).slice(0, 4).map((item) => (
              <li key={item.title} className="flex items-start justify-between gap-2 rounded-2xl bg-violet-50/70 px-3 py-2 text-sm">
                <span className="flex gap-2">
                  <InsightGlyph kind={item.kind} />
                  <span>
                    <span className="font-semibold">{item.title}.</span> {item.body}
                  </span>
                </span>
                <ArrowUpRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
              </li>
            ))}
          </ul>
        </section>

        <section className="ft-card p-5">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-violet-600" />
            <h2 className="font-bold">Generate a Report</h2>
          </div>
          <p className="mt-1 text-xs text-slate-500">Get a detailed financial report with AI insights.</p>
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
                className="flex items-center justify-between rounded-2xl bg-violet-50 px-3 py-2.5 text-left text-sm font-semibold text-slate-700"
                onClick={onReports}
              >
                <span className="inline-flex items-center gap-2">
                  <item.icon className="h-4 w-4 text-violet-600" />
                  {item.label}
                </span>
                <ArrowUpRight className="h-3.5 w-3.5 text-slate-400" />
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

function ChatBrief({
  data,
  food,
  merchants,
}: {
  data?: OverviewResponse;
  food?: OverviewResponse["spending_by_category"][number];
  merchants: { name: string; amount: string; share: number }[];
}) {
  const bills = data?.upcoming_bills.slice(0, 3) ?? [];
  const anomaly = data?.anomalies[0];
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto rounded-2xl bg-violet-50/70 p-3">
      <p className="text-xs font-bold uppercase tracking-wide text-violet-700">This period</p>
      <div className="grid grid-cols-2 gap-2">
        <BriefStat label={food?.name ?? "Food"} value={food ? formatINR(food.amount) : "—"} />
        <BriefStat label="Income" value={data ? formatINR(data.kpis.income) : "—"} />
        <BriefStat label="Cash left" value={data ? formatINR(data.kpis.net_cash_flow) : "—"} />
        <BriefStat label="Savings rate" value={data?.kpis.savings_rate ? `${Number(data.kpis.savings_rate).toFixed(1)}%` : "—"} />
      </div>
      <div>
        <p className="text-xs font-semibold text-slate-700">Top food merchants</p>
        <ul className="mt-1.5 space-y-1">
          {merchants.slice(0, 3).map((item) => (
            <li key={item.name} className="flex items-center justify-between text-xs text-slate-600">
              <span>{item.name}</span>
              <span className="font-semibold text-slate-800">
                {formatINR(item.amount)} · {Math.round(item.share)}%
              </span>
            </li>
          ))}
        </ul>
      </div>
      {anomaly ? (
        <p className="text-xs leading-snug text-slate-600">
          <span className="font-semibold text-amber-700">Needs a look.</span> {anomaly.title}. {anomaly.explanation}
        </p>
      ) : null}
      {bills.length ? (
        <div>
          <p className="text-xs font-semibold text-slate-700">Coming up</p>
          <ul className="mt-1.5 space-y-1">
            {bills.map((bill) => (
              <li key={bill.id} className="flex items-center justify-between text-xs text-slate-600">
                <span>{bill.name}</span>
                <span className="font-semibold text-slate-800">
                  {formatINR(bill.expected_amount)}
                  {bill.next_date ? ` · ${bill.next_date}` : ""}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

function BriefStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-white px-2.5 py-2 ring-1 ring-violet-100">
      <p className="text-sm font-extrabold tracking-tight">{value}</p>
      <p className="text-[11px] text-slate-500">{label}</p>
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
    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-orange-100 text-orange-700 ring-2 ring-white" aria-label="You">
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
      <div className="min-w-0 flex-1 rounded-2xl rounded-tl-md bg-white px-3 py-2 text-sm shadow-sm ring-1 ring-violet-100">
        {children}
        {at ? <p className="mt-1 text-right text-[10px] text-slate-400">{at}</p> : null}
      </div>
    </div>
  );
}

function UserBubble({ text, at }: { text: string; at: string }) {
  return (
    <div className="flex items-start gap-2">
      <div className="min-w-0 flex-1 rounded-2xl rounded-tr-md bg-violet-50 px-3 py-2 text-sm text-slate-800">
        {text}
        {at ? <p className="mt-1 text-right text-[10px] text-slate-400">{at}</p> : null}
      </div>
      <HumanIcon />
    </div>
  );
}

function Metric({ label, value, hint, tone }: { label: string; value: string; hint?: string; tone?: "rose" | "emerald" }) {
  return (
    <div className={cn("rounded-2xl p-3", tone === "rose" ? "bg-rose-50" : tone === "emerald" ? "bg-emerald-50" : "bg-violet-50")}>
      <p className="text-lg font-extrabold tracking-tight">{value}</p>
      <p className="text-[11px] text-slate-500">{hint || label}</p>
      {hint ? <p className="text-[11px] text-slate-400">{label}</p> : null}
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
    <button type="button" onClick={onClick} className="rounded-2xl bg-violet-50/80 p-3 text-left ring-1 ring-violet-100">
      <Icon className="h-4 w-4 text-violet-600" />
      <p className="mt-2 text-xs font-bold">{title}</p>
      <p className="mt-1 text-[11px] leading-snug text-slate-500">{body}</p>
    </button>
  );
}

function InsightGlyph({ kind }: { kind: string }) {
  if (/bill|recurring/i.test(kind)) return <RefreshCw className="mt-0.5 h-3.5 w-3.5 shrink-0 text-violet-600" />;
  if (/anomal/i.test(kind)) return <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />;
  if (/save|health/i.test(kind)) return <TrendingUp className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />;
  return <ShoppingBag className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />;
}

function ReportsPanel() {
  const mutation = useMutation({ mutationFn: () => api.report("monthly") });
  return (
    <div className="ft-card p-6">
      <h2 className="font-bold">Report Studio</h2>
      <button type="button" className="mt-4 rounded-full bg-violet-600 px-4 py-2 text-sm font-semibold text-white" onClick={() => mutation.mutate()}>
        Generate monthly report
      </button>
      {mutation.data ? (
        <pre className="mt-4 overflow-auto rounded-2xl bg-slate-950 p-4 text-xs text-slate-100">{JSON.stringify(mutation.data, null, 2)}</pre>
      ) : null}
    </div>
  );
}
