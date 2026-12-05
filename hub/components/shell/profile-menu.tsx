"use client";

import Link from "next/link";
import { LogOut, Settings } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { initialsFrom, useAuth } from "@/lib/auth";

export function ProfileMenu() {
  const { user, status, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const signedIn = status === "authenticated" && user;
  const initials = signedIn ? initialsFrom(user.full_name) : "PS";

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!panelRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!signedIn) {
    return (
      <Link
        href="/login"
        className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-full bg-violet-600 text-xs font-bold text-white"
        aria-label="Sign in"
      >
        {initials}
      </Link>
    );
  }

  return (
    <div className="relative" ref={panelRef}>
      <button
        type="button"
        className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-full bg-violet-600 text-xs font-bold text-white"
        aria-label="Profile"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
      >
        {initials}
      </button>
      {open ? (
        <div
          role="dialog"
          aria-label="Account"
          className="absolute right-0 top-[calc(100%+10px)] z-50 w-[min(280px,calc(100vw-2rem))] rounded-2xl bg-white p-4 text-left shadow-[0_18px_50px_rgba(76,29,149,0.18)] ring-1 ring-violet-100 dark:bg-[#111113] dark:shadow-none dark:ring-white/10"
        >
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-full bg-violet-600 text-sm font-bold text-white">{initials}</span>
            <div className="min-w-0">
              <p className="truncate font-bold dark:text-zinc-50">{user.full_name}</p>
              <p className="truncate text-xs text-slate-500 dark:text-zinc-400">{user.email}</p>
            </div>
          </div>
          <div className="mt-4 grid gap-1">
            <Link
              href="/dashboard/settings"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-violet-50 dark:text-zinc-200 dark:hover:bg-white/5"
            >
              <Settings className="h-4 w-4 text-violet-600 dark:text-violet-400" />
              Settings
            </Link>
            <button
              type="button"
              onClick={() => {
                signOut();
                setOpen(false);
              }}
              className="flex items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-semibold text-slate-700 hover:bg-violet-50 dark:text-zinc-200 dark:hover:bg-white/5"
            >
              <LogOut className="h-4 w-4 text-violet-600 dark:text-violet-400" />
              Sign out
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
