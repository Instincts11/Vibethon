import type { Dispatch, SetStateAction } from "react";
import type { OverviewResponse, Txn } from "@/lib/api";
import { buildCategoryRows } from "./shared";

export type ActivityTab = "transactions" | "bills" | "budgets" | "anomalies";
export type DateRange = { start: string; end: string } | null;

/** Every figure the Overview sections show, derived once from the API response. */
export function deriveOverview(data: OverviewResponse, ledger?: Txn[]) {
  const incomeSeries = data.cashflow_trend.map((point) => Number(point.income));
  const expenseSeries = data.cashflow_trend.map((point) => Number(point.expenses));
  const budgetCategories = data.budgets.flatMap((budget) => budget.categories);
  const flagsOk = data.health.flags.filter((flag) => flag.ok).length;
  const sumOf = (values: (string | number | null | undefined)[]) =>
    values.reduce<number>((sum, value) => sum + Number(value || 0), 0);

  return {
    incomeSeries,
    expenseSeries,
    netSeries: incomeSeries.map((income, index) => income - (expenseSeries[index] ?? 0)),
    rateSeries: incomeSeries.map((income, index) =>
      income ? ((income - (expenseSeries[index] ?? 0)) / income) * 100 : 0,
    ),
    savings: data.kpis.savings_rate ? `${data.kpis.savings_rate}%` : "Unavailable",
    budgetCategories,
    ledgerRows: (ledger?.length ? ledger : data.recent_transactions).slice(0, 12),
    billTotal: sumOf(data.upcoming_bills.map((bill) => bill.expected_amount)),
    liquidAccounts: data.accounts.filter((account) => account.is_liquid),
    netFlow: Number(data.kpis.net_cash_flow),
    flagsOk,
    flagsWatch: data.health.flags.length - flagsOk,
    categoryRows: buildCategoryRows(data.spending_by_category, budgetCategories),
    budgetLimitTotal: sumOf(budgetCategories.map((item) => item.limit)),
    budgetSpentTotal: sumOf(budgetCategories.map((item) => item.spent)),
  };
}

/** What each Overview section receives: the response, derived figures and page state. */
export type OverviewModel = ReturnType<typeof deriveOverview> & {
  data: OverviewResponse;
  firstName: string;
  greeting: string;
  range: DateRange;
  setRange: Dispatch<SetStateAction<DateRange>>;
  isFetching: boolean;
  /** True while the period's full ledger is still loading. */
  ledgerLoading: boolean;
  activityTab: ActivityTab;
  setActivityTab: Dispatch<SetStateAction<ActivityTab>>;
};
