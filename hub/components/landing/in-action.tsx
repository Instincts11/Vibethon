"use client";

import {
  BarChart3,
  ClipboardList,
  FileText,
  FlaskConical,
  Home,
  MessageCircle,
  Sparkles,
  Target,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Area, AreaChart, Cell, Pie, PieChart, ResponsiveContainer, XAxis } from "recharts";
import { cn } from "@/lib/cn";

const TABS = [
  {
    id: "understand",
    label: "Understand & Analyze",
    icon: ClipboardList,
    title: "Turn Your Financial Data into Real Insights",
    body: "Get a clear view of your income, expenses, spending patterns, and financial health — all in one place.",
    points: [
      "Real-time financial overview",
      "Spending by category and merchant",
      "Anomaly and unusual activity detection",
      "Personalized AI insights",
    ],
  },
  {
    id: "predict",
    label: "Predict & Forecast",
    icon: BarChart3,
    title: "See Cash Flow Before It Happens",
    body: "Project balances, runway, and low-cash dates from your actual income and obligations.",
    points: [
      "30 / 60 / 90 day projections",
      "Financial runway and emergency coverage",
      "Shortage dates called out early",
      "Assumptions shown, never hidden",
    ],
  },
  {
    id: "simulate",
    label: "Simulate Scenarios",
    icon: FlaskConical,
    title: "Test Life Changes in a What-If Lab",
    body: "Model salary delays, job loss, rent increases, or a major purchase against your current twin.",
    points: [
      "Deterministic scenario math",
      "Compare against your current plan",
      "Risk and runway after the change",
      "Results labeled as simulations",
    ],
  },
  {
    id: "household",
    label: "Household Finances",
    icon: Home,
    title: "Plan Together Without Mixing Private Ledgers",
    body: "Share only what a member authorizes. Combined goals and bills stay visible; private accounts stay private.",
    points: [
      "Household members and roles",
      "Shared goals and upcoming bills",
      "Combined cash-flow view",
      "Authorization boundaries enforced",
    ],
  },
  {
    id: "reports",
    label: "Generate Reports",
    icon: FileText,
    title: "Export Evidence-Backed Financial Reports",
    body: "Monthly, spending, anomaly, and forecast reports use the same Python totals the dashboard shows.",
    points: [
      "KPIs, charts, and findings",
      "Methodology and limitations",
      "CSV export in this slice",
      "AI writes narrative, not the numbers",
    ],
  },
] as const;

const SPEND = [
  { name: "Food & Dining", share: 32, color: "#7c3aed", value: 42240 },
  { name: "Shopping", share: 28, color: "#34d399", value: 36960 },
  { name: "Transport", share: 18, color: "#fb923c", value: 23760 },
  { name: "Utilities", share: 12, color: "#f472b6", value: 15840 },
  { name: "Others", share: 10, color: "#94a3b8", value: 13200 },
];

const TREND = [
  { month: "Jul", spend: 102000 },
  { month: "Aug", spend: 108000 },
  { month: "Sep", spend: 112000 },
  { month: "Oct", spend: 118000 },
  { month: "Nov", spend: 132000 },
];

const QUESTIONS = [
  { icon: MessageCircle, text: "How much did I spend on food this month?", short: "Food spend this month?", href: "/dashboard/finances" },
  { icon: BarChart3, text: "Will I have enough savings in 3 months?", short: "Savings in 3 months?", href: "/dashboard/finances" },
  { icon: FlaskConical, text: "What if my salary is delayed by 30 days?", short: "Salary delayed 30 days?", href: "/dashboard/intelligence" },
  { icon: Target, text: "How can I reach my ₹5 lakh goal in 1 year?", short: "₹5L goal in 1 year?", href: "/dashboard/simulations" },
];

