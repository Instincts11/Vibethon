"use client";

import { useQuery } from "@tanstack/react-query";
import {
  CalendarClock,
  FileText,
  Home,
  Lock,
  PiggyBank,
  Shield,
  Sparkles,
  Target,
  Users,
  Wallet,
} from "lucide-react";
import { useState } from "react";
import { CashflowBars } from "@/components/charts/cashflow-bars";
import { SpendDonut } from "@/components/charts/spend-donut";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import { KpiCard } from "@/components/ui/kpi-card";
import { ProvenanceBanner } from "@/components/ui/provenance-banner";
import { WorkspaceTabs } from "@/components/ui/workspace-tabs";
import { api, type HouseholdResponse } from "@/lib/api";
import { formatINR, moneyToneClass } from "@/lib/money";
import { HOUSEHOLD_TABS } from "@/lib/nav";

export default function HouseholdPage() {
  useQuery({ queryKey: ["seed"], queryFn: () => api.seed(), staleTime: Infinity });
  const [tab, setTab] = useState<(typeof HOUSEHOLD_TABS)[number]>("Overview");
  const [range, setRange] = useState<{ start: string; end: string } | null>(null);
  const household = useQuery({
    queryKey: ["household", range?.start ?? null, range?.end ?? null],
    queryFn: () => api.household(range ?? undefined),
  });
  const data = household.data;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold">HouseholdIQ</h1>
          <p className="text-slate-500 dark:text-zinc-400">
            Plan together. Grow together. Build a financially secure future as a family — without mixing private ledgers.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {data?.personal ? (
            <DateRangePicker
              label={data.personal.period.label}
              applied={{ start: data.personal.period.start, end: data.personal.period.end }}
              busy={household.isFetching && Boolean(range)}
              chevron
              onSubmit={setRange}
            />
          ) : null}
          <button type="button" className="rounded-full bg-violet-600 px-4 py-2 text-sm font-semibold text-white">
            + Add Member
          </button>
        </div>
      </div>
      <WorkspaceTabs tabs={HOUSEHOLD_TABS} value={tab} onChange={(value) => setTab(value as (typeof HOUSEHOLD_TABS)[number])} />
      {data?.kpis ? (
        <>
          <ProvenanceBanner provenance={data.provenance} limitations={data.data_limitations} />
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <KpiCard label="Household Net Worth" value={data.kpis.net_worth} tone="violet" />
            <KpiCard label="Combined Income" value={data.kpis.combined_income} tone="green" />
            <KpiCard label="Total Expenses" value={data.kpis.total_expenses} tone="rose" />
            <KpiCard label="Household Savings Rate" value={`${data.kpis.savings_rate}%`} tone="sky" format="text" />
          </div>
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            Combined KPIs equal authorized twin figures only — withheld member ledgers are omitted, not estimated. See limitations above.
          </p>
        </>
      ) : (
        <p className="text-slate-500 dark:text-zinc-400">Loading household…</p>
      )}

      {tab === "Overview" && data ? <OverviewPanel data={data} /> : null}
      {tab === "Shared Accounts" && data ? <SharedAccountsPanel data={data} /> : null}
      {tab === "Expenses" && data ? <ExpensesPanel data={data} /> : null}
      {tab === "Budgets" && data ? <BudgetsPanel data={data} /> : null}
      {tab === "Goals" && data ? <GoalsPanel data={data} /> : null}
      {tab === "Household Reports" && data ? <ReportsPanel data={data} /> : null}
    </div>
  );
}

