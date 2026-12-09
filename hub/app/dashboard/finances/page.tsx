"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeftRight,
  Landmark,
  PiggyBank,
  Plus,
  Scale,
  Store,
  Tags,
  Target,
  Upload,
  Wallet,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import { ProvenanceBanner } from "@/components/ui/provenance-banner";
import { TabFromUrl } from "@/components/ui/tab-from-url";
import { WorkspaceTabs } from "@/components/ui/workspace-tabs";
import { api } from "@/lib/api";
import { FINANCE_TAB_MOBILE, FINANCE_TABS } from "@/lib/nav";
import { useOverview } from "@/hooks/use-overview";
import { LEDGER_TABS } from "@/components/finances/shared";
import { TransactionsView } from "@/components/finances/transactions-view";
import { AccountsPanel } from "@/components/finances/accounts-panel";
import { IncomeExpensesPanel } from "@/components/finances/income-expenses-panel";
import { MerchantsPanel } from "@/components/finances/merchants-panel";
import { CategoriesPanel } from "@/components/finances/categories-panel";
import { BudgetsPanel } from "@/components/finances/budgets-panel";
import { AssetsLiabilitiesPanel } from "@/components/finances/assets-liabilities-panel";
import { GoalsPanel } from "@/components/finances/goals-panel";
import { ImportPanel } from "@/components/finances/import-panel";

const TAB_ITEMS = [
  { label: "Transactions", icon: ArrowLeftRight },
  { label: "Accounts", icon: Landmark },
  { label: "Income & Expenses", icon: Wallet },
  { label: "Merchants", icon: Store },
  { label: "Categories", icon: Tags },
  { label: "Budgets", icon: PiggyBank },
  { label: "Assets & Liabilities", icon: Scale },
  { label: "Goals", icon: Target },
  { label: "Import", icon: Upload },
] as const;