export function InActionSection() {
  const [tabId, setTabId] = useState<(typeof TABS)[number]["id"]>("understand");
  const tab = TABS.find((item) => item.id === tabId) ?? TABS[0];

  return (
    <>
      <section id="how" className="ft-section-soft py-4 pb-16">
        <div className="mx-auto w-full max-w-screen-2xl px-6">
        <h2 className="text-center text-4xl font-extrabold text-slate-900 dark:text-zinc-50">See FinTwin AI in Action</h2>
        <div className="ft-in-action-grid mt-10 grid items-stretch gap-5 lg:grid-cols-[200px_minmax(0,1fr)]">
          <div className="ft-in-action-tabs space-y-2">
            {TABS.map((item) => {
              const Icon = item.icon;
              const active = item.id === tabId;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTabId(item.id)}
                  className={cn(
                    "ft-in-action-tab flex w-full items-center gap-2 rounded-full px-3.5 py-2 text-left text-[13px] font-semibold transition",
                    active
                      ? "bg-violet-100 text-violet-700 shadow-sm ring-1 ring-violet-200 dark:bg-violet-500/15 dark:text-violet-300 dark:ring-violet-500/30"
                      : "bg-white text-slate-500 ring-1 ring-violet-100 hover:bg-violet-50 dark:bg-[#111113] dark:text-zinc-400 dark:ring-white/10 dark:hover:bg-white/10",
                  )}
                >
                  <span className="ft-tab-icon grid h-7 w-7 shrink-0 place-items-center rounded-full bg-violet-100 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300">
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>

          <div className="ft-in-action-panel ft-card overflow-hidden p-5 md:px-7 md:py-5">
            {tab.id === "understand" || tab.id === "predict" ? (
              <div className="ft-in-action-body grid items-center gap-6 md:grid-cols-2 md:max-xl:gap-x-8 md:max-xl:gap-y-4 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)_minmax(0,1fr)]">
                {/* 768–1279px: 2 columns × 3 rows — copy over insight on the left,
                    donut over trend chart on the right — to keep the card short. */}
                <CopyBlock tab={tab} className="md:max-xl:col-start-1 md:max-xl:row-span-2 md:max-xl:row-start-1 md:max-xl:self-start" />
                <DonutLegend className="md:max-xl:col-start-2 md:max-xl:row-start-1" />
                <TrendInsight />
              </div>
            ) : (
              <div className="ft-in-action-body grid items-center gap-6 md:grid-cols-2">
                <CopyBlock tab={tab} />
                <PreviewPane tabId={tab.id} />
              </div>
            )}
          </div>
        </div>
        </div>
      </section>

      <section className="ft-partner-section ft-section-soft pb-20">
        <div className="mx-auto w-full max-w-screen-2xl px-6">
        <div className="ft-partner-card relative isolate overflow-hidden rounded-[32px] text-white shadow-[0_24px_60px_rgba(76,29,149,0.28)] dark:shadow-[0_24px_60px_rgba(0,0,0,0.45)]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/partner-banner.webp"
            alt=""
            className="absolute inset-0 h-full w-full object-cover object-[12%_center] dark:brightness-90 dark:contrast-110"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-violet-950/20 via-violet-900/35 to-violet-950/70 dark:from-[#08090a]/40 dark:via-violet-950/45 dark:to-[#08090a]/75" />
          <div className="ft-partner-grid relative grid min-h-[280px] items-center gap-8 px-7 py-10 md:px-10 lg:grid-cols-[minmax(0,1.15fr)_minmax(280px,0.9fr)] lg:py-11 lg:pl-[26%] lg:pr-10">
            <div className="ft-partner-copy max-w-xl">
              <h2 className="ft-partner-title text-[1.85rem] font-extrabold leading-[1.15] tracking-tight drop-shadow-sm md:text-[2.03rem]">
                Ask, Plan, Simulate, and Grow with Your AI Financial Partner
              </h2>
              <p className="ft-partner-sub mt-3 max-w-md text-sm leading-6 text-violet-100">
                From everyday spending questions to long-term financial goals, FinTwin AI helps you make confident, data-backed decisions.
              </p>
              <Link href="/register" className="ft-btn ft-btn-primary mt-6 inline-flex !bg-violet-500 shadow-lg shadow-violet-950/40 hover:!bg-violet-400">
                Get Started Free →
              </Link>
            </div>
            <div className="ft-partner-questions space-y-2.5">
              {QUESTIONS.map((item, index) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.text}
                    href={item.href}
                    className={cn(
                      "ft-partner-q flex items-center gap-3 rounded-2xl bg-white/12 px-4 py-3 text-sm font-medium ring-1 ring-white/18 backdrop-blur-md hover:bg-white/18",
                      index > 1 && "ft-partner-q-extra",
                    )}
                  >
                    <span className="ft-partner-q-icon grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-violet-500/90 text-white">
                      <Icon className="h-4 w-4" strokeWidth={2} />
                    </span>
                    <span className="ft-partner-q-text min-w-0">
                      <span className="ft-partner-q-full leading-snug">{item.text}</span>
                      <span className="ft-partner-q-short hidden truncate leading-none">{item.short}</span>
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
        </div>
      </section>
    </>
  );
}

function CopyBlock({ tab, className = "" }: { tab: (typeof TABS)[number]; className?: string }) {
  return (
    <div className={`ft-in-action-copy min-w-0 ${className}`}>
      <h3 className="text-[1.35rem] font-extrabold leading-tight text-slate-900 dark:text-zinc-50 md:text-[1.45rem]">{tab.title}</h3>
      <p className="ft-in-action-body-text mt-2 text-sm leading-6 text-slate-500 dark:text-zinc-400">{tab.body}</p>
      <ul className="ft-in-action-points mt-4 space-y-2 text-sm font-medium text-slate-600 dark:text-zinc-300">
        {tab.points.map((point, index) => (
          <li key={point} className={cn("flex gap-2", index > 1 && "ft-in-action-point-extra")}>
            <span className="font-bold text-violet-600 dark:text-violet-400">✓</span>
            {point}
          </li>
        ))}
      </ul>
    </div>
  );
}

function DonutLegend({ className = "" }: { className?: string }) {
  return (
    <div className={`ft-donut-legend flex min-w-0 items-center gap-3 ${className}`}>
      <div className="ft-donut-total ft-donut-total-mobile hidden text-center">
        <p className="text-lg font-extrabold leading-none text-slate-900 dark:text-zinc-50">₹1,32,000</p>
        <p className="mt-1 text-xs font-medium text-slate-500 dark:text-zinc-400">Total Expenses</p>
      </div>
      <div className="ft-donut-chart relative h-[128px] w-[128px] shrink-0">
        <ResponsiveContainer>
          <PieChart>
            <Pie data={SPEND} dataKey="value" innerRadius={46} outerRadius={60} paddingAngle={2} stroke="none">
              {SPEND.map((entry) => (
                <Cell key={entry.name} fill={entry.color} />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="ft-donut-center pointer-events-none absolute inset-0 grid place-items-center">
          <div className="max-w-[4.5rem] text-center px-0.5">
            <p className="text-[12px] font-extrabold leading-tight text-slate-900 dark:text-zinc-50">₹1,32,000</p>
            <p className="mt-0.5 text-[8px] font-semibold leading-tight text-slate-500 dark:text-zinc-400">Total Expenses</p>
          </div>
        </div>
      </div>
      <ul className="ft-donut-legend-list min-w-0 flex-1 space-y-1.5 text-[12px]">
        {SPEND.map((item) => (
          <li key={item.name} className="flex items-center justify-between gap-3 whitespace-nowrap text-slate-600 dark:text-zinc-300">
            <span className="flex min-w-0 items-center gap-2">
              <i className="h-2 w-2 shrink-0 rounded-full" style={{ background: item.color }} />
              <span className="truncate">{item.name}</span>
            </span>
            <span className="shrink-0 font-semibold text-slate-700 dark:text-zinc-200">{item.share}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function TrendInsight() {
  return (
    // 768–1279px: `contents` lets the chart and insight join the parent grid as separate cells.
    <div className="ft-in-action-trend min-w-0 md:max-xl:contents">
      <div className="min-w-0 md:max-xl:col-start-2 md:max-xl:row-span-2 md:max-xl:row-start-2 md:max-xl:self-end">
        <p className="mb-1 text-sm font-bold text-slate-800 dark:text-zinc-100">Monthly Spending Trend</p>
        <div className="h-[108px] w-full">
          <ResponsiveContainer>
            <AreaChart data={TREND} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="ft-trend-fill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#7c3aed" stopOpacity={0.28} />
                  <stop offset="100%" stopColor="#7c3aed" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#94a3b8" }} />
              <Area type="monotone" dataKey="spend" stroke="#7c3aed" strokeWidth={3} fill="url(#ft-trend-fill)" dot={{ r: 3.5, fill: "#7c3aed", strokeWidth: 0 }} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
      <div className="mt-2 flex items-start gap-3 rounded-2xl bg-violet-50 dark:bg-white/5 px-4 py-3 md:max-xl:col-start-1 md:max-xl:row-start-3 md:max-xl:mt-0 md:max-xl:self-end">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-violet-600 text-white">
          <Sparkles className="h-4 w-4" />
        </span>
        <div>
          <p className="text-xs font-bold text-violet-700 dark:text-violet-300">Insight</p>
          <p className="text-sm leading-5 text-slate-600 dark:text-zinc-300">
            Food expenses are up by 18% compared to last month. Mostly from dining out.
          </p>
        </div>
      </div>
    </div>
  );
}

function PreviewPane({ tabId }: { tabId: (typeof TABS)[number]["id"] }) {
  if (tabId === "simulate") {
    return (
      <div className="grid gap-3">
        {["Salary delayed 30 days", "Job loss (3 months)", "Medical emergency ₹50,000"].map((item) => (
          <div key={item} className="rounded-2xl bg-violet-50 dark:bg-white/5 px-4 py-3 text-sm font-semibold text-violet-800 dark:text-violet-200">
            {item}
          </div>
        ))}
        <p className="text-xs text-slate-500 dark:text-zinc-400">Open Simulations to run these against your twin.</p>
      </div>
    );
  }
  if (tabId === "household") {
    return (
      <div className="grid gap-3">
        {["Bhanu Priya · Owner", "Amal V R · Member · private", "Arjun V R · Member · private"].map((item) => (
          <div key={item} className="rounded-2xl bg-violet-50 dark:bg-white/5 px-4 py-3 text-sm font-semibold text-slate-700 dark:text-zinc-200">
            {item}
          </div>
        ))}
      </div>
    );
  }
  return (
    <div className="grid gap-3">
      {["Monthly financial report", "Spending analysis", "Anomaly report", "Forecast report"].map((item) => (
        <div key={item} className="rounded-2xl bg-violet-50 dark:bg-white/5 px-4 py-3 text-sm font-semibold text-violet-800 dark:text-violet-200">
          {item}
        </div>
      ))}
    </div>
  );
}
