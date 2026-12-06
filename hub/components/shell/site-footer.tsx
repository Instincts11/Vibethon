import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Logo } from "@/components/brand/logo";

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
] as const;

const PRODUCT_LINKS = [
  ["Overview", "/dashboard"],
  ["Finances", "/dashboard/finances"],
  ["Intelligence", "/dashboard/intelligence"],
  ["Simulations", "/dashboard/simulations"],
  ["Household", "/dashboard/household"],
] as const;

const COMPANY_LINKS = [
  ["About", "/#features"],
  ["How it works", "/#how"],
  ["Use cases", "/#use-cases"],
  ["Contact", "/register"],
] as const;

export function SiteFooter() {
  return (
    <footer className="relative overflow-hidden border-t border-violet-100 bg-[var(--ft-card)] dark:border-white/10">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(900px_320px_at_12%_-10%,rgba(139,92,246,0.14),transparent_55%),radial-gradient(700px_280px_at_92%_110%,rgba(167,139,250,0.1),transparent_50%)] dark:bg-[radial-gradient(900px_320px_at_12%_-10%,rgba(139,92,246,0.12),transparent_55%),radial-gradient(700px_280px_at_92%_110%,rgba(124,58,237,0.08),transparent_50%)]"
      />

      <div className="relative mx-auto w-full max-w-screen-2xl px-6 py-12 lg:py-14">
        <div className="flex flex-col gap-10 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-md">
            <Logo />
            <p className="mt-4 text-sm leading-6 text-slate-500 dark:text-zinc-400">
              Your AI Financial Twin — understand spending, forecast cash flow, and plan with confidence.
            </p>
          </div>

          <div className="w-full max-w-md rounded-[28px] bg-violet-50/80 p-5 ring-1 ring-violet-100 dark:bg-white/5 dark:ring-white/10">
            <p className="text-sm font-bold text-slate-900 dark:text-zinc-50">Stay in the loop</p>
            <p className="mt-1 text-xs leading-5 text-slate-500 dark:text-zinc-400">
              Product updates and money tips — no spam.
            </p>
            <form className="mt-4 flex gap-2" action="/register">
              <label className="sr-only" htmlFor="footer-email">
                Email
              </label>
              <input
                id="footer-email"
                type="email"
                name="email"
                required
                placeholder="Enter your email"
                className="min-w-0 flex-1 rounded-full bg-white px-4 py-2.5 text-sm outline-none ring-1 ring-violet-100 placeholder:text-slate-400 dark:bg-[#111113] dark:ring-white/10 dark:placeholder:text-zinc-500"
              />
              <button
                type="submit"
                className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-violet-600 text-white transition hover:bg-violet-500"
                aria-label="Subscribe"
              >
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>

        <div className="mt-10 space-y-4 border-y border-violet-100 py-8 dark:border-white/10">
          <nav className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
            <p className="w-24 shrink-0 text-[11px] font-bold uppercase tracking-[0.16em] text-violet-600 dark:text-violet-300">
              Product
            </p>
            <ul className="flex flex-wrap gap-x-1 gap-y-2 text-sm text-slate-600 dark:text-zinc-300">
              {PRODUCT_LINKS.map(([label, href], index) => (
                <li key={label} className="flex items-center">
                  {index > 0 ? <span className="mx-2 text-violet-200 dark:text-white/15" aria-hidden>·</span> : null}
                  <Link href={href} className="transition hover:text-violet-700 dark:hover:text-violet-300">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <nav className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
            <p className="w-24 shrink-0 text-[11px] font-bold uppercase tracking-[0.16em] text-violet-600 dark:text-violet-300">
              Company
            </p>
            <ul className="flex flex-wrap gap-x-1 gap-y-2 text-sm text-slate-600 dark:text-zinc-300">
              {COMPANY_LINKS.map(([label, href], index) => (
                <li key={label} className="flex items-center">
                  {index > 0 ? <span className="mx-2 text-violet-200 dark:text-white/15" aria-hidden>·</span> : null}
                  <Link href={href} className="transition hover:text-violet-700 dark:hover:text-violet-300">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex gap-2">
              {SOCIALS.map((item) => (
                <Link
                  key={item.label}
                  href={item.href}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={item.label}
                  className="grid h-9 w-9 place-items-center rounded-full bg-violet-50 text-violet-700 transition hover:bg-violet-100 dark:bg-white/5 dark:text-violet-300 dark:hover:bg-white/10"
                >
                  {item.icon}
                </Link>
              ))}
            </div>
            <p className="text-xs text-slate-400 dark:text-zinc-500">© 2026 FinTwin AI. All rights reserved.</p>
          </div>
          <p className="text-xs text-slate-400 dark:text-zinc-500">Made for India · INR · Bank-grade security</p>
        </div>
      </div>
    </footer>
  );
}
