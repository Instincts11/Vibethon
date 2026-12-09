import Link from "next/link";
import { Shield, Sparkles, TriangleAlert } from "lucide-react";
import { AnomalyAlerts } from "@/components/intelligence/anomaly-alerts";
import { formatINR } from "@/lib/money";
import type { OverviewModel } from "./model";

export function InsightsSidebar({ model }: { model: OverviewModel }) {
  const { data } = model;
  return (
    <div className="space-y-3">
      <div className="ft-card p-5">
        <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-bold">
          <Sparkles className="h-4 w-4 text-violet-600 dark:text-violet-400" /> AI Insights
        </h2>
          <Link href="/dashboard/intelligence" className="text-xs font-semibold text-violet-600 dark:text-violet-400">
            Ask twin →
          </Link>
        </div>
        <ul className="mt-3 space-y-3 text-sm">
          {data.insights.length === 0 ? (
            <li className="rounded-2xl bg-violet-50 p-3 text-slate-500 dark:bg-white/5 dark:text-zinc-400">
              No narrative insights for this period.
            </li>
          ) : (
            data.insights.map((insight) => (
              <li key={insight.title} className="rounded-2xl bg-violet-50 p-3 dark:bg-white/5">
                <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-violet-500 dark:text-violet-300">
                  {insight.kind || "insight"}
                </p>
                <p className="mt-1 font-semibold text-slate-800 dark:text-zinc-100">{insight.title}</p>
                <p className="mt-0.5 text-slate-500 dark:text-zinc-400">{insight.body}</p>
              </li>
            ))
          )}
        </ul>
      </div>

      <div className="ft-card p-5">
        <h2 className="flex items-center gap-2 font-bold">
          <TriangleAlert className="h-4 w-4 text-amber-500" /> Anomaly alerts
          {data.anomalies.length ? (
            <span className="ml-auto rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800 dark:bg-amber-500/20 dark:text-amber-200">
              {data.anomalies.length}
            </span>
          ) : null}
        </h2>
        <AnomalyAlerts items={data.anomalies} pageSize={2} compact resetKey={data.period.start + data.period.end} />
      </div>

      <div className="ft-card p-5">
        <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-bold">
          <Shield className="h-4 w-4 text-emerald-600" /> Goals
        </h2>
          <Link href="/dashboard/finances" className="text-xs font-semibold text-violet-600 dark:text-violet-400">
            Manage →
          </Link>
        </div>
        {data.goals.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500 dark:text-zinc-400">No goals on this twin yet.</p>
        ) : (
          data.goals.map((goal) => {
            const remaining = Math.max(0, Number(goal.target_amount) - Number(goal.current_amount));
            return (
          <div key={goal.id} className="mt-3">
            <div className="flex justify-between text-sm">
                  <span className="font-semibold text-slate-700 dark:text-zinc-200">{goal.name}</span>
                  <span className="font-bold text-violet-700 dark:text-violet-300">{goal.progress}%</span>
            </div>
            <div className="mt-1 h-2 rounded-full bg-violet-100 dark:bg-violet-500/15">
              <div className="h-2 rounded-full bg-violet-600" style={{ width: `${Math.min(goal.progress, 100)}%` }} />
            </div>
                <div className="mt-1 flex justify-between text-[11px] text-slate-500 dark:text-zinc-400">
                  <span>
              {formatINR(goal.current_amount)} of {formatINR(goal.target_amount)}
                  </span>
                  <span>{formatINR(remaining)} left</span>
          </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
