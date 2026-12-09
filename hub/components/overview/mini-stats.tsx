import { formatCompactINR, formatINR } from "@/lib/money";
import { MiniStat, seriesAvg, seriesPeak, changeHint } from "./shared";
import type { OverviewModel } from "./model";

export function MiniStats({ model }: { model: OverviewModel }) {
  const { data, incomeSeries, expenseSeries, netSeries, rateSeries, savings, budgetCategories, ledgerRows, netFlow, categoryRows } = model;
  return (
    <div className="ft-mini-stats relative mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MiniStat
          label="Income"
          value={formatINR(data.kpis.income)}
          hint={changeHint(data.kpis.income_change_pct)}
          series={incomeSeries}
          color="#059669"
          details={[
            { label: "Sources", value: String(data.income_sources.length) },
            { label: "Avg / mo", value: formatCompactINR(seriesAvg(incomeSeries)) },
            { label: "Peak", value: formatCompactINR(seriesPeak(incomeSeries)) },
            {
              label: "Top source",
              value: data.income_sources[0] ? formatCompactINR(data.income_sources[0].monthly_amount) : "—",
            },
          ]}
          footnote={
            data.income_sources[0]
              ? `${data.income_sources[0].name} · ${data.income_sources[0].provenance}`
              : "No income sources on twin"
          }
        />
        <MiniStat
          label="Expenses"
          value={formatINR(data.kpis.expenses)}
          hint={changeHint(data.kpis.expense_change_pct)}
          series={expenseSeries}
          color="#e11d48"
          details={[
            { label: "Categories", value: String(Math.max(data.spending_by_category.length, categoryRows.length)) },
            { label: "Avg / mo", value: formatCompactINR(seriesAvg(expenseSeries)) },
            { label: "Peak", value: formatCompactINR(seriesPeak(expenseSeries)) },
            {
              label: "Top category",
              value: data.spending_by_category[0]
                ? formatCompactINR(data.spending_by_category[0].amount)
                : formatCompactINR(data.kpis.expenses),
            },
          ]}
          footnote={
            data.spending_by_category[0]
              ? `${data.spending_by_category[0].name} leads this period`
              : `${ledgerRows.length} ledger ${ledgerRows.length === 1 ? "row" : "rows"} in view`
          }
        />
        <MiniStat
          label="Net cash flow"
          value={formatINR(data.kpis.net_cash_flow)}
          hint={netFlow >= 0 ? "surplus this period" : "deficit this period"}
          series={netSeries}
          color="#7c3aed"
          details={[
            { label: "Income", value: formatCompactINR(data.kpis.income) },
            { label: "Expenses", value: formatCompactINR(data.kpis.expenses) },
            { label: "Avg net", value: formatCompactINR(seriesAvg(netSeries)) },
            { label: "Best month", value: formatCompactINR(seriesPeak(netSeries)) },
          ]}
          footnote={`Runway ${data.kpis.runway_months ? `${data.kpis.runway_months} mo` : "n/a"} · liquid ${formatCompactINR(data.kpis.liquid_savings)}`}
        />
        <MiniStat
          label="Savings rate"
          value={savings}
          hint="of income kept"
          series={rateSeries}
          color="#d97706"
          details={[
            { label: "Goals", value: String(data.goals.length) },
            { label: "Budgets", value: String(budgetCategories.length) },
            { label: "Avg rate", value: `${seriesAvg(rateSeries).toFixed(0)}%` },
            { label: "Best rate", value: `${seriesPeak(rateSeries).toFixed(0)}%` },
          ]}
          footnote={
            data.goals[0]
              ? `${data.goals[0].name} at ${data.goals[0].progress}%`
              : "Track goals in Finances to lift savings"
          }
        />
    </div>
  );
}
