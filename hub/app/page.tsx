import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import {
  BarChart3,
  Building2,
  FlaskConical,
  Check,
  Gauge,
  Layers,
  ScanSearch,
  ShieldCheck,
  Sparkles,
  Sprout,
  Wallet,
} from "lucide-react";
import { DemoButton } from "@/components/landing/demo-button";
import { HeroWalkthrough } from "@/components/landing/hero-walkthrough";
import { InActionSection } from "@/components/landing/in-action";
import { ThreadBoard } from "@/components/landing/thread-board";
import { AppHeader } from "@/components/shell/app-header";
import { SiteFooter } from "@/components/shell/site-footer";

const features = [
  { icon: Wallet, title: "Financial Twin", body: "A digital twin of your financial life — income, expenses, assets, liabilities, and more." },
  { icon: Sparkles, title: "AI Intelligence", body: "Ask questions, get insights, and understand your finances in natural language." },
  { icon: BarChart3, title: "LiquidityOS", body: "Forecast cash flow, financial runway, and potential shortages before they happen." },
  { icon: FlaskConical, title: "What-If Lab", body: "Simulate life scenarios like salary delay, job loss, new EMI, or big purchases." },
  { icon: Building2, title: "HouseholdIQ", body: "Manage shared finances, budgets, goals, and cash flow with your household." },
  { icon: ShieldCheck, title: "Report Studio", body: "Generate detailed financial reports with insights, trends, and recommendations." },
];

