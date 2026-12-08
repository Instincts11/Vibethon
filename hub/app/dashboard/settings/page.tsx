"use client";

import { useQuery } from "@tanstack/react-query";
import {
  Bell,
  Database,
  Globe2,
  Lock,
  Palette,
  Shield,
  UserRound,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { FeedbackCenter } from "@/components/settings/feedback-center";
import { PlatformHealthCard } from "@/components/settings/platform-health";
import { ThemeToggle } from "@/components/shell/theme-toggle";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useTheme } from "@/lib/theme";
import { cn } from "@/lib/cn";

export default function SettingsPage() {
  const router = useRouter();
  const { status, signOut } = useAuth();
  const { theme } = useTheme();
  const me = useQuery({ queryKey: ["me"], queryFn: () => api.me() });
  const profile = me.data as
    | { full_name?: string; email?: string; is_admin?: boolean; preferences?: { currency: string; timezone: string; financial_year_start_month: number } }
    | undefined;
  const [emailDigest, setEmailDigest] = useState(true);
  const [anomalyAlerts, setAnomalyAlerts] = useState(true);
  const [billReminders, setBillReminders] = useState(true);
  const [productTips, setProductTips] = useState(false);

  return (
    <div className="ft-settings space-y-5">
      <div>
        <h1 className="text-3xl font-extrabold">Settings</h1>
        <p className="text-slate-500 dark:text-zinc-400">
          Appearance, profile, notifications, privacy, and a direct line to the FinTwin team.
        </p>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.2fr_1fr]">
        <section className="ft-card p-6">
          <div className="flex items-center gap-2">
            <Palette className="h-4 w-4 text-violet-600 dark:text-violet-400" />
            <h2 className="font-bold">Appearance</h2>
          </div>
          <p className="mt-2 text-sm text-slate-500 dark:text-zinc-400">
            Switch between the light lavender UI and a Linear-style dark background. The choice applies across Overview, Finances, Intelligence, and Simulations.
          </p>
          <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl bg-violet-50 px-4 py-3 dark:bg-white/5">
            <div>
              <p className="text-sm font-semibold">{theme === "dark" ? "Dark" : "Light"} mode</p>
              <p className="text-xs text-slate-500 dark:text-zinc-400">Stored locally on this device</p>
            </div>
            <ThemeToggle />
          </div>
          <ul className="mt-4 space-y-2 text-sm text-slate-600 dark:text-zinc-300">
            <li className="rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">Charts, cards, and provenance banners follow the same theme tokens.</li>
            <li className="rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">Typography uses the TradingView-style system stack site-wide.</li>
          </ul>
        </section>

        <section className="ft-card p-6">
          <div className="flex items-center gap-2">
            <UserRound className="h-4 w-4 text-violet-600 dark:text-violet-400" />
            <h2 className="font-bold">Profile</h2>
          </div>
          <dl className="mt-4 space-y-3 text-sm">
            <div className="rounded-2xl bg-violet-50 px-4 py-3 dark:bg-white/5">
              <dt className="text-xs text-slate-500 dark:text-zinc-400">Full name</dt>
              <dd className="mt-1 font-semibold">{profile?.full_name || "—"}</dd>
            </div>
            <div className="rounded-2xl bg-violet-50 px-4 py-3 dark:bg-white/5">
              <dt className="text-xs text-slate-500 dark:text-zinc-400">Email</dt>
              <dd className="mt-1 font-semibold">{profile?.email || "—"}</dd>
            </div>
            <div className="rounded-2xl bg-violet-50 px-4 py-3 dark:bg-white/5">
              <dt className="text-xs text-slate-500 dark:text-zinc-400">Session</dt>
              <dd className="mt-1 font-semibold">{status === "authenticated" ? "Signed in" : "Demo twin (not signed in)"}</dd>
            </div>
          </dl>
        </section>
      </div>

      {status === "authenticated" ? <FeedbackCenter email={profile?.email} isAdmin={Boolean(profile?.is_admin)} /> : null}
      {status === "authenticated" && profile?.is_admin ? <PlatformHealthCard /> : null}

      <section className="ft-card p-6">
        <div className="flex items-center gap-2">
          <Bell className="h-4 w-4 text-violet-600 dark:text-violet-400" />
          <h2 className="font-bold">Notifications</h2>
        </div>
        <p className="mt-2 text-sm text-slate-500 dark:text-zinc-400">
          Preference toggles for this device. Delivery wiring expands later; FinTwin will never use these settings to request bank OTPs or UPI PINs.
        </p>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <ToggleRow label="Weekly email digest" hint="Period summary from your twin" on={emailDigest} onChange={setEmailDigest} />
          <ToggleRow label="Anomaly alerts" hint="Unusual charges and merchant spikes" on={anomalyAlerts} onChange={setAnomalyAlerts} />
          <ToggleRow label="Bill reminders" hint="Upcoming recurring payments" on={billReminders} onChange={setBillReminders} />
          <ToggleRow label="Product tips" hint="Optional product education" on={productTips} onChange={setProductTips} />
        </div>
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="ft-card p-6">
          <div className="flex items-center gap-2">
            <Globe2 className="h-4 w-4 text-violet-600 dark:text-violet-400" />
            <h2 className="font-bold">Currency & timezone</h2>
          </div>
          <p className="mt-2 text-sm text-slate-500 dark:text-zinc-400">Formatting for money and calendars across the hub.</p>
          <dl className="mt-4 space-y-3 text-sm">
            <div className="rounded-2xl bg-violet-50 px-4 py-3 dark:bg-white/5">
              <dt className="text-xs text-slate-500 dark:text-zinc-400">Currency</dt>
              <dd className="mt-1 font-semibold">{profile?.preferences?.currency ?? "INR"}</dd>
            </div>
            <div className="rounded-2xl bg-violet-50 px-4 py-3 dark:bg-white/5">
              <dt className="text-xs text-slate-500 dark:text-zinc-400">Timezone</dt>
              <dd className="mt-1 font-semibold">{profile?.preferences?.timezone ?? "Asia/Kolkata"}</dd>
            </div>
          </dl>
        </section>

        <section className="ft-card p-6">
          <h2 className="font-bold">Financial year</h2>
          <p className="mt-2 text-sm text-slate-500 dark:text-zinc-400">Used when period chips reference FY windows.</p>
          <div className="mt-4 rounded-2xl bg-violet-50 px-4 py-3 dark:bg-white/5">
            <p className="text-sm font-semibold">Starts in month {profile?.preferences?.financial_year_start_month ?? 4}</p>
            <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">Indian FY default (April) unless your preferences override it.</p>
          </div>
          <ul className="mt-4 space-y-2 text-sm text-slate-600 dark:text-zinc-300">
            <li className="rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">Overview and Finances date ranges remain explicit even when FY helpers exist.</li>
            <li className="rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">Reports inherit the same FY preference for labeling only.</li>
          </ul>
        </section>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="ft-card p-6">
          <div className="flex items-center gap-2">
            <Database className="h-4 w-4 text-violet-600 dark:text-violet-400" />
            <h2 className="font-bold">Data & privacy</h2>
          </div>
          <p className="mt-2 text-sm text-slate-500 dark:text-zinc-400">How FinTwin treats ledger data across the product.</p>
          <ul className="mt-4 space-y-2 text-sm text-slate-600 dark:text-zinc-300">
            <li className="rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">Balances and totals are computed in Python — AI never invents figures.</li>
            <li className="rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">Household views only include what a member authorizes.</li>
            <li className="rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">Imports stay in preview until you accept mapped rows.</li>
            <li className="rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">Provenance and limitations banners travel with every major surface.</li>
          </ul>
        </section>

        <section className="ft-card p-6">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-violet-600 dark:text-violet-400" />
            <h2 className="font-bold">Security</h2>
          </div>
          <p className="mt-2 text-sm text-slate-500 dark:text-zinc-400">
            Your FinTwin password only unlocks this account. Bank passwords, UPI PINs, OTPs, and CVVs are never collected.
            {status === "authenticated"
              ? " Signed-in requests are limited to your own books."
              : " You are viewing the shared demo twin until you sign in."}
          </p>
          <div className="mt-4 flex items-start gap-2 rounded-2xl bg-violet-50 px-4 py-3 text-sm dark:bg-white/5">
            <Shield className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <p>Simulations are labeled as projections. They never overwrite live ledger balances.</p>
          </div>
          {status === "authenticated" ? (
            <button
              type="button"
              className="mt-4 rounded-full bg-violet-600 px-4 py-2 text-sm font-semibold text-white"
              onClick={() => {
                signOut();
                router.push("/");
              }}
            >
              Sign out
            </button>
          ) : (
            <button type="button" className="mt-4 rounded-full bg-violet-600 px-4 py-2 text-sm font-semibold text-white" onClick={() => router.push("/login")}>
              Sign in
            </button>
          )}
        </section>
      </div>
    </div>
  );
}

function ToggleRow({
  label,
  hint,
  on,
  onChange,
}: {
  label: string;
  hint: string;
  on: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!on)}
      className="flex w-full items-center justify-between gap-3 rounded-2xl bg-violet-50 px-4 py-3 text-left dark:bg-white/5"
    >
      <span>
        <span className="block text-sm font-semibold">{label}</span>
        <span className="block text-xs text-slate-500 dark:text-zinc-400">{hint}</span>
      </span>
      <span className={cn("relative h-6 w-11 rounded-full transition", on ? "bg-violet-600" : "bg-slate-300 dark:bg-zinc-600")}>
        <span className={cn("absolute top-0.5 h-5 w-5 rounded-full bg-white transition", on ? "left-5" : "left-0.5")} />
      </span>
    </button>
  );
}
