"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Clock3, Loader2, Radar, RotateCcw, ShieldAlert, X } from "lucide-react";
import { useState } from "react";
import { Pager } from "@/components/ui/pager";
import { Select } from "@/components/ui/select";
import { usePagination } from "@/hooks/use-pagination";
import { api, type AnomalyMethod, type AnomalyRecord, type AnomalyScanResponse, type JobRecord } from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatINR } from "@/lib/money";

const METHODS: { value: AnomalyMethod; label: string; description: string }[] = [
  { value: "ensemble", label: "Ensemble (recommended)", description: "Flags when 2+ methods agree, or MAD is extreme" },
  { value: "mad", label: "Robust z-score (MAD)", description: "Median-based; resists outliers" },
  { value: "zscore", label: "Classic z-score", description: "Mean and standard deviation" },
  { value: "isolation_forest", label: "Isolation Forest", description: "Amount, merchant norm and timing" },
];

const VOTE_LABEL: Record<keyof AnomalyScanResponse["items"][number]["votes"], string> = {
  mad: "MAD",
  zscore: "Z-score",
  isolation_forest: "Isolation Forest",
};

/** Run explainable anomaly scans and review the flagged transactions. */
export function DetectionLab() {
  const queryClient = useQueryClient();
  const [method, setMethod] = useState<AnomalyMethod>("ensemble");
  const [scan, setScan] = useState<AnomalyScanResponse | null>(null);
  const [job, setJob] = useState<JobRecord | null>(null);
  const [filter, setFilter] = useState<"open" | "confirmed" | "dismissed">("open");

  const records = useQuery({ queryKey: ["anomaly-records", filter], queryFn: () => api.anomalies(filter) });
  const scanPage = usePagination(scan?.items ?? [], 5, scan);
  const queuePage = usePagination(records.data?.items ?? [], 6, filter);

  const run = useMutation({
    mutationFn: () => api.detectAnomalies(method),
    onSuccess: (result) => {
      setScan(result);
      void queryClient.invalidateQueries({ queryKey: ["anomaly-records"] });
      void queryClient.invalidateQueries({ queryKey: ["risk"] });
    },
  });

  const background = useMutation({
    mutationFn: () => api.enqueueJob("anomaly_scan", { method }),
    onSuccess: (queued) => setJob(queued),
  });

  // Poll the job until it finishes; refresh the review list when it does.
  useQuery({
    queryKey: ["job", job?.id],
    enabled: Boolean(job && (job.status === "queued" || job.status === "running" || job.status === "failed")),
    refetchInterval: 1200,
    queryFn: async () => {
      const next = await api.job(job!.id);
      setJob(next);
      if (next.status === "succeeded") void queryClient.invalidateQueries({ queryKey: ["anomaly-records"] });
      return next;
    },
  });

  const review = useMutation({
    mutationFn: ({ id, status }: { id: string; status: AnomalyRecord["status"] }) => api.reviewAnomaly(id, status),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["anomaly-records"] });
      void queryClient.invalidateQueries({ queryKey: ["overview"] });
    },
  });

  return (
    <section className="ft-card ft-detect p-5" aria-labelledby="ft-detect-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="ft-detect-title" className="flex items-center gap-2 font-bold">
            <Radar className="h-4 w-4 text-violet-600 dark:text-violet-400" aria-hidden />
            Detection lab
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-slate-500 dark:text-zinc-400">
            Scan your debits with statistical detectors. Every flag explains itself and stays a candidate until you confirm or dismiss it — it is never treated as fraud automatically.
          </p>
        </div>
      </div>

      <div className="ft-detect-controls mt-4 grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
        <Select aria-label="Detection method" value={method} onChange={setMethod} options={METHODS} />
        <button
          type="button"
          onClick={() => run.mutate()}
          disabled={run.isPending}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 text-sm font-semibold text-white transition hover:bg-violet-700 disabled:opacity-60"
        >
          {run.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Radar className="h-4 w-4" />}
          Run scan
        </button>
        <button
          type="button"
          onClick={() => background.mutate()}
          disabled={background.isPending}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-violet-50 px-4 text-sm font-semibold text-violet-700 ring-1 ring-violet-100 transition hover:ring-violet-200 disabled:opacity-60 dark:bg-white/5 dark:text-violet-300 dark:ring-white/10"
        >
          <Clock3 className="h-4 w-4" />
          Run in background
        </button>
      </div>

      {job ? (
        <p className="mt-2 text-xs text-slate-500 dark:text-zinc-400" role="status">
          Background job {job.status === "succeeded" ? "finished" : job.status.replace("_", " ")}
          {job.status === "succeeded" && job.result ? ` · ${String(job.result.flagged ?? 0)} flagged` : ""}
          {job.status === "failed" ? ` · retrying (attempt ${job.attempts} of ${job.max_attempts})` : ""}
          {job.status === "dead_letter" ? " · gave up after retries; an admin can requeue it" : ""}
        </p>
      ) : null}
      {run.isError ? <p className="mt-2 text-sm text-rose-600 dark:text-rose-400">{(run.error as Error).message}</p> : null}

      {scan ? (
        <div className="mt-4 rounded-2xl bg-violet-50/60 p-4 dark:bg-white/[0.03]">
          <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-600 dark:text-zinc-300">
            <span>
              <b>{scan.sample_size}</b> debits scanned
            </span>
            {scan.median ? (
              <span>
                Median <b>{formatINR(scan.median)}</b>
              </span>
            ) : null}
            {scan.mad ? (
              <span>
                MAD <b>{formatINR(scan.mad)}</b>
              </span>
            ) : null}
            <span>
              <b>{scan.items.length}</b> flagged
            </span>
          </div>
          {scan.items.length === 0 ? (
            <p className="mt-3 text-sm text-slate-600 dark:text-zinc-300">Nothing unusual with this method.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {scanPage.pageItems.map((item) => (
                <li key={item.transaction_id} className="rounded-xl bg-white p-3 text-sm ring-1 ring-violet-100 dark:bg-[#111113] dark:ring-white/10">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="min-w-0 truncate font-semibold text-slate-800 dark:text-zinc-100">{item.description}</span>
                    <span className="font-bold tabular-nums text-rose-600 dark:text-rose-400">{formatINR(item.amount)}</span>
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {(Object.keys(item.votes) as (keyof typeof item.votes)[]).map((key) => (
                      <span
                        key={key}
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[10.5px] font-semibold",
                          item.votes[key]
                            ? "bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300"
                            : "bg-slate-100 text-slate-400 dark:bg-white/5 dark:text-zinc-500",
                        )}
                      >
                        {item.votes[key] ? "✓" : "–"} {VOTE_LABEL[key]}
                      </span>
                    ))}
                    <span className="rounded-full bg-violet-50 px-2 py-0.5 text-[10.5px] font-semibold capitalize text-violet-700 dark:bg-violet-500/10 dark:text-violet-300">
                      {item.severity}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-zinc-400">{item.explanation}</p>
                </li>
              ))}
            </ul>
          )}
          <Pager pagination={scanPage} label="flagged" />
          <ul className="mt-3 space-y-0.5 text-[11px] text-slate-500 dark:text-zinc-500">
            {scan.notes.map((note) => (
              <li key={note}>• {note}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold">Review queue</h3>
        <div role="tablist" aria-label="Review status" className="ft-detect-filter inline-flex gap-1 rounded-full bg-violet-50 p-1 dark:bg-white/5">
          {(["open", "confirmed", "dismissed"] as const).map((value) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={filter === value}
              onClick={() => setFilter(value)}
              className={cn(
                "rounded-full px-3 py-1 text-xs font-semibold capitalize transition",
                filter === value
                  ? "bg-white text-violet-700 shadow-sm dark:bg-zinc-100 dark:text-zinc-900"
                  : "text-slate-500 hover:text-violet-700 dark:text-zinc-400",
              )}
            >
              {value}
            </button>
          ))}
        </div>
      </div>

      {records.isLoading ? (
        <p className="mt-3 text-sm text-slate-500">Loading…</p>
      ) : (records.data?.items.length ?? 0) === 0 ? (
        <p className="mt-3 rounded-xl bg-violet-50/60 px-3 py-4 text-center text-sm text-slate-500 dark:bg-white/[0.03] dark:text-zinc-400">
          {filter === "open" ? "No open flags. Run a scan to check your recent debits." : `No ${filter} flags yet.`}
        </p>
      ) : (
        <ul className="mt-3 space-y-2">
          {queuePage.pageItems.map((item) => (
            <li key={item.id} className="ft-detect-row flex flex-wrap items-start gap-3 rounded-xl bg-violet-50/60 p-3 dark:bg-white/[0.03]">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-300">
                <ShieldAlert className="h-4 w-4" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                  <span className="min-w-0 truncate font-semibold text-slate-800 dark:text-zinc-100">{item.title.replace(/^Unusual amount: /, "")}</span>
                  <span className="font-bold tabular-nums text-slate-800 dark:text-zinc-100">{formatINR(item.actual_amount)}</span>
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-500 dark:text-zinc-400">{item.explanation}</p>
              </div>
              <div className="ft-detect-actions flex shrink-0 gap-1.5">
                {item.status !== "confirmed" ? (
                  <button
                    type="button"
                    onClick={() => review.mutate({ id: item.id, status: "confirmed" })}
                    disabled={review.isPending}
                    className="inline-flex h-8 items-center gap-1 rounded-full bg-rose-600 px-3 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
                  >
                    <Check className="h-3.5 w-3.5" /> Unusual
                  </button>
                ) : null}
                {item.status !== "dismissed" ? (
                  <button
                    type="button"
                    onClick={() => review.mutate({ id: item.id, status: "dismissed" })}
                    disabled={review.isPending}
                    className="inline-flex h-8 items-center gap-1 rounded-full bg-white px-3 text-xs font-semibold text-slate-700 ring-1 ring-violet-100 hover:ring-violet-200 disabled:opacity-60 dark:bg-white/5 dark:text-zinc-200 dark:ring-white/10"
                  >
                    <X className="h-3.5 w-3.5" /> Dismiss
                  </button>
                ) : null}
                {item.status !== "open" ? (
                  <button
                    type="button"
                    onClick={() => review.mutate({ id: item.id, status: "open" })}
                    disabled={review.isPending}
                    className="inline-flex h-8 items-center gap-1 rounded-full bg-white px-3 text-xs font-semibold text-slate-700 ring-1 ring-violet-100 hover:ring-violet-200 disabled:opacity-60 dark:bg-white/5 dark:text-zinc-200 dark:ring-white/10"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Reopen
                  </button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
      <Pager pagination={queuePage} label={`${filter} flags`} />
    </section>
  );
}