export default function HomePage() {
  return (
    <div className="ft-app ft-page text-slate-800 dark:text-zinc-100">
      <AppHeader />
      {/* role="main" (not <main>): the dashboard's ".ft-app main" phone rules must not apply here. */}
      <div role="main" id="main-content">

      <section className="ft-hero flex flex-col justify-center lg:min-h-[calc(100svh/var(--ft-zoom,1)-61px)]">
        <div aria-hidden className="ft-hero-media">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/hero-mountains.webp" alt="" className="ft-hero-light" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/hero-dark-aurora.svg?v=5" alt="" className="ft-hero-dark" />
          <div className="ft-hero-scrim" />
        </div>
        <div className="ft-hero-layout relative z-10 mx-auto grid w-full max-w-screen-2xl items-start gap-6 overflow-x-clip px-6 pb-16 pt-2 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center lg:gap-12 lg:py-10 lg:pr-12 xl:pr-16">
        <div className="ft-hero-copy min-w-0 lg:pl-6 xl:pl-10">
          <span className="ft-chip inline-flex items-center gap-2">✦ AI-Powered Financial Intelligence</span>
          <h1 className="mt-5 max-w-3xl text-[2.63rem] font-extrabold leading-[1.05] tracking-tight text-slate-900 dark:text-zinc-50 sm:text-5xl xl:text-5xl">
            <span className="block sm:whitespace-nowrap">Your AI Financial Twin</span>
            <span className="block">for a Smarter</span>
            <span className="block text-violet-600 dark:text-violet-400">Financial Life</span>
          </h1>
          <p className="mt-5 max-w-xl text-lg text-slate-500 dark:text-zinc-400">
            Understand your money, analyze your spending, predict your future, and explore “what-if” scenarios — all in natural language with AI.
          </p>
          <ul className="ft-hero-points mt-6 space-y-2 text-sm font-medium text-slate-600 dark:text-zinc-300">
            {[
              "Track and analyze all your finances",
              "Get AI-powered insights and alerts",
              "Forecast cash flow and financial runway",
              "Simulate real-life financial scenarios",
              "Manage personal and household finances",
            ].map((point) => (
              <li key={point} className="flex items-center gap-2">
                <span className="font-bold text-violet-600 dark:text-violet-400">✓</span>
                {point}
              </li>
            ))}
          </ul>
          <div className="ft-hero-ctas mt-8 flex flex-wrap gap-3">
            <Link href="/register" className="ft-btn ft-btn-primary">
              Get Started Free →
            </Link>
            <DemoButton className="ft-btn ft-btn-secondary" />
          </div>
        </div>
        <div className="ft-hero-demo relative lg:-top-10">
          <HeroWalkthrough />
        </div>
        </div>
      </section>

      <section className="ft-proof border-y py-10" aria-labelledby="proof-heading">
        <div className="mx-auto w-full max-w-screen-2xl px-6">
          <p id="proof-heading" className="ft-proof-eyebrow text-center text-xs font-bold uppercase tracking-[0.18em] text-violet-600 dark:text-violet-300">
            Built to be trusted, not guessed
          </p>
          <ul className="ft-proof-grid mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {(
              [
                // Facts about the product, each backed by the code; no invented traction.
                [ShieldCheck, "0", "Invented numbers", "Every AI answer is checked against your ledger."],
                [ScanSearch, "4", "Anomaly detectors", "They vote together before anything is flagged."],
                [Gauge, "8", "Risk signals", "Each score shows exactly why it was raised."],
                [Layers, "4", "What-ifs at once", "Compare scenarios side by side on one chart."],
              ] as [LucideIcon, string, string, string][]
            ).map(([Icon, value, title, body]) => (
              <li key={title} className="ft-proof-card flex items-start gap-4 rounded-[22px] bg-white/80 p-5 ring-1 ring-violet-100 dark:bg-[#111113] dark:ring-white/10">
                <span className="ft-proof-icon grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-violet-500 to-violet-700 text-white shadow-[0_8px_20px_rgba(109,40,217,0.28)]">
                  <Icon className="h-5 w-5" strokeWidth={2.2} aria-hidden />
                </span>
                <div className="min-w-0">
                  <p className="flex items-baseline gap-2">
                    <span className="ft-proof-value bg-gradient-to-br from-violet-600 to-fuchsia-500 bg-clip-text text-4xl font-extrabold leading-none text-transparent dark:from-violet-300 dark:to-fuchsia-300">
                      {value}
                    </span>
                    <span className="ft-proof-title text-[15px] font-bold text-slate-900 dark:text-zinc-50">{title}</span>
                  </p>
                  <p className="ft-proof-body mt-2 text-sm leading-5 text-slate-500 dark:text-zinc-400">{body}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="features" className="ft-section-soft py-20">
        <div className="mx-auto w-full max-w-screen-2xl px-6 text-center">
        <h2 className="text-4xl font-extrabold text-slate-900 dark:text-zinc-50">
          A Complete <span className="text-violet-600 dark:text-violet-400">Financial Operating System</span>
        </h2>
        <p className="mx-auto mt-3 max-w-3xl text-slate-500 dark:text-zinc-400">
          More than a finance tracker. FinTwin AI brings together your financial data, intelligent analysis, predictive insights, and real-world simulations in one unified platform.
        </p>
        <div className="ft-features-row mt-12 grid w-full grid-cols-6 items-stretch gap-4 xl:grid-cols-6">
          {features.map((feature) => (
            <div key={feature.title} className="ft-card flex h-full min-w-0 flex-col overflow-hidden px-3.5 py-3.5 text-left">
              <feature.icon className="h-8 w-8 shrink-0 text-violet-600 dark:text-violet-400" />
              <div className="ft-feature-copy mt-3 min-w-0 flex-1">
                <h3 className="w-full text-lg font-bold leading-tight">{feature.title}</h3>
                <p className="mt-2 w-full text-sm leading-6 text-slate-500 dark:text-zinc-400">{feature.body}</p>
              </div>
            </div>
          ))}
        </div>
        </div>
      </section>

      <InActionSection />

      <section id="money-board-section" className="ft-section-muted pt-20">
        <div className="mx-auto w-full max-w-screen-2xl px-6">
          <ThreadBoard />
        </div>
      </section>

      <section id="use-cases" className="ft-section-muted py-20">
        <div className="mx-auto w-full max-w-screen-2xl px-6">
        <h2 className="text-center text-4xl font-extrabold text-slate-900 dark:text-zinc-50">
          Built for <span className="text-violet-600 dark:text-violet-400">Real People, Real Goals</span>
        </h2>
        <p className="mx-auto mt-3 max-w-2xl text-center text-slate-500 dark:text-zinc-400">
          Whether you&apos;re an individual, a family, or a young professional, FinTwin AI adapts to your financial life.
        </p>
        <div className="ft-audience-row mt-10 grid grid-cols-4 gap-5">
          {(
            [
              ["/audience/professional.webp", "Professionals", "Understand your spending, build savings, and plan bigger goals."],
              ["/audience/freelancer.webp", "Freelancers", "Track variable income, manage taxes, and stay financially stable."],
              ["/audience/family.webp", "Families", "Manage shared expenses, plan for big milestones, and build long-term security."],
              ["/audience/student.webp", "Students", "Build good money habits, track spending, and plan for your future."],
            ] as const
          ).map(([src, title, body]) => (
            <div key={title} className="ft-audience-card ft-card flex min-h-0 flex-row items-center gap-5 p-6 xl:max-2xl:gap-4 xl:max-2xl:p-5">
              <div className="ft-audience-avatar relative h-28 w-28 shrink-0 xl:h-24 xl:w-24 min-[1440px]:h-[6.5rem] min-[1440px]:w-[6.5rem] 2xl:h-28 2xl:w-28">
                <span
                  aria-hidden
                  className="pointer-events-none absolute left-1/2 top-1/2 h-[138%] w-[138%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(167,139,250,0.72)_0%,rgba(196,181,253,0.38)_42%,transparent_70%)]"
                />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt="" className="relative h-full w-full rounded-full object-cover object-[center_22%] ring-[3px] ring-white dark:ring-white/20" />
              </div>
              <div className="ft-audience-copy min-w-0 flex-1">
                <h3 className="text-lg font-bold text-violet-700 dark:text-violet-300">{title}</h3>
                <p className="mt-1.5 text-sm leading-6 text-slate-500 dark:text-zinc-400">{body}</p>
              </div>
            </div>
          ))}
        </div>
        </div>
      </section>

      <section id="get-started" className="ft-section-muted pb-16">
        <div className="mx-auto w-full max-w-screen-2xl px-6">
        <div className="ft-section-deep rounded-[28px] border border-violet-200/80 px-6 py-7 shadow-sm dark:border-white/10 md:px-10 lg:px-12 lg:py-9">
          <div className="ft-get-started-head flex flex-col items-start justify-between gap-4 md:flex-row md:items-center">
            <div className="ft-get-started-intro flex min-w-0 items-center gap-4">
              <span className="ft-get-started-icon grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white text-violet-600 shadow-sm dark:bg-[#111113] dark:text-violet-400">
                <Sprout className="h-6 w-6" aria-hidden />
              </span>
              <div className="min-w-0">
                <h2 className="ft-get-started-title text-3xl font-extrabold text-slate-900 dark:text-zinc-50">
                  Get started in <span className="text-violet-600 dark:text-violet-400">three steps</span>
                </h2>
                <p className="ft-get-started-sub mt-1 text-slate-500 dark:text-zinc-400">Connect your twin, ask real questions, and test decisions before you spend.</p>
              </div>
            </div>
            <Link href="/register" className="ft-btn ft-btn-primary ft-get-started-cta shrink-0">
              Create your twin →
            </Link>
          </div>

          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {(
              [
                [Wallet, "01", "Bring your money in", "Import statements or seed the demo twin. Totals stay labeled so nothing is invented."],
                [Sparkles, "02", "Ask in plain language", "Spend, savings, bills, and runway answers come from the same live figures on your dashboard."],
                [FlaskConical, "03", "Test a decision first", "Salary delay, a new EMI, or a big purchase — see runway impact before you commit."],
              ] as [LucideIcon, string, string, string][]
            ).map(([Icon, step, title, body]) => (
              <div key={step} className="ft-step-card rounded-[24px] bg-white dark:bg-[#111113] p-5">
                <div className="flex items-center justify-between">
                  <span className="ft-step-icon grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-violet-100 text-violet-600 dark:bg-violet-500/15 dark:text-violet-400">
                    <Icon className="h-5 w-5" strokeWidth={2} />
                  </span>
                  <span className="text-sm font-bold text-violet-700 dark:text-violet-400">{step}</span>
                </div>
                <h3 className="mt-4 font-bold text-slate-900 dark:text-zinc-50">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-zinc-400">{body}</p>
              </div>
            ))}
          </div>

          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {(
              [
                ["Do you store my bank password?", "No. FinTwin never asks for bank passwords, UPI PINs, OTPs, or CVVs."],
                ["Are the dashboard numbers live?", "Yes. Overview, finances, and simulations read from your twin. Demo data is labeled synthetic."],
                ["Can my family see my private accounts?", "Only if you share them. Household totals exclude private ledgers by default."],
                ["What if I just want to try it?", "Create a free twin, seed the demo, and ask the assistant. You can upgrade later."],
              ] as const
            ).map(([question, answer]) => (
              <div key={question} className="rounded-[20px] bg-white/80 dark:bg-white/5 px-5 py-4">
                <p className="flex items-start gap-2 text-sm font-semibold text-slate-800 dark:text-zinc-100">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-violet-600 dark:text-violet-400" strokeWidth={2.5} />
                  {question}
                </p>
                <p className="mt-1.5 pl-6 text-sm text-slate-500 dark:text-zinc-400">{answer}</p>
              </div>
            ))}
          </div>
        </div>
        </div>
      </section>

      </div>
      <SiteFooter />
    </div>
  );
}

