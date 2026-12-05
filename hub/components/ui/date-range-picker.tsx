"use client";

import { ChevronDown, ChevronLeft, ChevronRight, CalendarRange } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { cn } from "@/lib/cn";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

type Range = { start: string; end: string };

export function DateRangePicker({
  label,
  applied,
  busy = false,
  chevron = false,
  onSubmit,
}: {
  label: string;
  applied: Range;
  busy?: boolean;
  chevron?: boolean;
  onSubmit: (range: Range) => void;
}) {
  const titleId = useId();
  const [open, setOpen] = useState(false);
  const [draftStart, setDraftStart] = useState(applied.start);
  const [draftEnd, setDraftEnd] = useState(applied.end);
  const [active, setActive] = useState<"start" | "end">("start");
  const [view, setView] = useState(() => monthOf(applied.start));

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  function openPicker() {
    setDraftStart(applied.start);
    setDraftEnd(applied.end);
    setActive("start");
    setView(monthOf(applied.start));
    setOpen(true);
  }

  function pick(iso: string) {
    if (active === "start") {
      setDraftStart(iso);
      setDraftEnd("");
      setActive("end");
      setView(monthOf(iso));
      return;
    }
    if (!draftStart || iso < draftStart) {
      setDraftStart(iso);
      setDraftEnd("");
      setActive("end");
      setView(monthOf(iso));
      return;
    }
    setDraftEnd(iso);
    setView(monthOf(iso));
  }

  const ready = Boolean(draftStart && draftEnd);
  const days = buildMonth(view);
  const previewEnd = draftEnd;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={openPicker}
        className="inline-flex items-center gap-2 rounded-full bg-white dark:bg-[#111113] px-4 py-2 text-sm font-semibold text-slate-800 dark:text-zinc-100 ring-1 ring-violet-100 dark:ring-white/10 transition hover:ring-violet-300"
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <CalendarRange className="h-4 w-4 text-violet-600 dark:text-violet-400" />
        {label}
        {busy ? <span className="text-xs font-medium text-violet-500">Updating</span> : null}
        {chevron ? <ChevronDown className="h-4 w-4 text-slate-400 dark:text-zinc-500" /> : null}
      </button>
      {open ? (
        <>
          <button type="button" className="fixed inset-0 z-40 cursor-default" aria-label="Close date range" onClick={() => setOpen(false)} />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            className="absolute right-0 top-[calc(100%+12px)] z-50 w-[min(18.5rem,calc(100vw-2rem))] rounded-3xl bg-white dark:bg-[#111113] p-3.5 shadow-[0_18px_40px_rgba(76,29,149,0.16)] ring-1 ring-violet-100 dark:ring-white/10"
          >
            <svg
              aria-hidden
              viewBox="0 0 32 14"
              className="pointer-events-none absolute right-6 top-0 h-3.5 w-8 -translate-y-[12px]"
            >
              <path d="M1.5 14 L16 1.75 L30.5 14" fill="white" stroke="#ddd6fe" strokeWidth="1.5" strokeLinejoin="round" />
              <path d="M5 14.4 H27" stroke="white" strokeWidth="3" />
            </svg>
            <div className="relative">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  className="grid h-7 w-7 place-items-center rounded-full text-slate-500 dark:text-zinc-400 ring-1 ring-violet-100 dark:ring-white/10 hover:bg-violet-50 dark:hover:bg-white/5 hover:text-violet-700 dark:hover:text-violet-300"
                  aria-label="Previous month"
                  onClick={() => setView(addMonths(view, -1))}
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <p id={titleId} className="text-xs font-extrabold tracking-[0.14em] text-slate-800 dark:text-zinc-100">
                  {view.toLocaleDateString("en-US", { month: "long", year: "numeric" }).toUpperCase()}
                </p>
                <button
                  type="button"
                  className="grid h-7 w-7 place-items-center rounded-full text-slate-500 dark:text-zinc-400 ring-1 ring-violet-100 dark:ring-white/10 hover:bg-violet-50 dark:hover:bg-white/5 hover:text-violet-700 dark:hover:text-violet-300"
                  aria-label="Next month"
                  onClick={() => setView(addMonths(view, 1))}
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-3 grid grid-cols-7 text-center text-[10px] font-bold tracking-wide text-slate-400 dark:text-zinc-500">
                {WEEKDAYS.map((day) => (
                  <span key={day} className={cn("py-1", day === "Sun" && "text-rose-400")}>
                    {day.toUpperCase()}
                  </span>
                ))}
              </div>
              <div className="mt-1 grid grid-cols-7">
                {days.map((day, index) => {
                  const iso = toISO(day.date);
                  const isStart = iso === draftStart;
                  const isEnd = Boolean(previewEnd) && iso === previewEnd;
                  const inRange = Boolean(draftStart && previewEnd && iso >= draftStart && iso <= previewEnd);
                  const col = index % 7;
                  const roundLeft = isStart || col === 0;
                  const roundRight = isEnd || col === 6;
                  return (
                    <button
                      key={iso}
                      type="button"
                      onClick={() => pick(iso)}
                      aria-label={day.date.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}
                      aria-pressed={isStart || isEnd}
                      className="relative flex h-8 items-center justify-center"
                    >
                      {inRange && !(isStart && isEnd) ? (
                        <span
                          className={cn(
                            "absolute inset-y-1 bg-violet-100 dark:bg-violet-500/15",
                            roundLeft ? "left-1 rounded-l-full" : "left-0",
                            roundRight ? "right-1 rounded-r-full" : "right-0",
                          )}
                        />
                      ) : null}
                      <span
                        className={cn(
                          "relative z-10 grid h-6 w-6 place-items-center rounded-full text-xs font-semibold",
                          day.inMonth ? "text-slate-700" : "text-slate-300",
                          (isStart || isEnd) && "bg-violet-600 text-white shadow-sm",
                          !isStart && !isEnd && day.inMonth && "hover:bg-violet-50",
                        )}
                      >
                        {day.date.getDate()}
                      </span>
                    </button>
                  );
                })}
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <DateField label="From" value={draftStart} active={active === "start"} onClick={() => setActive("start")} />
                <DateField label="To" value={draftEnd} active={active === "end"} onClick={() => setActive("end")} />
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="rounded-full bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-500 hover:bg-slate-200 dark:bg-white/5 dark:text-zinc-400 dark:hover:bg-white/10"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!ready}
                  onClick={() => {
                    if (!draftStart || !draftEnd) return;
                    onSubmit({ start: draftStart, end: draftEnd });
                    setOpen(false);
                  }}
                  className="rounded-full bg-violet-600 px-3 py-2 text-xs font-semibold text-white hover:bg-violet-700 disabled:cursor-not-allowed disabled:bg-violet-200"
                >
                  Submit
                </button>
              </div>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}

function DateField({
  label,
  value,
  active,
  onClick,
}: {
  label: string;
  value: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "rounded-xl px-2.5 py-1.5 text-left ring-1 transition",
        active ? "bg-violet-50 ring-violet-300" : "bg-slate-50 ring-transparent hover:ring-violet-100",
      )}
    >
      <span className="block text-[11px] font-semibold text-slate-400 dark:text-zinc-500">{label}</span>
      <span className="mt-0.5 block text-xs font-bold text-slate-800 dark:text-zinc-100">{value ? formatPretty(value) : "Select"}</span>
    </button>
  );
}

function buildMonth(view: Date) {
  const year = view.getFullYear();
  const month = view.getMonth();
  const first = new Date(year, month, 1);
  const offset = (first.getDay() + 6) % 7;
  const gridStart = new Date(year, month, 1 - offset);
  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(gridStart);
    date.setDate(gridStart.getDate() + index);
    return { date, inMonth: date.getMonth() === month };
  });
}

function monthOf(iso: string) {
  const [year, month] = iso.split("-").map(Number);
  return new Date(year, (month || 1) - 1, 1);
}

function addMonths(value: Date, amount: number) {
  return new Date(value.getFullYear(), value.getMonth() + amount, 1);
}

function toISO(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function formatPretty(iso: string) {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
