import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import {
  ArrowRight,
  BarChart3,
  Building2,
  FlaskConical,
  Check,
  ShieldCheck,
  Sparkles,
  Sprout,
  Wallet,
} from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { HeroWalkthrough } from "@/components/landing/hero-walkthrough";
import { InActionSection } from "@/components/landing/in-action";
import { ThreadBoard } from "@/components/landing/thread-board";
import { AppHeader } from "@/components/shell/app-header";

const features = [
  { icon: Wallet, title: "Financial Twin", body: "A digital twin of your financial life — income, expenses, assets, liabilities, and more." },
  { icon: Sparkles, title: "AI Intelligence", body: "Ask questions, get insights, and understand your finances in natural language." },
  { icon: BarChart3, title: "LiquidityOS", body: "Forecast cash flow, financial runway, and potential shortages before they happen." },
  { icon: FlaskConical, title: "What-If Lab", body: "Simulate life scenarios like salary delay, job loss, new EMI, or big purchases." },
  { icon: Building2, title: "HouseholdIQ", body: "Manage shared finances, budgets, goals, and cash flow with your household." },
  { icon: ShieldCheck, title: "Report Studio", body: "Generate detailed financial reports with insights, trends, and recommendations." },
];

const iconClass = "h-4 w-4 fill-current";
const SOCIALS = [
  {
    label: "LinkedIn",
    href: "https://www.linkedin.com",
    icon: (
      <svg viewBox="0 0 24 24" className={iconClass} aria-hidden>
        <path d="M4.98 3.5A2.5 2.5 0 1 1 5 8.5a2.5 2.5 0 0 1-.02-5M3 9h4v12H3zm7 0h3.8v1.7h.05c.53-1 1.82-2.05 3.75-2.05 4.01 0 4.75 2.64 4.75 6.07V21h-4v-5.4c0-1.29-.02-2.95-1.8-2.95-1.8 0-2.08 1.4-2.08 2.85V21h-4z" />
      </svg>
    ),
  },
  {
    label: "Instagram",
    href: "https://www.instagram.com",
    icon: (
      <svg viewBox="0 0 24 24" className={iconClass} aria-hidden>
        <path d="M7 3h10a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4m10 1.8H7A2.2 2.2 0 0 0 4.8 7v10A2.2 2.2 0 0 0 7 19.2h10A2.2 2.2 0 0 0 19.2 17V7A2.2 2.2 0 0 0 17 4.8M12 8.2A3.8 3.8 0 1 1 8.2 12 3.8 3.8 0 0 1 12 8.2m0 1.6A2.2 2.2 0 1 0 14.2 12 2.2 2.2 0 0 0 12 9.8M17.35 6.4a.95.95 0 1 1-.95.95.95.95 0 0 1 .95-.95" />
      </svg>
    ),
  },
  {
    label: "YouTube",
    href: "https://www.youtube.com",
    icon: (
      <svg viewBox="0 0 24 24" className={iconClass} aria-hidden>
        <path d="M23 12.2s0-3.2-.4-4.6c-.22-.82-.88-1.47-1.7-1.7C19.4 5.5 12 5.5 12 5.5s-7.4 0-8.9.4c-.82.23-1.48.88-1.7 1.7C1 9 1 12.2 1 12.2s0 3.2.4 4.6c.22.82.88 1.47 1.7 1.7 1.5.4 8.9.4 8.9.4s7.4 0 8.9-.4c.82-.23 1.48-.88 1.7-1.7.4-1.4.4-4.6.4-4.6M9.8 15.5v-6.6l6.2 3.3z" />
      </svg>
    ),
  },
];

