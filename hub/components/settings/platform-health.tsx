"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Activity, Loader2, RotateCcw } from "lucide-react";
import { Pager } from "@/components/ui/pager";
import { usePagination } from "@/hooks/use-pagination";
import { api } from "@/lib/api";
import { cn } from "@/lib/cn";

const BREAKER_TONE = {
  closed: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300",
  half_open: "bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300",
  open: "bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300",
} as const;

/** Admin-only operational view: request metrics, circuit breakers, job queue and dead letters. */
export function PlatformHealthCard() {
  const queryClient = useQueryClient();
  const health = useQuery({ queryKey: ["platform-health"], queryFn: api.platformHealth, refetchInterval: 15000 });
  const requeue = useMutation({
    mutationFn: (id: string) => api.requeueJob(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["platform-health"] }),
  });
  const data = health.data;
  const deadPage = usePagination(data?.jobs.dead_letter ?? [], 5);

  return (
    <section className="ft-card ft-health p-5" aria-labelledby="ft-health-title">
      <h2 id="ft-health-title" className="flex items-center gap-2 font-bold">
        <Activity className="h-4 w-4 text-violet-600 dark:text-violet-400" aria-hidden />
        Platform health
        <span className="rounded-full bg-violet-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-violet-700 dark:bg-violet-500/10 dark:text-violet-300">
          Admin
        </span>
      </h2>
      <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">Live since the API process started. Refreshes every 15 seconds.</p>

      {health.isLoading ? <Loader2 className="mt-4 h-5 w-5 animate-spin text-violet-600" /> : null}
      {health.isError ? <p className="mt-3 text-sm text-rose-600">{(health.error as Error).message}</p> : null}

      {data ? (
        <>
          <dl className="ft-health-grid mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat label="Requests" value={data.metrics.http.requests} />
            <Stat label="Avg latency" value={`${data.metrics.http.avg_latency_ms} ms`} />
            <Stat label="5xx errors" value={data.metrics.http.server_errors} warn={data.metrics.http.server_errors > 0} />
            <Stat label="Rate limited" value={data.metrics.rate_limited} />
            <Stat label="Login lockouts" value={data.metrics.login_lockouts} warn={data.metrics.login_lockouts > 0} />
            <Stat label="DB avg query" value={`${data.metrics.database.avg_query_ms} ms`} />
            <Stat label="AI tokens" value={data.metrics.llm.tokens} />
            <Stat label="AI cost" value={`$${data.metrics.llm.cost_usd.toFixed(4)}`} />
          </dl>

          <p className="mt-3 text-xs text-slate-500 dark:text-zinc-400">
            Environment <b>{data.environment}</b> · rate limiter <b>{data.rate_limit_backend}</b> · AI provider <b>{data.ai_provider}</b> · job worker{" "}
            <b className={data.jobs.worker_alive ? "text-emerald-600" : "text-rose-600"}>{data.jobs.worker_alive ? "running" : "stopped"}</b>
          </p>

          <h3 className="mt-5 text-sm font-bold">Circuit breakers</h3>
          {data.circuit_breakers.length === 0 ? (
            <p className="mt-1 text-xs text-slate-500">No external calls made yet.</p>
          ) : (
            <ul className="mt-2 flex flex-wrap gap-2">
              {data.circuit_breakers.map((breaker) => (
                <li key={breaker.name} className={cn("rounded-lg px-2.5 py-1 text-xs font-semibold", BREAKER_TONE[breaker.state])}>
                  {breaker.name}: {breaker.state.replace("_", "-")} ({breaker.total_failures}/{breaker.total_calls} failed)
                </li>
              ))}
            </ul>
          )}

          <h3 className="mt-5 text-sm font-bold">Background jobs</h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
            {Object.entries(data.jobs.counts)
              .map(([status, count]) => `${status.replace("_", " ")}: ${count}`)
              .join(" · ")}
          </p>
          {data.jobs.dead_letter.length > 0 ? (
            <ul className="mt-2 space-y-2">
              {deadPage.pageItems.map((job) => (
                <li key={job.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-rose-50/60 px-3 py-2 text-xs dark:bg-rose-500/10">
                  <span>
                    <b>{job.job_type}</b> · {job.attempts}/{job.max_attempts} attempts · {job.last_error ?? "unknown error"}
                  </span>
                  <button
                    type="button"
                    onClick={() => requeue.mutate(job.id)}
                    disabled={requeue.isPending}
                    className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 font-semibold text-violet-700 ring-1 ring-violet-200 hover:bg-violet-50 dark:bg-white/5 dark:text-violet-300 dark:ring-white/10"
                  >
                    <RotateCcw className="h-3 w-3" /> Requeue
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          <Pager pagination={deadPage} label="dead-letter jobs" />
        </>
      ) : null}
    </section>
  );
}

function Stat({ label, value, warn }: { label: string; value: string | number; warn?: boolean }) {
  return (
    <div className="rounded-xl bg-violet-50/50 px-3 py-2 dark:bg-white/5">
      <dt className="text-[11px] text-slate-500 dark:text-zinc-400">{label}</dt>
      <dd className={cn("text-base font-bold tabular-nums", warn ? "text-rose-600 dark:text-rose-400" : "text-slate-900 dark:text-zinc-50")}>{value}</dd>
    </div>
  );
}