function OverviewPanel({ data }: { data: HouseholdResponse }) {
  const personal = data.personal;
  return (
    <div className="space-y-4">
      <div className="grid gap-4 xl:grid-cols-[.8fr_1.4fr_.8fr]">
        <section className="ft-card p-5">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-violet-600 dark:text-violet-400" />
            <h2 className="font-bold">Family members</h2>
          </div>
          <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">Roles and sharing boundaries for {data.household?.name ?? "this household"}.</p>
          <ul className="mt-4 space-y-3">
            {data.members.map((member) => (
              <li key={member.id} className="rounded-2xl bg-violet-50 p-3 dark:bg-white/5">
                <p className="font-semibold">{member.name}</p>
                <p className="text-xs text-slate-500 dark:text-zinc-400">
                  {member.relationship} · {member.role}
                  {member.share_private_data ? " · private ledger shared" : " · private ledger hidden"}
                </p>
              </li>
            ))}
          </ul>
        </section>
        <section className="ft-card p-5">
          <h2 className="font-bold">Your cash-flow trend</h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">
            From your linked personal twin for {personal?.period.label ?? "this window"} — not a combined household series.
          </p>
          {personal ? <CashflowBars data={personal.cashflow_trend} /> : <p className="mt-4 text-sm text-slate-500">No personal twin linked yet.</p>}
        </section>
        <section className="ft-card p-5">
          <div className="flex items-center gap-2">
            <Target className="h-4 w-4 text-violet-600 dark:text-violet-400" />
            <h2 className="font-bold">Shared goals</h2>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">Goals from the owner twin until dedicated household goals exist — progress is twin-authored, not AI-projected.</p>
          {(data.goals ?? []).map((goal) => (
            <div key={goal.name} className="mt-3">
              <div className="flex justify-between text-sm">
                <span>{goal.name}</span>
                <span>{goal.progress}%</span>
              </div>
              <div className="mt-1 h-2 rounded-full bg-violet-100 dark:bg-violet-500/15">
                <div className="h-2 rounded-full bg-violet-600" style={{ width: `${goal.progress}%` }} />
              </div>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-zinc-400">
                {formatINR(goal.current)} of {formatINR(goal.target)}
              </p>
            </div>
          ))}
        </section>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <section className="ft-card p-5">
          <h2 className="mb-3 font-bold">Your category mix</h2>
          <p className="mb-3 text-xs text-slate-500 dark:text-zinc-400">Personal twin spend — shares use your period expenses, not combined household totals.</p>
          {personal ? (
            <SpendDonut data={personal.spending_by_category} total={personal.kpis.expenses} />
          ) : (
            <p className="text-sm text-slate-500">Category mix unavailable until a personal twin is linked.</p>
          )}
        </section>
        <section className="ft-card p-5">
          <div className="flex items-center gap-2">
            <CalendarClock className="h-4 w-4 text-violet-600 dark:text-violet-400" />
            <h2 className="font-bold">Upcoming shared bills</h2>
          </div>
          {(data.upcoming_bills ?? []).map((bill) => (
            <div key={bill.id} className="mt-3 flex items-center justify-between rounded-2xl bg-violet-50 p-3 text-sm dark:bg-white/5">
              <div>
                <p className="font-semibold">{bill.name}</p>
                <p className="text-xs text-slate-500 dark:text-zinc-400">
                  {bill.frequency}
                  {bill.next_date ? ` · due ${bill.next_date}` : ""}
                </p>
              </div>
              <span className="font-bold">{formatINR(bill.expected_amount)}</span>
            </div>
          ))}
        </section>
        <section className="ft-card p-5">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-violet-600 dark:text-violet-400" />
            <h2 className="font-bold">Ask FinTwin for household insights</h2>
          </div>
          <p className="mt-2 text-sm text-slate-500 dark:text-zinc-400">Private member transactions stay hidden unless that member grants access.</p>
          <ul className="mt-4 space-y-2 text-sm">
            {[
              "How much did we spend together this month?",
              "Which shared bill is due next?",
              "Are we on track for the emergency fund?",
              "What happens if rent rises 10%?",
            ].map((q) => (
              <li key={q} className="rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">
                {q}
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="ft-card p-5">
        <div className="flex items-center gap-2">
          <Lock className="h-4 w-4 text-violet-600 dark:text-violet-400" />
          <h2 className="font-bold">Authorization boundary</h2>
        </div>
        <p className="mt-2 text-sm text-slate-600 dark:text-zinc-300">
          HouseholdIQ combines only what members authorize. Shared goals and bills stay visible; private accounts stay private. Totals never invent a contribution from a hidden ledger.
        </p>
        <ul className="mt-3 grid gap-2 md:grid-cols-3 text-sm">
          <li className="rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">Shared bills and goals are household-visible.</li>
          <li className="rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">Private ledgers require explicit share flags.</li>
          <li className="rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">Limitations stay listed in the provenance banner.</li>
        </ul>
      </section>
    </div>
  );
}

function SharedAccountsPanel({ data }: { data: HouseholdResponse }) {
  const accounts = data.personal?.accounts ?? [];
  return (
    <div className="space-y-4">
      <section className="ft-card p-5">
        <div className="flex items-center gap-2">
          <Wallet className="h-4 w-4 text-violet-600 dark:text-violet-400" />
          <h2 className="font-bold">Your linked accounts</h2>
        </div>
        <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">
          Accounts from your personal twin. Other members&apos; private ledgers stay hidden unless they grant share access — this list is not a full household balance sheet.
        </p>
        {accounts.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500 dark:text-zinc-400">No accounts on the linked personal twin yet.</p>
        ) : (
          <ul className="mt-4 space-y-2">
            {accounts.map((account) => (
              <li key={account.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-violet-50 px-4 py-3 dark:bg-white/5">
                <div>
                  <p className="font-semibold">{account.name}</p>
                  <p className="text-xs text-slate-500 dark:text-zinc-400">
                    {account.institution ?? "Institution n/a"} · {account.account_type}
                    {account.is_liquid ? " · liquid" : ""}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-400 dark:text-zinc-500">{account.provenance}</p>
                </div>
                <p className={`text-[15px] font-extrabold tabular-nums ${moneyToneClass(account.current_balance)}`}>{formatINR(account.current_balance)}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="ft-card p-5">
        <h2 className="font-bold">Member access map</h2>
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          {data.members.map((member) => (
            <div key={member.id} className="rounded-2xl bg-violet-50 p-4 dark:bg-white/5">
              <p className="font-semibold">{member.name}</p>
              <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">
                {member.role} · {member.relationship}
              </p>
              <p className="mt-2 text-xs font-semibold text-violet-700 dark:text-violet-300">
                {member.share_private_data ? "Private data shared with household" : "Private data withheld"}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function ExpensesPanel({ data }: { data: HouseholdResponse }) {
  const personal = data.personal;
  return (
    <div className="space-y-4">
      <div className="grid gap-3 md:grid-cols-3">
        <div className="ft-card p-4">
          <p className="text-xs text-slate-500 dark:text-zinc-400">Household expenses</p>
          <p className="mt-1 text-xl font-extrabold">{data.kpis ? formatINR(data.kpis.total_expenses) : "—"}</p>
        </div>
        <div className="ft-card p-4">
          <p className="text-xs text-slate-500 dark:text-zinc-400">Combined income</p>
          <p className="mt-1 text-xl font-extrabold">{data.kpis ? formatINR(data.kpis.combined_income) : "—"}</p>
        </div>
        <div className="ft-card p-4">
          <p className="text-xs text-slate-500 dark:text-zinc-400">Shared bills due</p>
          <p className="mt-1 text-xl font-extrabold">{data.upcoming_bills?.length ?? 0}</p>
        </div>
      </div>
      <div className="grid gap-4 xl:grid-cols-[1.1fr_1fr]">
        <section className="ft-card p-5">
          <h2 className="mb-1 font-bold">Your category mix</h2>
          <p className="mb-3 text-xs text-slate-500 dark:text-zinc-400">Personal twin categories for {personal?.period.label ?? "this period"}.</p>
          {personal ? <SpendDonut data={personal.spending_by_category} total={personal.kpis.expenses} /> : null}
        </section>
        <section className="ft-card p-5">
          <h2 className="font-bold">Category detail</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">Amounts and shares from your twin — not estimated household combined spend.</p>
          <ul className="mt-4 space-y-3">
            {(personal?.spending_by_category ?? []).map((item) => (
              <li key={item.name}>
                <div className="flex justify-between text-sm">
                  <span className="font-medium">{item.name}</span>
                  <span className="font-semibold">
                    {formatINR(item.amount)} · {item.share}%
                  </span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-violet-50 dark:bg-white/5">
                  <div className="h-full rounded-full" style={{ width: `${Math.max(4, item.share)}%`, background: item.color || "#7c3aed" }} />
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
      <section className="ft-card p-5">
        <h2 className="font-bold">Bill calendar</h2>
        <div className="mt-3 grid gap-2 md:grid-cols-2">
          {(data.upcoming_bills ?? []).map((bill) => (
            <div key={bill.id} className="rounded-2xl bg-violet-50 px-4 py-3 text-sm dark:bg-white/5">
              <div className="flex justify-between gap-2">
                <div>
                  <p className="font-semibold">{bill.name}</p>
                  <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                    {bill.frequency}
                    {bill.next_date ? ` · ${bill.next_date}` : ""}
                  </p>
                </div>
                <span className="font-bold">{formatINR(bill.expected_amount)}</span>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function BudgetsPanel({ data }: { data: HouseholdResponse }) {
  const lines = data.personal?.budgets[0]?.categories ?? [];
  return (
    <div className="space-y-4">
      <section className="ft-card p-5">
        <div className="flex items-center gap-2">
          <PiggyBank className="h-4 w-4 text-violet-600 dark:text-violet-400" />
          <h2 className="font-bold">Budgets from your twin</h2>
        </div>
        <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">
          Lines come from your personal twin while dedicated household budgets are limited. Limits shown here are not invented for missing shared plans.
        </p>
        {lines.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500 dark:text-zinc-400">No budget lines on the linked twin yet.</p>
        ) : (
          <ul className="mt-4 space-y-3">
            {lines.map((item) => (
              <li key={item.name} className="rounded-2xl bg-violet-50 p-4 dark:bg-white/5">
                <div className="flex justify-between text-sm">
                  <span className="font-semibold">{item.name}</span>
                  <span className="font-bold">
                    {formatINR(item.spent)} / {formatINR(item.limit)}
                  </span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-white dark:bg-black/30">
                  <div className="h-full rounded-full" style={{ width: `${Math.min(100, item.progress)}%`, background: item.color || "#7c3aed" }} />
                </div>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-zinc-400">{item.progress}% of twin limit used</p>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="ft-card p-5">
        <h2 className="font-bold">Budgeting together</h2>
        <ul className="mt-3 space-y-2 text-sm text-slate-600 dark:text-zinc-300">
          <li className="rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">Agree on rent, groceries, utilities, and childcare as shared lines first.</li>
          <li className="rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">Keep personal discretionary spend private unless a member opts in.</li>
          <li className="rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">Review overruns in Intelligence without exposing private merchants.</li>
        </ul>
      </section>
    </div>
  );
}

function GoalsPanel({ data }: { data: HouseholdResponse }) {
  return (
    <div className="space-y-4">
      <section className="ft-card p-5">
        <div className="flex items-center gap-2">
          <Target className="h-4 w-4 text-violet-600 dark:text-violet-400" />
          <h2 className="font-bold">Shared goals tracker</h2>
        </div>
        <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">Emergency funds, vacations, and home goals the household tracks together.</p>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {(data.goals ?? []).map((goal) => (
            <div key={goal.name} className="rounded-2xl bg-violet-50 p-4 dark:bg-white/5">
              <div className="flex justify-between gap-2">
                <p className="font-semibold">{goal.name}</p>
                <span className="text-sm font-bold">{goal.progress}%</span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-white dark:bg-black/30">
                <div className="h-full rounded-full bg-violet-600" style={{ width: `${Math.min(100, goal.progress)}%` }} />
              </div>
              <p className="mt-2 text-xs text-slate-500 dark:text-zinc-400">
                {formatINR(goal.current)} of {formatINR(goal.target)}
              </p>
            </div>
          ))}
        </div>
      </section>
      <section className="ft-card p-5">
        <div className="flex items-center gap-2">
          <Home className="h-4 w-4 text-violet-600 dark:text-violet-400" />
          <h2 className="font-bold">Goal playbook</h2>
        </div>
        <ul className="mt-3 space-y-2 text-sm text-slate-600 dark:text-zinc-300">
          <li className="rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">Split contributions by income share without publishing private salaries.</li>
          <li className="rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">Stress-test goal timelines in Simulations before locking a monthly transfer.</li>
          <li className="rounded-2xl bg-violet-50 px-3 py-2 dark:bg-white/5">Keep the emergency fund goal funded before discretionary shared goals.</li>
        </ul>
      </section>
    </div>
  );
}

function ReportsPanel({ data }: { data: HouseholdResponse }) {
  return (
    <div className="space-y-4">
      <section className="ft-card p-5">
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 text-violet-600 dark:text-violet-400" />
          <h2 className="font-bold">Household report studio</h2>
        </div>
        <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">
          Reports use the same authorized household totals shown above. AI may narrate; it does not invent balances.
        </p>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {[
            { label: "Monthly household summary", body: "Combined income, expenses, savings rate, and shared bills." },
            { label: "Shared spending analysis", body: "Category mix from authorized ledgers only." },
            { label: "Goals progress report", body: "Current vs target for every shared goal." },
            { label: "Authorization appendix", body: "Which members shared what — and what stayed private." },
          ].map((item) => (
            <div key={item.label} className="rounded-2xl bg-violet-50 p-4 dark:bg-white/5">
              <p className="font-semibold">{item.label}</p>
              <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">{item.body}</p>
            </div>
          ))}
        </div>
      </section>
      <section className="ft-card p-5">
        <div className="flex items-center gap-2">
          <Shield className="h-4 w-4 text-emerald-600" />
          <h2 className="font-bold">Snapshot for this period</h2>
        </div>
        <dl className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-sm">
          <div className="rounded-2xl bg-violet-50 p-3 dark:bg-white/5">
            <dt className="text-xs text-slate-500 dark:text-zinc-400">Net worth</dt>
            <dd className="mt-1 font-bold">{data.kpis ? formatINR(data.kpis.net_worth) : "—"}</dd>
          </div>
          <div className="rounded-2xl bg-violet-50 p-3 dark:bg-white/5">
            <dt className="text-xs text-slate-500 dark:text-zinc-400">Combined income</dt>
            <dd className="mt-1 font-bold">{data.kpis ? formatINR(data.kpis.combined_income) : "—"}</dd>
          </div>
          <div className="rounded-2xl bg-violet-50 p-3 dark:bg-white/5">
            <dt className="text-xs text-slate-500 dark:text-zinc-400">Expenses</dt>
            <dd className="mt-1 font-bold">{data.kpis ? formatINR(data.kpis.total_expenses) : "—"}</dd>
          </div>
          <div className="rounded-2xl bg-violet-50 p-3 dark:bg-white/5">
            <dt className="text-xs text-slate-500 dark:text-zinc-400">Savings rate</dt>
            <dd className="mt-1 font-bold">{data.kpis ? `${data.kpis.savings_rate}%` : "—"}</dd>
          </div>
        </dl>
      </section>
    </div>
  );
}
