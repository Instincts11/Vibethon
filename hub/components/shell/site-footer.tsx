"use client";

import Link from "next/link";
import { ChevronUp } from "lucide-react";
import { Logo } from "@/components/brand/logo";

const iconClass = "h-4 w-4 fill-current";

const MAIN_NAV = [
  ["Overview", "/dashboard"],
  ["Finances", "/dashboard/finances"],
  ["Intelligence", "/dashboard/intelligence"],
  ["Simulations", "/dashboard/simulations"],
  ["Household", "/dashboard/household"],
] as const;

const INFO_FOR = [
  ["How it works", "/#how"],
  ["Use cases", "/#use-cases"],
  ["Features", "/#features"],
  ["Ask FinTwin", "/dashboard/intelligence"],
  ["Open dashboard", "/dashboard"],
] as const;

const QUICK_LINKS = [
  ["Get started", "/register"],
  ["Sign in", "/login"],
  ["Settings", "/dashboard/settings"],
  ["About", "/#features"],
] as const;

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
] as const;

function NavColumn({ title, links }: { title: string; links: readonly (readonly [string, string])[] }) {
  return (
    <div>
      <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-900 dark:text-white">{title}</p>
      <ul className="mt-5 space-y-2.5 text-sm text-slate-500 dark:text-zinc-400">
        {links.map(([label, href], index) => (
          <li key={label}>
            <Link
              href={href}
              className={`transition hover:text-violet-700 dark:hover:text-violet-300 ${
                index === 0 ? "text-violet-600 dark:text-violet-300" : ""
              }`}
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function SiteFooter() {
  return (
    <footer>
      <div className="border-t border-violet-100 bg-violet-50 text-slate-800 dark:border-white/10 dark:bg-[#111113] dark:text-white">
        <div className="mx-auto grid w-full max-w-screen-2xl gap-10 px-6 py-14 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
          <div>
            <Logo />
            <p className="mt-5 max-w-xs text-sm leading-6 text-slate-500 dark:text-zinc-400">
              Your AI Financial Twin — understand spending, forecast cash flow, and plan with confidence.
            </p>
            <p className="mt-4 text-sm text-slate-500 dark:text-zinc-400">Made for India · INR</p>
            <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">Bank-grade security</p>
          </div>

          <NavColumn title="Main navigation" links={MAIN_NAV} />
          <NavColumn title="Information for" links={INFO_FOR} />
          <NavColumn title="Quick links" links={QUICK_LINKS} />
        </div>

        <div className="flex justify-center gap-5 pb-10">
          {SOCIALS.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              target="_blank"
              rel="noreferrer"
              aria-label={item.label}
              className="grid h-10 w-10 place-items-center rounded-full text-slate-500 transition hover:bg-violet-100 hover:text-violet-700 dark:text-white/80 dark:hover:bg-white/10 dark:hover:text-violet-300"
            >
              {item.icon}
            </Link>
          ))}
        </div>
      </div>

      <div className="border-t border-violet-100 bg-white text-slate-500 dark:border-white/10 dark:bg-[#0c0c0e] dark:text-zinc-400">
        <div className="relative mx-auto flex w-full max-w-screen-2xl flex-col gap-3 px-6 py-4 pr-14 text-xs sm:flex-row sm:items-center sm:justify-between sm:pr-6">
          <p>Copyright © 2026 FinTwin AI. All rights reserved.</p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <Link href="/dashboard/settings" className="transition hover:text-violet-700 dark:hover:text-violet-300">
              Security
            </Link>
            <Link href="/dashboard/settings" className="transition hover:text-violet-700 dark:hover:text-violet-300">
              Terms &amp; Conditions
            </Link>
            <Link href="/dashboard/settings" className="transition hover:text-violet-700 dark:hover:text-violet-300">
              Privacy Policy
            </Link>
          </div>
          <button
            type="button"
            aria-label="Back to top"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            className="absolute right-4 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-md bg-violet-600 text-white transition hover:bg-violet-500 dark:bg-zinc-800 sm:static sm:translate-y-0"
          >
            <ChevronUp className="h-4 w-4" />
          </button>
        </div>
      </div>
    </footer>
  );
}
