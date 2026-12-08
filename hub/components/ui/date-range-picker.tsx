"use client";

import { ChevronDown, ChevronLeft, ChevronRight, CalendarRange } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/cn";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

type Range = { start: string; end: string };

function useCompactDatePicker() {
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 680px)");
    const sync = () => {
      setCompact(mq.matches || document.documentElement.hasAttribute("data-mobile"));
    };
    sync();
    mq.addEventListener("change", sync);
    window.addEventListener("resize", sync);
    return () => {
      mq.removeEventListener("change", sync);
      window.removeEventListener("resize", sync);
    };
  }, []);
  return compact;
}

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
  const compact = useCompactDatePicker();
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [draftStart, setDraftStart] = useState(applied.start);
  const [draftEnd, setDraftEnd] = useState(applied.end);
  const [active, setActive] = useState<"start" | "end">("start");
  const [view, setView] = useState(() => monthOf(applied.start));

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    if (compact) document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, compact]);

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

  function close() {
    setOpen(false);
  }

  function submit() {
    if (!draftStart || !draftEnd) return;
    onSubmit({ start: draftStart, end: draftEnd });
    setOpen(false);
  }

  const ready = Boolean(draftStart && draftEnd);
  const days = buildMonth(view);
  const previewEnd = draftEnd;

  const body = (
    <PickerBody
      titleId={titleId}
      view={view}
      days={days}
      draftStart={draftStart}
      previewEnd={previewEnd}
      active={active}
      ready={ready}
      onPrev={() => setView(addMonths(view, -1))}
      onNext={() => setView(addMonths(view, 1))}
      onPick={pick}
      onActive={setActive}
      onCancel={close}
      onSubmit={submit}
    />
  );

  const desktopPopover =
    open && !compact ? (
      <>
        <button type="button" className="fixed inset-0 z-40 cursor-default" aria-label="Close date range" onClick={close} />
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          className="absolute right-0 top-[calc(100%+12px)] z-50 w-[min(18.5rem,calc(100vw-2rem))] rounded-3xl bg-white p-3.5 shadow-[0_18px_40px_rgba(76,29,149,0.16)] ring-1 ring-violet-100 dark:bg-[#111113] dark:ring-white/10"
        >
          <svg
            aria-hidden
            viewBox="0 0 32 14"
            className="pointer-events-none absolute right-6 top-0 h-3.5 w-8 -translate-y-[12px]"
          >
            <path d="M1.5 14 L16 1.75 L30.5 14" fill="white" stroke="#ddd6fe" strokeWidth="1.5" strokeLinejoin="round" />
            <path d="M5 14.4 H27" stroke="white" strokeWidth="3" />
          </svg>
          <div className="relative">{body}</div>
        </div>
      </>
    ) : null;

  const mobileSheet =
    open && compact && mounted
      ? createPortal(
          <div className="ft-date-picker-mobile">
            <button
              type="button"
              className="ft-date-picker-scrim fixed inset-0 z-[80] cursor-default bg-slate-900/40 dark:bg-black/60"
              aria-label="Close date range"
              onClick={close}
            />
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby={titleId}
              className="ft-date-picker-sheet fixed inset-x-0 bottom-0 z-[90] max-h-[min(92dvh,40rem)] overflow-y-auto rounded-t-[1.75rem] bg-white px-4 pb-[max(1.1rem,env(safe-area-inset-bottom))] pt-3 shadow-[0_-18px_40px_rgba(76,29,149,0.18)] ring-1 ring-violet-100 dark:bg-[#111113] dark:ring-white/10"
            >
              <div className="mx-auto mb-3 h-1.5 w-11 rounded-full bg-violet-200 dark:bg-white/15" />
              {body}
            </div>
          </div>,
          document.body,
        )
      : null;

  return (
    <div className="ft-date-picker relative">
      <button
        type="button"
        onClick={openPicker}
        className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold text-slate-800 ring-1 ring-violet-100 transition hover:ring-violet-300 dark:bg-[#111113] dark:text-zinc-100 dark:ring-white/10"
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <CalendarRange className="h-4 w-4 text-violet-600 dark:text-violet-400" />
        {label}
        {busy ? <span className="text-xs font-medium text-violet-500">Updating</span> : null}
        {chevron ? <ChevronDown className="h-4 w-4 text-slate-400 dark:text-zinc-500" /> : null}
      </button>
      {desktopPopover}
      {mobileSheet}
    </div>
  );
}