export default function FinancesPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  useQuery({ queryKey: ["seed"], queryFn: () => api.seed(), staleTime: Infinity });
  const [tab, setTab] = useState<(typeof FINANCE_TABS)[number]>("Transactions");
  const [ledger, setLedger] = useState<(typeof LEDGER_TABS)[number]>("Recent Transactions");
  const [query, setQuery] = useState("");
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [range, setRange] = useState<{ start: string; end: string } | null>(null);
  const [openImportPicker, setOpenImportPicker] = useState(false);
  const overview = useOverview("last_month", range);

  const refreshTwin = () => {
    void queryClient.invalidateQueries({ queryKey: ["overview"] });
    void queryClient.invalidateQueries({ queryKey: ["txns"] });
    void queryClient.invalidateQueries({ queryKey: ["merchants"] });
  };
  const periodKey = range ? "custom" : "last_month";
  const txns = useQuery({
    queryKey: ["txns", periodKey, range?.start ?? null, range?.end ?? null],
    queryFn: () => api.transactions(periodKey, range ?? undefined),
  });
  // Merchants analytics supports named periods only (not custom date ranges).
  const merchantsQuery = useQuery({
    queryKey: ["merchants", "last_month"],
    queryFn: () =>
      api.merchants("last_month") as Promise<{
        period: { label: string };
        total: string;
        items: { name: string; amount: string; share: number }[];
      }>,
    enabled: Boolean(overview.data),
  });
  const data = overview.data;

  const incomeSeries = (data?.cashflow_trend ?? []).map((point) => Number(point.income));
  const expenseSeries = (data?.cashflow_trend ?? []).map((point) => Number(point.expenses));
  const netSeries = incomeSeries.map((income, index) => income - (expenseSeries[index] ?? 0));
  const rateSeries = incomeSeries.map((income, index) => (income ? ((income - (expenseSeries[index] ?? 0)) / income) * 100 : 0));

  const rows = useMemo(() => {
    const source = txns.data?.items ?? data?.recent_transactions ?? [];
    const needle = query.trim().toLowerCase();
    return source.filter((txn) => {
      if (!needle) return true;
      return [txn.description, txn.merchant, txn.category, txn.account].some((value) => value?.toLowerCase().includes(needle));
    });
  }, [txns.data, data, query]);

  return (
    <div className="space-y-5">
      <div className="ft-finances-header flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-zinc-50">Finances</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">Manage your financial data, transactions, accounts, budgets, and goals in one place.</p>
        </div>
        <div className="ft-finances-actions flex flex-wrap items-center justify-end gap-2">
          {data ? (
            <DateRangePicker
              label={data.period.label}
              applied={{ start: data.period.start, end: data.period.end }}
              busy={overview.isFetching && Boolean(range)}
              chevron
              onSubmit={setRange}
            />
          ) : (
            <span className="inline-flex items-center gap-2 rounded-full bg-white dark:bg-[#111113] px-4 py-2 text-sm font-semibold text-slate-600 dark:text-zinc-300 ring-1 ring-violet-100 dark:ring-white/10">
              Last month
            </span>
          )}
          <button
            type="button"
            className="inline-flex items-center gap-2 rounded-full bg-white dark:bg-[#111113] px-4 py-2 text-sm font-semibold text-slate-700 dark:text-zinc-200 ring-1 ring-violet-100 dark:ring-white/10"
            onClick={() => {
              setTab("Import");
              setOpenImportPicker(true);
            }}
          >
            <Upload className="h-4 w-4 text-violet-500" />
            Import Statement
          </button>
          <button type="button" className="inline-flex items-center gap-2 rounded-full bg-violet-600 px-4 py-2 text-sm font-semibold text-white shadow-sm" onClick={() => setTab("Transactions")}>
            <Plus className="h-4 w-4" />
            Add Transaction
          </button>
        </div>
      </div>

      <div id="finance-workspace" className="ft-finances-tabs-bar">
        <TabFromUrl tabs={FINANCE_TABS} onTab={setTab} />
        <WorkspaceTabs
          tabs={TAB_ITEMS}
          value={tab}
          onChange={(value) => setTab(value as (typeof FINANCE_TABS)[number])}
          mobileLabels={FINANCE_TAB_MOBILE}
          selectWhenMobile
        />
      </div>

      {overview.isPending || !data ? (
        <p className="text-slate-500 dark:text-zinc-400">Loading finances…</p>
      ) : (
        <>
          <ProvenanceBanner provenance={data.provenance} limitations={data.data_limitations} />
          {tab === "Transactions" ? (
            <TransactionsView
              data={data}
              rows={rows}
              ledger={ledger}
              query={query}
              checked={checked}
              incomeSeries={incomeSeries}
              expenseSeries={expenseSeries}
              netSeries={netSeries}
              rateSeries={rateSeries}
              onLedger={setLedger}
              onQuery={setQuery}
              onToggle={(id) => setChecked((current) => ({ ...current, [id]: !current[id] }))}
              onViewInsights={() => router.push("/dashboard/intelligence")}
              onJump={(next) => {
                setTab(next);
                if (next === "Import") setOpenImportPicker(true);
                window.setTimeout(() => {
                  document.getElementById("finance-workspace")?.scrollIntoView({ behavior: "smooth", block: "start" });
                }, 0);
              }}
            />
          ) : null}
          {tab === "Accounts" ? <AccountsPanel data={data} /> : null}
          {tab === "Income & Expenses" ? <IncomeExpensesPanel data={data} /> : null}
          {tab === "Merchants" ? (
            <MerchantsPanel
              data={data}
              merchants={merchantsQuery.data?.items ?? []}
              merchantsTotal={merchantsQuery.data?.total}
              merchantsPeriod={merchantsQuery.data?.period.label}
              loading={merchantsQuery.isPending}
            />
          ) : null}
          {tab === "Categories" ? <CategoriesPanel data={data} /> : null}
          {tab === "Budgets" ? <BudgetsPanel data={data} /> : null}
          {tab === "Assets & Liabilities" ? <AssetsLiabilitiesPanel data={data} /> : null}
          {tab === "Goals" ? <GoalsPanel data={data} /> : null}
          {tab === "Import" ? (
            <ImportPanel
              data={data}
              openFilePicker={openImportPicker}
              onFilePickerOpened={() => setOpenImportPicker(false)}
              onSaved={refreshTwin}
            />
          ) : null}
        </>
      )}
    </div>
  );
}
