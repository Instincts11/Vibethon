"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { HealthRing } from "@/components/charts/health-ring";
import { ProvenanceBanner } from "@/components/ui/provenance-banner";
import { WorkspaceTabs } from "@/components/ui/workspace-tabs";
import { api, type ChatResponse } from "@/lib/api";
import { formatINR } from "@/lib/money";
import { INTELLIGENCE_TABS } from "@/lib/nav";
import { useOverview } from "@/hooks/use-overview";

const SUGGESTIONS = [
  "How much did I spend on food this month compared to last month?",
  "How much money was saved last month?",
  "Which category increased the most?",
  "What happens if my salary is delayed by 30 days?",
];

export default function IntelligencePage() {
  useQuery({ queryKey: ["seed"], queryFn: () => api.seed(), staleTime: Infinity });
  const [tab, setTab] = useState<(typeof INTELLIGENCE_TABS)[number]>("AI Assistant");
  const [question, setQuestion] = useState("");
  const [conversationId, setConversationId] = useState<string>();
  const [messages, setMessages] = useState<{ role: "user" | "assistant"; text: string; payload?: ChatResponse }[]>([]);
  const overview = useOverview("last_month");
  const chat = useMutation({
    mutationFn: (value: string) => api.chat(value, conversationId),
    onSuccess: (payload, sent) => {
      setConversationId(payload.conversation_id);
      setMessages((current) => [...current, { role: "user", text: sent }, { role: "assistant", text: payload.answer, payload }]);
    },
  });
  const data = overview.data;
  const latest = [...messages].reverse().find((item) => item.payload)?.payload;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-3xl font-extrabold">Intelligence</h1>
        <p className="text-slate-500">AI-powered financial analysis, insights, detections, forecasts, and reports.</p>
      </div>
      <WorkspaceTabs tabs={INTELLIGENCE_TABS} value={tab} onChange={(value) => setTab(value as (typeof INTELLIGENCE_TABS)[number])} />
      {data ? <ProvenanceBanner provenance={data.provenance} limitations={data.data_limitations} /> : null}

      {tab === "AI Assistant" ? (
        <div className="grid items-start gap-4 xl:grid-cols-[1fr_1.2fr_.8fr]">
          <div className="ft-card flex min-h-[380px] flex-col p-5">
            <h2 className="font-bold">Ask FinTwin AI</h2>
            <p className="text-xs text-emerald-600">Online · answers come from approved financial tools</p>
            <div className="mt-4 flex-1 space-y-3 overflow-y-auto">
              {messages.length === 0 ? <p className="text-sm text-slate-500">Ask a real question about your twin. The assistant cannot invent balances.</p> : null}
              {messages.map((message, index) => (
                <div key={`${message.role}-${index}`} className={`rounded-2xl p-3 text-sm ${message.role === "user" ? "ml-8 bg-violet-50" : "mr-8 bg-white ring-1 ring-violet-100"}`}>
                  {message.text}
                  {message.payload?.insights?.length ? (
                    <ul className="mt-2 list-disc pl-4 text-slate-500">
                      {message.payload.insights.map((insight) => (
                        <li key={insight}>{insight}</li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {SUGGESTIONS.map((item) => (
                <button key={item} type="button" className="rounded-full bg-violet-50 px-3 py-1 text-xs font-semibold text-violet-700" onClick={() => chat.mutate(item)}>
                  {item}
                </button>
              ))}
            </div>
            <form
              className="mt-3 flex gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                if (!question.trim()) return;
                chat.mutate(question.trim());
                setQuestion("");
              }}
            >
              <input
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                className="flex-1 rounded-full bg-violet-50 px-4 py-3 text-sm outline-none ring-1 ring-violet-100"
                placeholder="Ask anything about your finances..."
              />
              <button type="submit" className="rounded-full bg-violet-600 px-4 font-semibold text-white">
                Send
              </button>
            </form>
          </div>
          <div className="ft-card p-5">
            <h2 className="font-bold">{latest?.visualization.title || "Food Spending Analysis"}</h2>
            <p className="text-sm text-slate-500">Evidence-backed view from the last tool result.</p>
            <div className="mt-4 grid grid-cols-2 gap-3">
              {(latest?.metrics ?? []).map((metric) => (
                <div key={metric.label} className="rounded-2xl bg-violet-50 p-3">
                  <p className="text-xs text-slate-500">{metric.label}</p>
                  <p className="text-lg font-extrabold">
                    {Number.isFinite(Number(metric.value)) ? formatINR(metric.value) : metric.value}
                  </p>
                </div>
              ))}
            </div>
            <div className="mt-6 space-y-2">
              {(latest?.evidence ?? data?.spending_by_category ?? []).slice(0, 5).map((item) => {
                const name = "name" in item ? String(item.name) : item.label;
                const amount = "amount" in item ? String(item.amount) : item.value;
                return (
                  <div key={name} className="flex items-center justify-between text-sm">
                    <span>{name}</span>
                    <span className="font-semibold">{formatINR(amount)}</span>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="space-y-4">
            {data ? (
              <div className="ft-card p-5">
                <h2 className="font-bold">Financial Health</h2>
                <HealthRing score={data.health.score} label={data.health.label} />
              </div>
            ) : null}
            <div className="ft-card p-5">
              <h2 className="font-bold">Generate a Report</h2>
              <div className="mt-3 grid gap-2">
                {["Monthly Financial Report", "Spending Analysis Report", "Anomaly Report", "Forecast Report"].map((label) => (
                  <button key={label} type="button" className="rounded-2xl bg-violet-50 px-4 py-2 text-left text-sm font-semibold" onClick={() => setTab("Reports")}>
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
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
          <p className="mt-2 text-sm text-slate-600">Runway {data.kpis.runway_months ?? "n/a"} months of essential expenses from liquid savings. Open Simulations for LiquidityOS.</p>
        </div>
      ) : null}
      {tab === "Reports" ? <ReportsPanel /> : null}
    </div>
  );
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