function PickerBody({
  titleId,
  view,
  days,
  draftStart,
  previewEnd,
  active,
  ready,
  onPrev,
  onNext,
  onPick,
  onActive,
  onCancel,
  onSubmit,
}: {
  titleId: string;
  view: Date;
  days: { date: Date; inMonth: boolean }[];
  draftStart: string;
  previewEnd: string;
  active: "start" | "end";
  ready: boolean;
  onPrev: () => void;
  onNext: () => void;
  onPick: (iso: string) => void;
  onActive: (value: "start" | "end") => void;
  onCancel: () => void;
  onSubmit: () => void;
}) {
  return (
    <>
      <div className="flex items-center justify-between">
        <button
          type="button"
          className="inline-flex h-8 w-8 items-center justify-center rounded-full text-slate-500 ring-1 ring-violet-100 hover:bg-violet-50 hover:text-violet-700 dark:text-zinc-400 dark:ring-white/10 dark:hover:bg-white/5 dark:hover:text-violet-300"
          aria-label="Previous month"
          onClick={onPrev}
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <p id={titleId} className="text-xs font-extrabold tracking-[0.14em] text-slate-800 dark:text-zinc-100">
          {view.toLocaleDateString("en-US", { month: "long", year: "numeric" }).toUpperCase()}
        </p>
        <button
          type="button"
          className="inline-flex h-8 w-8 items-center justify-center rounded-full text-slate-500 ring-1 ring-violet-100 hover:bg-violet-50 hover:text-violet-700 dark:text-zinc-400 dark:ring-white/10 dark:hover:bg-white/5 dark:hover:text-violet-300"
          aria-label="Next month"
          onClick={onNext}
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
              key={`${iso}-${index}`}
              type="button"
              onClick={() => onPick(iso)}
              aria-label={day.date.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}
              aria-pressed={isStart || isEnd}
              className="relative flex h-9 items-center justify-center"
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
                  "relative z-10 inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold",
                  day.inMonth ? "text-slate-700 dark:text-zinc-200" : "text-slate-300 dark:text-zinc-600",
                  (isStart || isEnd) && "bg-violet-600 text-white shadow-sm",
                  !isStart && !isEnd && day.inMonth && "hover:bg-violet-50 dark:hover:bg-white/5",
                )}
              >
                {day.date.getDate()}
              </span>
            </button>
          );
        })}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <DateField label="From" value={draftStart} active={active === "start"} onClick={() => onActive("start")} />
        <DateField label="To" value={previewEnd} active={active === "end"} onClick={() => onActive("end")} />
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-full bg-slate-100 px-3 py-2.5 text-xs font-semibold text-slate-500 hover:bg-slate-200 dark:bg-white/5 dark:text-zinc-400 dark:hover:bg-white/10"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={!ready}
          onClick={onSubmit}
          className="rounded-full bg-violet-600 px-3 py-2.5 text-xs font-semibold text-white hover:bg-violet-700 disabled:cursor-not-allowed disabled:bg-violet-200"
        >
          Submit
        </button>
      </div>
    </>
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
        active
          ? "bg-violet-50 ring-violet-300 dark:bg-violet-500/15 dark:ring-violet-400/40"
          : "bg-slate-50 ring-transparent hover:ring-violet-100 dark:bg-white/5 dark:hover:ring-white/10",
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
