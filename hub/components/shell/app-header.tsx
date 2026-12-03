"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, Search, Sparkles, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Logo } from "@/components/brand/logo";
import { cn } from "@/lib/cn";
import { PRIMARY_NAV } from "@/lib/nav";
import { answerFor, type TwinAnswer } from "@/lib/twin-answers";

export function AppHeader() {
  const pathname = usePathname();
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

  return (
    <header className="sticky top-0 z-30 border-b border-violet-100 bg-white/90 backdrop-blur-xl">
      <div className="mx-auto flex max-w-screen-2xl items-center px-4 py-3 lg:grid lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:px-8">
        <Link href="/" className="shrink-0 justify-self-start">
          <Logo />
        </Link>
        <nav className="hidden items-center justify-center lg:flex">
          {PRIMARY_NAV.map((item) => {
            const active = item.href === "/dashboard" ? pathname === "/dashboard" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "px-3.5 py-2 text-center text-sm font-semibold",
                  active ? "text-violet-700 underline decoration-violet-600 decoration-2 underline-offset-[18px]" : "text-slate-500 hover:text-violet-700",
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="ml-auto hidden items-center gap-3 md:flex lg:ml-0 lg:justify-self-end">
          <form
            ref={searchRef}
            className="relative"
            onSubmit={(event) => {
              event.preventDefault();
              const question = query.trim();
              if (!question) return;
              setAnswer({ question, ...answerFor(question) });
            }}
          >
            <label className="flex items-center gap-2 rounded-full bg-violet-50/80 px-3 py-2 text-sm text-slate-400 ring-1 ring-violet-100">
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
                className="w-52 bg-transparent text-slate-800 outline-none placeholder:text-slate-400 xl:w-64"
                placeholder="Search anything..."
                aria-label="Ask a question"
              />
            </label>
            {answer ? (
              <div className="absolute right-0 top-[calc(100%+10px)] z-40 w-[340px] rounded-2xl bg-white p-4 text-left shadow-[0_18px_50px_rgba(76,29,149,0.18)] ring-1 ring-violet-100">
                <p className="flex items-center gap-2 text-xs font-bold text-violet-700">
                  <Sparkles className="h-3.5 w-3.5" />
                  {answer.title}
                </p>
                <p className="mt-2 text-xs text-slate-400">{answer.question}</p>
                <p className="mt-2 text-sm leading-6 text-slate-700">{answer.body}</p>
              </div>
            ) : null}
          </form>
          <Link
            href="/dashboard/settings"
            className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-full bg-violet-600 text-xs font-bold text-white"
            aria-label="Profile"
          >
            PS
          </Link>
        </div>
        <button type="button" className="ml-auto rounded-full p-2 lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu">
          <Menu className="h-5 w-5" />
        </button>
      </div>
      {open ? (
        <div className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden">
          <div className="absolute right-0 top-0 h-full w-72 bg-white p-5 shadow-xl">
            <div className="mb-6 flex items-center justify-between">
              <Logo />
              <button type="button" onClick={() => setOpen(false)} aria-label="Close menu">
                <X />
              </button>
            </div>
            <div className="grid gap-2">
              {PRIMARY_NAV.map((item) => (
                <Link key={item.href} href={item.href} onClick={() => setOpen(false)} className="rounded-xl px-3 py-2 font-semibold hover:bg-violet-50">
                  {item.label}
                </Link>
              ))}
              <Link href="/dashboard/settings" onClick={() => setOpen(false)} className="rounded-xl px-3 py-2 text-slate-500">
                Settings
              </Link>
            </div>
          </div>
        </div>
      ) : null}
    </header>
  );
}
