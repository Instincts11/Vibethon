"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, Search, Sparkles, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Logo } from "@/components/brand/logo";
import { ProfileMenu } from "@/components/shell/profile-menu";
import { ThemeToggle } from "@/components/shell/theme-toggle";
import { cn } from "@/lib/cn";
import { useAuth } from "@/lib/auth";
import { PRIMARY_NAV } from "@/lib/nav";
import { answerFor, type TwinAnswer } from "@/lib/twin-answers";

export function AppHeader() {
  const pathname = usePathname();
  const { status, user, signOut } = useAuth();
  const signedIn = status === "authenticated" && user;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [answer, setAnswer] = useState<(TwinAnswer & { question: string }) | null>(null);
  const searchRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!answer) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!searchRef.current?.contains(event.target as Node)) setAnswer(null);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setAnswer(null);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [answer]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <header className="ft-header sticky top-0 z-30 border-b backdrop-blur-xl">
      <div className="ft-header-bar mx-auto flex w-full max-w-screen-2xl items-center px-4 py-3 lg:grid lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:px-8">
        <Link href="/" className="shrink-0 justify-self-start">
          <Logo />
        </Link>
        <nav className="ft-desktop-nav hidden items-center justify-center lg:flex">
          {PRIMARY_NAV.map((item) => {
            const active = item.href === "/dashboard" ? pathname === "/dashboard" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "px-3.5 py-2 text-center text-sm font-semibold",
                  active
                    ? "text-violet-700 underline decoration-violet-600 decoration-2 underline-offset-[18px] dark:text-violet-300 dark:decoration-violet-400"
                    : "text-slate-500 hover:text-violet-700 dark:text-zinc-400 dark:hover:text-zinc-100",
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="ft-header-actions ml-auto flex items-center gap-2 lg:ml-0 lg:justify-self-end">
          <form
            ref={searchRef}
            className="ft-desktop-search relative hidden md:block"
            onSubmit={(event) => {
              event.preventDefault();
              const question = query.trim();
              if (!question) return;
              setAnswer({ question, ...answerFor(question) });
            }}
          >
            <label className="ft-input flex items-center gap-2 rounded-full px-3 py-2 text-sm text-slate-400 ring-1 ring-violet-100 dark:text-zinc-500 dark:ring-white/10">
              <Search className="h-4 w-4 shrink-0" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key !== "Enter") return;
                  event.preventDefault();
                  const question = query.trim();
                  if (!question) return;
                  setAnswer({ question, ...answerFor(question) });
                }}
                className="w-52 bg-transparent text-slate-800 outline-none placeholder:text-slate-400 dark:text-zinc-100 dark:placeholder:text-zinc-500 lg:w-28 xl:w-44 2xl:w-64"
                placeholder="Search anything..."
                aria-label="Ask a question"
              />
            </label>
            {answer ? (
              <div className="absolute right-0 top-[calc(100%+10px)] z-40 w-[340px] rounded-2xl bg-white p-4 text-left shadow-[0_18px_50px_rgba(76,29,149,0.18)] ring-1 ring-violet-100 dark:bg-[#111113] dark:shadow-none dark:ring-white/10">
                <p className="flex items-center gap-2 text-xs font-bold text-violet-700 dark:text-violet-300">
                  <Sparkles className="h-3.5 w-3.5" />
                  {answer.title}
                </p>
                <p className="mt-2 text-xs text-slate-400 dark:text-zinc-500">{answer.question}</p>
                <p className="mt-2 text-sm leading-6 text-slate-700 dark:text-zinc-300">{answer.body}</p>
              </div>
            ) : null}
          </form>
          <span className="ft-desktop-theme">
            <ThemeToggle />
          </span>
          <span className="ft-header-profile">
            <ProfileMenu />
          </span>
          <button
            type="button"
            className="ft-mobile-menu-trigger ml-auto hidden shrink-0 rounded-full p-2 text-slate-700 dark:text-zinc-200"
            onClick={() => setOpen(true)}
            aria-label="Open menu"
            aria-expanded={open}
          >
            <Menu className="h-6 w-6" />
          </button>
        </div>
      </div>
      {open ? (
        <div
          className="ft-mobile-drawer fixed inset-0 z-40"
          style={{ background: "var(--ft-overlay)" }}
          onClick={(event) => {
            if (event.target === event.currentTarget) setOpen(false);
          }}
        >
          <div className="absolute right-0 top-0 flex h-full w-[min(20rem,92vw)] flex-col bg-white p-5 shadow-xl dark:bg-[#111113] dark:shadow-none dark:ring-1 dark:ring-white/10">
            <div className="mb-5 flex items-center justify-between gap-3">
              <Logo />
              <button type="button" onClick={() => setOpen(false)} aria-label="Close menu" className="rounded-full p-2 text-slate-700 dark:text-zinc-200">
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="mb-2 px-1 text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400 dark:text-zinc-500">Pages</p>
            <nav className="grid gap-1">
              <Link
                href="/"
                onClick={() => setOpen(false)}
                className={cn(
                  "rounded-xl px-3 py-3 text-base font-semibold transition",
                  pathname === "/"
                    ? "bg-violet-600 text-white"
                    : "text-slate-700 hover:bg-violet-50 dark:text-zinc-200 dark:hover:bg-white/5",
                )}
              >
                Home
              </Link>
              {PRIMARY_NAV.map((item) => {
                const active = item.href === "/dashboard" ? pathname === "/dashboard" : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setOpen(false)}
                    className={cn(
                      "rounded-xl px-3 py-3 text-base font-semibold transition",
                      active
                        ? "bg-violet-600 text-white"
                        : "text-slate-700 hover:bg-violet-50 dark:text-zinc-200 dark:hover:bg-white/5",
                    )}
                  >
                    {item.label}
                  </Link>
                );
              })}
              <Link
                href="/dashboard/settings"
                onClick={() => setOpen(false)}
                className={cn(
                  "rounded-xl px-3 py-3 text-base font-semibold transition",
                  pathname.startsWith("/dashboard/settings")
                    ? "bg-violet-600 text-white"
                    : "text-slate-500 hover:bg-violet-50 dark:text-zinc-400 dark:hover:bg-white/5",
                )}
              >
                Settings
              </Link>
            </nav>

            <div className="mt-auto space-y-3 pt-6">
              <div className="flex items-center justify-between rounded-xl bg-violet-50/80 px-3 py-3 dark:bg-white/5">
                <span className="text-sm font-semibold text-slate-500 dark:text-zinc-400">Appearance</span>
                <ThemeToggle />
              </div>

              {signedIn ? (
                <div className="space-y-2 rounded-2xl bg-violet-50/70 p-3 dark:bg-white/5">
                  <p className="truncate text-sm font-bold text-slate-800 dark:text-zinc-100">{user.full_name}</p>
                  <p className="truncate text-xs text-slate-500 dark:text-zinc-400">{user.email}</p>
                  <button
                    type="button"
                    className="mt-1 w-full rounded-full bg-white py-2.5 text-sm font-semibold text-violet-700 ring-1 ring-violet-100 dark:bg-[#111113] dark:text-violet-300 dark:ring-white/10"
                    onClick={() => {
                      setOpen(false);
                      signOut();
                    }}
                  >
                    Sign out
                  </button>
                </div>
              ) : (
                <div className="grid gap-2">
                  <p className="px-1 text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400 dark:text-zinc-500">Account</p>
                  <Link
                    href="/login"
                    onClick={() => setOpen(false)}
                    className="inline-flex items-center justify-center rounded-full bg-white py-3 text-sm font-semibold text-violet-700 ring-1 ring-violet-200 dark:bg-[#111113] dark:text-violet-300 dark:ring-white/10"
                  >
                    Sign in
                  </Link>
                  <Link
                    href="/register"
                    onClick={() => setOpen(false)}
                    className="inline-flex items-center justify-center rounded-full bg-violet-600 py-3 text-sm font-semibold text-white shadow-sm"
                  >
                    Sign up
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </header>
  );
}