export default function HomePage() {
  return (
    <div className="ft-page text-slate-800 dark:text-zinc-100">
      <AppHeader />

      <section className="ft-hero min-h-[min(92vh,980px)]">
        <div aria-hidden className="ft-hero-media">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/hero-mountains.jpg" alt="" className="ft-hero-light" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/hero-dark-aurora.svg?v=3" alt="" className="ft-hero-dark" />
          <div className="ft-hero-scrim" />
        </div>
        <div className="relative z-10 mx-auto grid w-full max-w-screen-2xl items-start gap-6 overflow-visible px-6 pb-16 pt-2 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:gap-2 lg:pt-3">
        <div className="min-w-0 lg:pl-6 xl:pl-10">
          <span className="ft-chip inline-flex items-center gap-2">✦ AI-Powered Financial Intelligence</span>
          <h1 className="mt-5 max-w-3xl text-[2.65rem] font-extrabold leading-[1.05] tracking-tight text-slate-900 dark:text-zinc-50 sm:text-5xl xl:text-6xl">
            <span className="block whitespace-nowrap">Your AI Financial Twin</span>
            <span className="block">for a Smarter</span>
            <span className="block text-violet-600 dark:text-violet-400">Financial Life</span>
          </h1>
          <p className="mt-5 max-w-xl text-lg text-slate-500 dark:text-zinc-400">
            Understand your money, analyze your spending, predict your future, and explore “what-if” scenarios — all in natural language with AI.
          </p>
          <ul className="mt-6 space-y-2 text-sm font-medium text-slate-600 dark:text-zinc-300">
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
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/register" className="rounded-full bg-violet-600 px-6 py-3 font-semibold !text-white dark:bg-white dark:!text-black dark:hover:bg-zinc-200">
              Get Started Free →
            </Link>
            <Link href="/dashboard" className="rounded-full bg-white dark:bg-[#111113] px-6 py-3 font-semibold text-violet-700 dark:text-violet-300 ring-1 ring-violet-200 dark:ring-white/10">
              Watch Demo
            </Link>
          </div>
        </div>
        <HeroWalkthrough />
        </div>
      </section>

      <section className="ft-band border-y py-8">
        <div className="mx-auto grid w-full max-w-screen-2xl grid-cols-2 gap-6 px-6 text-center md:grid-cols-4">
          {[
            ["10,000+", "Users"],
            ["₹500Cr+", "Finances Analyzed"],
            ["99.9%", "Data Security"],
            ["4.8/5", "User Rating"],
          ].map(([value, label]) => (
            <div key={label}>
              <p className="text-2xl font-extrabold text-violet-700 dark:text-violet-300">{value}</p>
              <p className="text-sm text-slate-500 dark:text-zinc-400">{label}</p>
            </div>
          ))}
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
        <div className="mt-12 grid w-full gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {features.map((feature) => (
            <div key={feature.title} className="ft-card h-full p-5 text-left">
              <feature.icon className="h-8 w-8 text-violet-600 dark:text-violet-400" />
              <h3 className="mt-4 text-lg font-bold">{feature.title}</h3>
              <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-zinc-400">{feature.body}</p>
            </div>
          ))}
        </div>
        </div>
      </section>

      <InActionSection />

      <section id="use-cases" className="ft-section-muted py-20">
        <div className="mx-auto w-full max-w-screen-2xl px-6">
        <h2 className="text-center text-4xl font-extrabold text-slate-900 dark:text-zinc-50">
          Built for <span className="text-violet-600 dark:text-violet-400">Real People, Real Goals</span>
        </h2>
        <p className="mx-auto mt-3 max-w-2xl text-center text-slate-500 dark:text-zinc-400">
          Whether you&apos;re an individual, a family, or a young professional, FinTwin AI adapts to your financial life.
        </p>
        <div className="mt-10 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
          {(
            [
              ["/audience/professional.jpg", "Professionals", "Understand your spending, build savings, and plan bigger goals."],
              ["/audience/freelancer.jpg", "Freelancers", "Track variable income, manage taxes, and stay financially stable."],
              ["/audience/family.jpg", "Families", "Manage shared expenses, plan for big milestones, and build long-term security."],
              ["/audience/student.jpg", "Students", "Build good money habits, track spending, and plan for your future."],
            ] as const
          ).map(([src, title, body]) => (
            <div key={title} className="ft-card flex min-h-[140px] items-center gap-5 p-6">
              <div className="relative h-[7.5rem] w-[7.5rem] shrink-0">
                <span
                  aria-hidden
                  className="pointer-events-none absolute left-1/2 top-1/2 h-[138%] w-[138%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(167,139,250,0.72)_0%,rgba(196,181,253,0.38)_42%,transparent_70%)]"
                />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt="" className="relative h-full w-full rounded-full object-cover object-[center_22%] ring-[3px] ring-white dark:ring-white/20" />
              </div>
              <div>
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
        <ThreadBoard />
        <div className="ft-section-deep rounded-[28px] border border-violet-200/80 px-6 py-7 shadow-sm dark:border-white/10 md:px-10 lg:px-12 lg:py-9">
          <div className="flex flex-col items-start justify-between gap-4 md:flex-row md:items-center">
            <div className="flex items-center gap-4">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white dark:bg-[#111113] text-violet-600 dark:text-violet-400 shadow-sm">
                <Sprout className="h-6 w-6" />
              </span>
              <div>
                <h2 className="text-3xl font-extrabold text-slate-900 dark:text-zinc-50">
                  Get started in <span className="text-violet-600 dark:text-violet-400">three steps</span>
                </h2>
                <p className="mt-1 text-slate-500 dark:text-zinc-400">Connect your twin, ask real questions, and test decisions before you spend.</p>
              </div>
            </div>
            <Link href="/register" className="rounded-full bg-violet-600 px-5 py-3 font-semibold !text-white">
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
              <div key={step} className="rounded-[24px] bg-white dark:bg-[#111113] p-5">
                <div className="flex items-center justify-between">
                  <span className="grid h-11 w-11 place-items-center rounded-2xl bg-violet-100 dark:bg-violet-500/15 text-violet-600 dark:text-violet-400">
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="text-sm font-bold text-violet-300 dark:text-violet-400">{step}</span>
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

      <footer className="border-t border-violet-100 bg-[var(--ft-card)] dark:border-white/10">
        <div className="mx-auto grid w-full max-w-screen-2xl gap-10 px-6 py-14 lg:grid-cols-[1.2fr_2fr_1.1fr]">
          <div>
            <Logo />
            <p className="mt-3 max-w-xs text-sm leading-6 text-slate-500 dark:text-zinc-400">
              Your AI Financial Twin — understand spending, forecast cash flow, and plan with confidence.
            </p>
            <div className="mt-5 flex gap-2">
              {SOCIALS.map((item) => (
                <Link
                  key={item.label}
                  href={item.href}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={item.label}
                  className="grid h-9 w-9 place-items-center rounded-full bg-violet-50 dark:bg-white/5 text-violet-700 dark:text-violet-300 hover:bg-violet-100 dark:hover:bg-white/10"
                >
                  {item.icon}
                </Link>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-8 text-sm sm:grid-cols-4">
            {(
              [
                ["Product", [
                  ["Overview", "/dashboard"],
                  ["Finances", "/dashboard/finances"],
                  ["Intelligence", "/dashboard/intelligence"],
                  ["Simulations", "/dashboard/simulations"],
                  ["Household", "/dashboard/household"],
                ]],
                ["Company", [
                  ["About", "/#features"],
                  ["How it works", "/#how"],
                  ["Use cases", "/#use-cases"],
                  ["Contact", "/register"],
                ]],
                ["Resources", [
                  ["Help Center", "/dashboard/intelligence"],
                  ["Guides", "/#how"],
                  ["Security", "/dashboard/settings"],
                ]],
                ["Legal", [
                  ["Privacy Policy", "/dashboard/settings"],
                  ["Terms of use", "/dashboard/settings"],
                  ["Data security", "/dashboard/settings"],
                ]],
              ] as const
            ).map(([heading, links]) => (
              <div key={heading}>
                <p className="font-bold text-slate-900 dark:text-zinc-50">{heading}</p>
                <ul className="mt-3 space-y-2 text-slate-500 dark:text-zinc-400">
                  {links.map(([label, href]) => (
                    <li key={label}>
                      <Link href={href} className="hover:text-violet-700 dark:hover:text-violet-300">
                        {label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <div>
            <p className="font-bold text-slate-900 dark:text-zinc-50">Stay in the loop</p>
            <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-zinc-400">Product updates, money tips, and new FinTwin features — no spam.</p>
            <form className="mt-4 flex gap-2" action="/register">
              <label className="sr-only" htmlFor="footer-email">Email</label>
              <input
                id="footer-email"
                type="email"
                name="email"
                required
                placeholder="Enter your email"
                className="min-w-0 flex-1 rounded-full bg-violet-50 dark:bg-white/5 px-4 py-2.5 text-sm outline-none ring-1 ring-violet-100 dark:ring-white/10 placeholder:text-slate-400 dark:placeholder:text-zinc-500"
              />
              <button type="submit" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-violet-600 text-white" aria-label="Subscribe">
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>

        <div className="border-t border-violet-100 dark:border-white/10">
          <div className="mx-auto flex w-full max-w-screen-2xl flex-col gap-2 px-6 py-5 text-xs text-slate-400 dark:text-zinc-500 sm:flex-row sm:items-center sm:justify-between">
            <p>© 2026 FinTwin AI. All rights reserved.</p>
            <p>Made for India · INR · Bank-grade security</p>
          </div>
        </div>
      </footer>
    </div>
  );
}

