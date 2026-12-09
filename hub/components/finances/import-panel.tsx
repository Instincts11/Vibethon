"use client";

import { Upload } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Pager } from "@/components/ui/pager";
import { api, type ImportPreviewResponse, type OverviewResponse } from "@/lib/api";
import { formatINR, moneyToneClass } from "@/lib/money";
import { usePagination } from "@/hooks/use-pagination";
import { Select } from "@/components/ui/select";
import { KpiStrip, SectionAside } from "./shared";

export function ImportPanel({
  data,
  openFilePicker,
  onFilePickerOpened,
  onSaved,
}: {
  data: OverviewResponse;
  openFilePicker: boolean;
  onFilePickerOpened: () => void;
  onSaved: () => void;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<ImportPreviewResponse | null>(null);
  const [pickedAccountId, setAccountId] = useState("");
  // Default to the first account until the user picks one (derived, not synced in an effect).
  const accountId = pickedAccountId || data.accounts[0]?.id || "";
  const [busy, setBusy] = useState<"preview" | "commit" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);

  useEffect(() => {
    if (!openFilePicker) return;
    fileInputRef.current?.click();
    onFilePickerOpened();
  }, [openFilePicker, onFilePickerOpened]);

  async function handleFile(file: File | null) {
    if (!file) return;
    setError(null);
    setResult(null);
    setPreview(null);
    if (!file.name.toLowerCase().endsWith(".csv")) {
      setError("Only CSV files are supported right now.");
      return;
    }
    setBusy("preview");
    try {
      const parsed = await api.previewImport(file);
      setPreview(parsed);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setBusy(null);
    }
  }

  async function handleCommit() {
    if (!preview?.records.length) return;
    setBusy("commit");
    setError(null);
    setResult(null);
    try {
      const committed = await api.commitImport({
        account_id: accountId || undefined,
        records: preview.records,
        filename: preview.filename,
        kind: preview.kind,
      });
      setResult(`Saved ${committed.inserted} rows (${committed.skipped} skipped).`);
      setPreview(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Commit failed.");
    } finally {
      setBusy(null);
    }
  }

  const expenseSeries = data.cashflow_trend.map((p) => Number(p.expenses));
  const previewPage = usePagination(preview?.records ?? [], 10, preview);
  const sampleRows = previewPage.pageItems;

  return (
    <div className="space-y-4">
      <KpiStrip
        items={[
          {
            label: "Linked accounts",
            value: String(data.accounts.length),
            hint: "pick one for commit",
            series: data.accounts.map((a) => Math.abs(Number(a.current_balance))),
            color: "#7c3aed",
            wash: "bg-violet-50 border border-violet-200 dark:bg-violet-500/10 dark:border-violet-500/20",
          },
          {
            label: "Preview rows",
            value: String(preview?.row_count ?? 0),
            hint: preview?.filename ?? "no file yet",
            series: expenseSeries,
            color: "#0ea5e9",
            wash: "bg-sky-50 border border-sky-200 dark:bg-sky-500/10 dark:border-sky-500/20",
          },
          {
            label: "Uncertain",
            value: String(preview?.uncertain?.length ?? 0),
            hint: "still included until you edit",
            series: expenseSeries,
            color: "#d97706",
            wash: "bg-amber-50 border border-amber-200 dark:bg-amber-500/10 dark:border-amber-500/20",
          },
          {
            label: "Import status",
            value: preview ? "Ready" : "Upload",
            hint: result ?? "CSV only",
            series: expenseSeries,
            color: "#059669",
            wash: "bg-emerald-50 border border-emerald-200 dark:bg-emerald-500/10 dark:border-emerald-500/20",
          },
        ]}
      />

      <section id="import-upload" className="ft-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-extrabold text-slate-900 dark:text-zinc-50">Upload bank CSV</h2>
            <p className="mt-1 max-w-2xl text-[13px] text-slate-600 dark:text-zinc-300">
              Upload a bank statement CSV, or a twin pack with your goals, assets, liabilities and budgets. Bank passwords and OTPs are never collected.
            </p>
          </div>
          <button
            type="button"
            className="inline-flex items-center gap-2 rounded-full bg-violet-600 px-4 py-2 text-sm font-semibold text-white shadow-sm disabled:opacity-60"
            disabled={busy === "preview"}
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload className="h-4 w-4" />
            {busy === "preview" ? "Reading…" : "Choose CSV file"}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0] ?? null;
              void handleFile(file);
            }}
          />
        </div>

        <div
          className="mt-4 rounded-2xl border border-dashed border-violet-200 bg-violet-50/60 px-4 py-8 text-center dark:border-violet-500/30 dark:bg-violet-500/5"
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            const file = event.dataTransfer.files?.[0] ?? null;
            void handleFile(file);
          }}
        >
          <Upload className="mx-auto h-8 w-8 text-violet-500" />
          <p className="mt-2 text-sm font-semibold text-slate-800 dark:text-zinc-100">Drop a CSV here or click Choose CSV file</p>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">Clicking Import Statement opens this picker automatically.</p>
        </div>

        {error ? <p className="mt-3 text-sm font-semibold text-rose-600 dark:text-rose-300">{error}</p> : null}
        {result ? <p className="mt-3 text-sm font-semibold text-emerald-600 dark:text-emerald-300">{result}</p> : null}

        {preview ? (
          <div className="mt-5 space-y-4">
            <div className="flex flex-wrap items-end gap-3">
              {preview.kind !== "twin_pack" ? (
                <div className="min-w-[220px] flex-1 text-xs font-semibold text-slate-600 dark:text-zinc-300">
                  <span id="ft-import-account-label">Save into account</span>
                  <div className="mt-1">
                    <Select
                      aria-labelledby="ft-import-account-label"
                      value={accountId}
                      onChange={setAccountId}
                      placeholder="Choose an account"
                      options={[
                        ...(data.accounts.length === 0 ? [{ value: "", label: "Auto-create Cash wallet" }] : []),
                        ...data.accounts.map((account) => ({
                          value: account.id,
                          label: account.name,
                          text: account.name,
                          description: `Balance ${formatINR(account.current_balance)}`,
                        })),
                      ]}
                    />
                  </div>
                </div>
              ) : (
                <p className="flex-1 text-sm text-slate-600 dark:text-zinc-300">
                  Twin pack detected — will fill <span className="font-semibold">Goals</span>,{" "}
                  <span className="font-semibold">Assets & Liabilities</span>, and <span className="font-semibold">Budgets</span>.
                </p>
              )}
              <button
                type="button"
                className="inline-flex items-center gap-2 rounded-full bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm disabled:opacity-60"
                disabled={busy === "commit"}
                onClick={() => void handleCommit()}
              >
                {busy === "commit" ? "Saving…" : `Commit ${preview.row_count} rows to twin`}
              </button>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-violet-100 dark:border-white/10">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="bg-violet-50 text-[11px] uppercase tracking-wide text-slate-500 dark:bg-white/5 dark:text-zinc-400">
                  <tr>
                    {preview.kind === "twin_pack" ? (
                      <>
                        <th className="px-4 py-3">Type</th>
                        <th>Name</th>
                        <th className="text-right">Value</th>
                        <th className="pr-4 text-right">Extra / target</th>
                      </>
                    ) : (
                      <>
                        <th className="px-4 py-3">Date</th>
                        <th>Description</th>
                        <th className="text-right">Debit</th>
                        <th className="pr-4 text-right">Credit</th>
                      </>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {sampleRows.map((row, index) => (
                    <tr key={`${row.row_number ?? index}-${row.description}`} className="border-t border-violet-50 dark:border-white/5">
                      {preview.kind === "twin_pack" ? (
                        <>
                          <td className="px-4 py-2.5 font-semibold uppercase tracking-wide text-violet-700 dark:text-violet-300">
                            {row.record_type ?? "—"}
                          </td>
                          <td className="max-w-[320px] truncate text-slate-800 dark:text-zinc-100">{row.name ?? row.description}</td>
                          <td className="text-right tabular-nums text-slate-700 dark:text-zinc-200">
                            {row.value ? formatINR(row.value) : "—"}
                          </td>
                          <td className="pr-4 text-right tabular-nums text-slate-500 dark:text-zinc-400">
                            {row.extra ? formatINR(row.extra) : row.category_or_type || "—"}
                          </td>
                        </>
                      ) : (
                        <>
                          <td className="px-4 py-2.5 tabular-nums text-slate-600 dark:text-zinc-300">{row.date ?? "—"}</td>
                          <td className="max-w-[320px] truncate text-slate-800 dark:text-zinc-100">{row.description}</td>
                          <td className="text-right tabular-nums text-rose-600 dark:text-rose-300">
                            {Number(row.debit) ? formatINR(row.debit) : "—"}
                          </td>
                          <td className="pr-4 text-right tabular-nums text-emerald-600 dark:text-emerald-300">
                            {Number(row.credit) ? formatINR(row.credit) : "—"}
                          </td>
                        </>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pager pagination={previewPage} label={`rows from ${preview.filename ?? "this file"}${preview.kind === "twin_pack" ? " (twin pack)" : ""}`} pageSizes={[10, 25, 50]} className="pt-0" />
            <p className="text-xs text-slate-500 dark:text-zinc-400">Page through every row before you commit. Nothing is saved until you click Commit.</p>
          </div>
        ) : null}
      </section>

      <div className="grid items-stretch gap-3 xl:grid-cols-[minmax(0,1fr)_300px]">
        <section className="ft-card overflow-hidden">
          <div className="border-b border-violet-50 px-5 py-4 dark:border-white/5">
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-zinc-50">Accounts ready for statements</h2>
          </div>
          <ul className="divide-y divide-violet-50 dark:divide-white/5">
            {data.accounts.map((account) => (
              <li key={account.id} className="flex items-center justify-between gap-3 px-5 py-3">
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-semibold text-slate-800 dark:text-zinc-100">{account.name}</p>
                  <p className="text-[10px] uppercase tracking-wide text-slate-400 dark:text-zinc-500">
                    {account.institution ?? "Institution n/a"} · {account.account_type}
                  </p>
                </div>
                <span className={`shrink-0 text-[13px] font-extrabold tabular-nums ${moneyToneClass(account.current_balance)}`}>
                  {formatINR(account.current_balance)}
                </span>
              </li>
            ))}
            {data.accounts.length === 0 ? (
              <li className="px-5 py-6 text-sm text-slate-500 dark:text-zinc-400">No accounts yet — commit will create a Cash wallet.</li>
            ) : null}
          </ul>
        </section>
        <SectionAside
          title="Import safety"
          body="CSV only. Passwords and OTPs are never requested. Duplicate date+description+amount rows are skipped on commit."
          points={[
            "Use fintwin-full-demo-statement.csv for all-page card coverage.",
            "Import maps merchants/categories and can add bills + healthcare anomaly.",
            `${data.recent_transactions.length} recent twin rows already exist.`,
          ]}
        />
      </div>
    </div>
  );
}
