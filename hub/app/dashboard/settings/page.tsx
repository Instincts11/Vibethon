"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

export default function SettingsPage() {
  const me = useQuery({ queryKey: ["me"], queryFn: () => api.me() });
  const profile = me.data as { full_name?: string; email?: string; preferences?: { currency: string; timezone: string; financial_year_start_month: number } } | undefined;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-3xl font-extrabold">Settings</h1>
        <p className="text-slate-500">Utility preferences. This is not a primary navigation group.</p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <section className="ft-card p-6">
          <h2 className="font-bold">Profile</h2>
          <p className="mt-2 text-sm">{profile?.full_name}</p>
          <p className="text-sm text-slate-500">{profile?.email}</p>
        </section>
        <section className="ft-card p-6">
          <h2 className="font-bold">Currency & timezone</h2>
          <p className="mt-2 text-sm">{profile?.preferences?.currency ?? "INR"}</p>
          <p className="text-sm text-slate-500">{profile?.preferences?.timezone ?? "Asia/Kolkata"}</p>
        </section>
        <section className="ft-card p-6">
          <h2 className="font-bold">Financial year</h2>
          <p className="mt-2 text-sm">Starts in month {profile?.preferences?.financial_year_start_month ?? 4} (Indian FY default).</p>
        </section>
        <section className="ft-card p-6">
          <h2 className="font-bold">Security</h2>
          <p className="mt-2 text-sm text-slate-500">FinTwin never asks for bank passwords, UPI PINs, OTPs, or CVVs. Clerk will replace demo auth when keys are provided.</p>
        </section>
      </div>
    </div>
  );
}
