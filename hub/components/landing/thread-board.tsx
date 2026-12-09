"use client";

import { useQuery } from "@tanstack/react-query";
import {
  AtSign,
  Image as ImageIcon,
  LayoutGrid,
  Mic,
  MoreHorizontal,
  Paperclip,
  Plus,
  Send,
  Smile,
  Sparkles,
} from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type ReactNode, type RefObject } from "react";
import householdThread from "@/lib/data/household-thread.json";
import { replyTo, type ThreadDataset, type ThreadEntry } from "@/lib/household-thread";
import { MathUtils, Matrix4, Vector3 } from "three";
import { api, type ForecastResponse, type HouseholdResponse, type OverviewResponse } from "@/lib/api";
import { formatINR } from "@/lib/money";

type Column = {
  key: string;
  title: string;
  status: "todo" | "progress" | "done";
  cards: { key: string; label: string; title: string; visual: ReactNode }[];
};

const AVATARS: [string, string][] = [
  ["priya", "/audience/freelancer.webp"],
  ["arjun", "/audience/professional.webp"],
  ["amal", "/audience/student.webp"],
];

function avatarFor(name: string) {
  const lower = name.toLowerCase();
  return AVATARS.find(([needle]) => lower.includes(needle))?.[1] ?? "/audience/family.webp";
}

export function ThreadBoard() {
  useQuery({ queryKey: ["seed"], queryFn: () => api.seed(), staleTime: Infinity });
  const overview = useQuery({ queryKey: ["overview", "auto"], queryFn: () => api.overview("auto") });
  const forecasts = useQuery({ queryKey: ["forecasts"], queryFn: () => api.forecasts() });
  const household = useQuery({ queryKey: ["household"], queryFn: () => api.household() });
  const data = overview.data;
  const forecast = forecasts.data;
  const home = household.data;
  const columns = buildColumns(data, forecast, home);
  const messages = buildMessages(data, home);
  const columnTrackRef = useRef<HTMLDivElement>(null);
  const columnRowRef = useRef<HTMLDivElement>(null);
  useThreeRowSlide(columnTrackRef, columnRowRef);

  return (
    <div className="relative mb-12">
      <div className="mb-8 text-center">
        <h2 className="text-4xl font-extrabold text-slate-900 dark:text-zinc-50">
          Understand, forecast, and <span className="text-violet-600 dark:text-violet-400">simulate</span>
        </h2>
        <p className="mx-auto mt-3 max-w-2xl text-slate-500 dark:text-zinc-400">
          The spending chart, cash flow, health score, forecast, and household goals — the same visuals as those pages.
        </p>
      </div>
      <div id="money-board">
        <div className="ft-board-desktop hidden items-start gap-3 lg:grid lg:grid-cols-[340px_minmax(0,1fr)] xl:grid-cols-[392px_minmax(0,1fr)]">
          <Thread className="h-[500px]" messages={messages} title={home?.household?.name ?? "Household"} />
          <Board columns={columns} />
        </div>

        <div className="ft-board-mobile lg:hidden">
          <Thread className="h-[480px]" messages={messages} title={home?.household?.name ?? "Household"} />
          <div ref={columnTrackRef} className="mt-4">
            <div ref={columnRowRef} className="ft-board-columns -mx-2 flex gap-3 overflow-x-auto px-2 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {columns.map((column) => (
                <div key={column.key} className="w-[280px] shrink-0">
                  <ColumnView column={column} />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function buildMessages(data: OverviewResponse | undefined, home: HouseholdResponse | undefined) {
  const members = home?.members ?? [];
  const insights = data?.insights ?? [];
  const top = data?.spending_by_category?.[0];
  const goal = home?.goals?.[0] ?? data?.goals?.[0];
  const bodies = [
    insights[0] ? `${insights[0].title}. ${insights[0].body}` : data ? `Expenses this period are ${formatINR(data.kpis.expenses)}.` : "Loading your financial twin…",
    top ? `${top.name} is ${top.share}% of spend, ${formatINR(top.amount)}.` : "Spending by category is on Finances.",
    goal ? `${goal.name} is ${goal.progress}% of the way there.` : "Shared goals are on Household.",
  ];
  if (members.length === 0) {
    return [{ name: "Household", time: "", avatar: "/audience/family.webp", body: bodies[0] }];
  }
  return members.slice(0, 3).map((member, index) => ({
    name: member.name,
    time: member.role,
    avatar: avatarFor(member.name),
    body: bodies[index] ?? bodies[0],
  }));
}

function buildColumns(
  data: OverviewResponse | undefined,
  forecast: ForecastResponse | undefined,
  home: HouseholdResponse | undefined,
): Column[] {
  const spend = data?.spending_by_category ?? [];
  const goal = home?.goals?.[0] ?? data?.goals?.[0];
  const members = home?.members ?? [];

  return [
    {
      key: "understand",
      title: "Overview",
      status: "todo",
      cards: [
        {
          key: "spend",
          label: "Finances",
          title: "Spending by Category",
          visual: <SpendImage slices={spend} total={data?.kpis.expenses} />,
        },
        {
          key: "cash",
          label: "Overview",
          title: "Cash Flow Trend",
          visual: <BarsImage points={data?.cashflow_trend ?? []} />,
        },
        {
          key: "health",
          label: "Overview",
          title: "Financial Health",
          visual: <RingImage score={data?.health.score} label={data?.health.label} flags={data?.health.flags ?? []} />,
        },
      ],
    },
    {
      key: "forecast",
      title: "Runway",
      status: "progress",
      cards: [
        {
          key: "projection",
          label: "Simulations",
          title: "Cash Flow Projection",
          visual: <LineImage points={forecast?.projection ?? []} />,
        },
        {
          key: "runway",
          label: "Simulations",
          title: "Financial Runway",
          visual: (
            <div className="mt-1">
              <p className="text-2xl font-extrabold leading-none text-violet-700 dark:text-violet-300">{forecast?.runway_months ?? "—"}</p>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-zinc-400">months of essential expenses</p>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400">Essential {formatINR(forecast?.essential_monthly)} / month</p>
            </div>
          ),
        },
        {
          key: "cash-now",
          label: "Simulations",
          title: "Available Cash",
          visual: (
            <dl className="mt-1.5 space-y-1 text-[12px]">
              <Row label="Available" value={formatINR(forecast?.available_cash)} />
              <Row label="Inflow" value={formatINR(forecast?.monthly_inflow)} />
              <Row label="Outflow" value={formatINR(forecast?.monthly_outflow)} />
            </dl>
          ),
        },
      ],
    },
    {
      key: "simulate",
      title: "Household",
      status: "done",
      cards: [
        {
          key: "goal",
          label: "Household",
          title: goal?.name ?? "Shared goal",
          visual: (
            <div className="mt-1.5">
              <div className="flex justify-between text-[11px] text-slate-500 dark:text-zinc-400">
                <span>{goal ? formatINR("current" in goal ? goal.current : goal.current_amount) : "—"}</span>
                <span>{goal ? `${goal.progress}%` : ""}</span>
              </div>
              <div className="mt-1 h-2 rounded-full bg-violet-100 dark:bg-violet-500/15">
                <div className="h-2 rounded-full bg-violet-600" style={{ width: `${Math.min(goal?.progress ?? 0, 100)}%` }} />
              </div>
            </div>
          ),
        },
        {
          key: "members",
          label: "Household",
          title: "Family Members",
          visual: (
            <ul className="mt-1.5 space-y-1">
              {members.slice(0, 3).map((member) => (
                <li key={member.id} className="flex items-center gap-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={avatarFor(member.name)} alt="" className="h-6 w-6 rounded-full object-cover" />
                  <span className="min-w-0">
                    <span className="block truncate text-[12px] font-semibold text-slate-800 dark:text-zinc-100">{member.name}</span>
                    <span className="block truncate text-[10px] text-slate-400 dark:text-zinc-500">{member.relationship}</span>
                  </span>
                </li>
              ))}
            </ul>
          ),
        },
        {
          key: "insight",
          label: "Intelligence",
          title: data?.insights[0]?.title ?? "AI Insight",
          visual: <p className="mt-1 text-[12px] leading-5 text-slate-500 dark:text-zinc-400">{data?.insights[0]?.body ?? "Insights load from your twin."}</p>,
        },
      ],
    },
  ];
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <dt className="text-slate-500 dark:text-zinc-400">{label}</dt>
      <dd className="font-semibold text-slate-800 dark:text-zinc-100">{value}</dd>
    </div>
  );
}

function Board({ columns }: { columns: Column[] }) {
  return (
    <div className="grid min-w-0 grid-cols-3 items-start gap-3">
      {columns.map((column) => (
        <div key={column.key} className="min-w-0 flex-1">
          <ColumnView column={column} />
        </div>
      ))}
    </div>
  );
}

function ColumnView({ column }: { column: Column }) {
  return (
    <div>
      <div className="mb-2 flex items-center gap-2 px-1 text-[13px] font-semibold text-slate-700 dark:text-zinc-200">
        <Plus className="h-3.5 w-3.5 text-slate-400 dark:text-zinc-500" />
        <StatusMark status={column.status} count={column.cards.length} />
        <span>{column.title}</span>
        <MoreHorizontal className="ml-auto h-4 w-4 text-slate-300" />
      </div>
      <div className="space-y-2">
        {column.cards.map((card) => (
          <div
            key={card.key}
            className="rounded-xl border border-violet-100 dark:border-white/10 bg-white dark:bg-[#111113] px-3 py-2 shadow-[0_8px_22px_rgba(109,40,217,0.06)]"
          >
            <p className="text-[11px] font-medium text-slate-400 dark:text-zinc-500">{card.label}</p>
            <p className="mt-0.5 text-[13px] font-semibold leading-snug text-slate-800 dark:text-zinc-100">{card.title}</p>
            {card.visual}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Phones and small tablets only (690px wide and below). */
const ROW_SLIDE_QUERY = "(max-width: 690px)";
const ROW_PIN_GAP_PX = 12; // space between the top bar and the pinned row

/**
 * Pinned horizontal slide for the board's column row on narrow screens, driven
 * by Three.js. The row first scrolls up like normal content. Once it reaches
 * the top (just under the header) it stays there, and further scrolling moves
 * the columns straight to the left (Overview, then Runway, then Household), one
 * pixel per pixel scrolled. Each column spans the row's full width. When Household is fully in view the row scrolls on
 * with the page. Wider screens and reduced-motion users get the normal,
 * swipeable row.
 */
function useThreeRowSlide(trackRef: RefObject<HTMLElement | null>, rowRef: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const track = trackRef.current;
    const row = rowRef.current;
    if (!track || !row) return;
    const narrow = window.matchMedia(ROW_SLIDE_QUERY);
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");

    const matrix = new Matrix4();
    const offset = new Vector3();
    let distance = 0; // how far the row slides in total, in px
    let frame = 0;
    let running = false;

    const columns = () => Array.from(row.children) as HTMLElement[];

    // Where the row pins: just under the header when the header stays on screen.
    const pinTop = () => {
      const header = document.querySelector("header");
      if (!header) return ROW_PIN_GAP_PX;
      const fixed = /^(sticky|fixed)$/.test(getComputedStyle(header).position);
      return (fixed ? header.getBoundingClientRect().height : 0) + ROW_PIN_GAP_PX;
    };

    // Size the track so the pinned row has exactly enough scroll to slide.
    const measure = () => {
      const list = columns();
      const lastColumn = list[list.length - 1];
      const padding = parseFloat(getComputedStyle(row).paddingRight) || 0;
      distance = lastColumn ? Math.max(0, lastColumn.offsetLeft + lastColumn.offsetWidth + padding - row.clientWidth) : 0;
      track.style.height = `${row.offsetHeight + distance}px`;
      row.style.top = `${pinTop()}px`;
    };

    const tick = () => {
      frame = 0;
      const scrolled = pinTop() - track.getBoundingClientRect().top;
      const shift = MathUtils.clamp(scrolled, 0, distance);
      // A straight move to the left: translation only, no turn or depth.
      matrix.makeTranslation(offset.set(-shift, 0, 0));
      const transform = shift > 0 ? `matrix3d(${matrix.elements.join(",")})` : "";
      for (const column of columns()) column.style.transform = transform;
    };

    function schedule() {
      if (running && !frame) frame = window.requestAnimationFrame(tick);
    }

    const resized = new ResizeObserver(() => {
      if (!running) return;
      measure();
      schedule();
    });

    const clear = () => {
      track.style.height = "";
      row.style.position = "";
      row.style.top = "";
      row.style.removeProperty("overflow-x");
      row.style.removeProperty("margin-inline");
      row.style.removeProperty("padding-inline");
      for (const column of columns()) {
        column.style.transform = "";
        column.style.willChange = "";
        column.style.removeProperty("flex");
        column.style.removeProperty("width");
      }
    };

    const sync = () => {
      const on = narrow.matches && !calm.matches;
      if (on === running) return;
      running = on;
      if (on) {
        row.scrollLeft = 0;
        row.style.position = "sticky";
        // Important: the phone stylesheet forces this row to scroll sideways.
        row.style.setProperty("overflow-x", "hidden", "important");
        // Line the columns up with the chat card above: the same page margin
        // on the left and the right (no edge-to-edge bleed, no side padding).
        row.style.setProperty("margin-inline", "0", "important");
        row.style.setProperty("padding-inline", "0", "important");
        for (const column of columns()) {
          // Each column spans the full width, left edge to right edge.
          // Important: the phone stylesheet fixes columns at 82% width.
          column.style.setProperty("flex", "0 0 100%", "important");
          column.style.setProperty("width", "100%", "important");
          column.style.willChange = "transform";
        }
        measure();
        resized.observe(row);
        schedule();
      } else {
        resized.disconnect();
        if (frame) window.cancelAnimationFrame(frame);
        frame = 0;
        clear();
      }
    };

    sync();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    narrow.addEventListener("change", sync);
    calm.addEventListener("change", sync);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      narrow.removeEventListener("change", sync);
      calm.removeEventListener("change", sync);
      resized.disconnect();
      if (frame) window.cancelAnimationFrame(frame);
      clear();
    };
  }, [trackRef, rowRef]);
}

function StatusMark({ status, count }: { status: Column["status"]; count: number }) {
  const tone =
    status === "progress"
      ? "bg-amber-400 text-amber-950"
      : status === "done"
        ? "bg-violet-600 text-white"
        : "border border-slate-300 text-slate-500";
  return <span className={`grid h-[18px] min-w-[18px] place-items-center rounded-full px-1 text-[10px] font-bold ${tone}`}>{count}</span>;
}

function SpendImage({ slices, total }: { slices: OverviewResponse["spending_by_category"]; total?: string }) {
  const stops = slices
    .map((slice, index) => {
      const start = slices.slice(0, index).reduce((sum, item) => sum + item.share, 0);
      return `${slice.color} ${start}% ${start + slice.share}%`;
    })
    .join(", ");
  return (
    <div className="mt-1.5 flex items-center gap-2.5">
      <div className="relative h-14 w-14 shrink-0">
        <div className="h-full w-full rounded-full" style={{ background: stops ? `conic-gradient(${stops})` : "#ede9fe" }} />
        <div className="absolute inset-[14px] grid place-items-center rounded-full bg-white dark:bg-[#111113]">
          <span className="text-[8px] font-bold text-slate-700 dark:text-zinc-200">{formatINR(total)}</span>
        </div>
      </div>
      <ul className="min-w-0 flex-1 space-y-1">
        {slices.slice(0, 4).map((slice) => (
          <li key={slice.name} className="flex items-center justify-between gap-2 text-[10px] text-slate-500 dark:text-zinc-400">
            <span className="flex min-w-0 items-center gap-1">
              <i className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: slice.color }} />
              <span className="truncate">{slice.name}</span>
            </span>
            <span className="font-semibold text-slate-700 dark:text-zinc-200">{slice.share}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function BarsImage({ points }: { points: OverviewResponse["cashflow_trend"] }) {
  const max = Math.max(...points.flatMap((point) => [Number(point.income), Number(point.expenses)]), 1);
  const rows = points.slice(-5);
  return (
    <div className="mt-2 flex h-11 items-end gap-1.5">
      {rows.map((point) => (
        <div key={point.month} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
          <div className="flex w-full items-end justify-center gap-0.5">
            <span className="w-1.5 rounded-sm bg-emerald-400" style={{ height: `${Math.max(3, (Number(point.income) / max) * 32)}px` }} />
            <span className="w-1.5 rounded-sm bg-violet-300" style={{ height: `${Math.max(3, (Number(point.expenses) / max) * 32)}px` }} />
          </div>
          <span className="text-[9px] text-slate-400 dark:text-zinc-500">{point.month.slice(0, 3)}</span>
        </div>
      ))}
    </div>
  );
}

function RingImage({ score, label, flags }: { score?: number; label?: string; flags: { label: string; ok: boolean }[] }) {
  const value = score ?? 0;
  const turn = 301 * ((100 - value) / 100);
  return (
    <div className="mt-1.5 flex items-center gap-2.5">
      <svg viewBox="0 0 120 120" className="h-12 w-12 shrink-0">
        <circle cx="60" cy="60" r="48" fill="none" stroke="#ede9fe" strokeWidth="12" />
        <circle cx="60" cy="60" r="48" fill="none" stroke="#22c55e" strokeWidth="12" strokeDasharray="301" strokeDashoffset={turn} strokeLinecap="round" transform="rotate(-90 60 60)" />
        <text x="60" y="56" textAnchor="middle" className="fill-slate-900" fontSize="28" fontWeight="800">
          {score ?? "—"}
        </text>
        <text x="60" y="76" textAnchor="middle" className="fill-emerald-600" fontSize="11" fontWeight="700">
          {label ?? ""}
        </text>
      </svg>
      <ul className="min-w-0 space-y-1">
        {flags.slice(0, 3).map((flag) => (
          <li key={flag.label} className="truncate text-[10px] text-slate-500 dark:text-zinc-400">
            <span className={flag.ok ? "text-emerald-600" : "text-rose-500"}>{flag.ok ? "●" : "!"}</span> {flag.label}
          </li>
        ))}
      </ul>
    </div>
  );
}

function LineImage({ points }: { points: ForecastResponse["projection"] }) {
  const values = points.map((point) => Number(point.balance));
  if (values.length < 2) return <p className="mt-3 text-[11px] text-slate-400 dark:text-zinc-500">Projection loads with Simulations.</p>;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const line = values
    .map((value, index) => {
      const x = (index / (values.length - 1)) * 120;
      const y = 36 - ((value - min) / span) * 30;
      return `${index === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  return (
    <svg viewBox="0 0 120 44" className="mt-1 h-10 w-full">
      <path d={line} fill="none" stroke="#7c3aed" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

const THREAD = householdThread as ThreadDataset;

function Thread({ className = "", messages, title }: { className?: string; messages: { name: string; time: string; avatar: string; body: string }[]; title: string }) {
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(false);
  const [turns, setTurns] = useState<{ id: number; question: string; body: string }[]>([]);
  const [answered, setAnswered] = useState<ReadonlySet<string>>(() => new Set());
  const [suggested, setSuggested] = useState<ThreadEntry | null>(() => THREAD.entries[0] ?? null);
  const listRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  useEffect(() => {
    const list = listRef.current;
    if (!list || turns.length === 0) return;
    list.scrollTop = list.scrollHeight;
  }, [turns, pending]);

  // Answers come from a predefined dataset (the demo household's real figures),
  // so the thread works instantly, signed in or not, with no API call.
  function send(question: string) {
    if (!question || pending) return;
    setDraft("");
    setPending(true);
    const reply = replyTo(question, THREAD, answered);
    const id = Date.now();
    setTurns((current) => [...current, { id, question, body: "" }]);
    setSuggested(null);
    timerRef.current = window.setTimeout(() => {
      setTurns((current) => current.map((turn) => (turn.id === id ? { ...turn, body: reply.answer } : turn)));
      if (reply.entry) setAnswered((current) => new Set(current).add(reply.entry!.id));
      setSuggested(reply.next);
      setPending(false);
    }, 550);
  }

  function ask(event: FormEvent) {
    event.preventDefault();
    send(draft.trim());
  }

  return (
    <div
      className={`flex flex-col overflow-hidden rounded-[22px] border border-violet-100 bg-white text-slate-800 shadow-[0_28px_70px_rgba(76,29,149,0.12)] ring-1 ring-violet-100/80 dark:border-white/10 dark:bg-[#111113] dark:text-zinc-100 dark:shadow-[0_28px_70px_rgba(0,0,0,0.45)] dark:ring-white/5 ${className}`}
    >
      <div className="flex items-center gap-2 border-b border-violet-50 px-4 py-2.5 dark:border-white/8">
        <LayoutGrid className="h-4 w-4 text-slate-400 dark:text-zinc-400" />
        <p className="text-[14px] font-semibold text-slate-900 dark:text-zinc-100">
          {title} <span className="font-medium text-slate-400 dark:text-zinc-500">#finances</span>
        </p>
        <MoreHorizontal className="ml-auto h-4 w-4 text-slate-400 dark:text-zinc-500" />
      </div>

      <div ref={listRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {messages.map((message) => (
          <div key={message.name} className="flex gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={message.avatar} alt="" className="mt-0.5 h-7 w-7 shrink-0 rounded-full object-cover ring-1 ring-violet-100 dark:ring-white/10" />
            <div className="min-w-0">
              <p className="text-[13px] leading-none">
                <span className="font-semibold text-slate-900 dark:text-zinc-100">{message.name}</span>
                {message.time ? <span className="ml-2 text-[11px] font-medium text-slate-400 dark:text-zinc-500">{message.time}</span> : null}
              </p>
              <p className="mt-1.5 text-[13px] leading-5 text-slate-600 dark:text-zinc-300">{message.body}</p>
            </div>
          </div>
        ))}
        {turns.map((turn) => (
          <div key={turn.id} className="space-y-4">
            <div className="flex gap-2.5">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-violet-100 text-[11px] font-bold text-violet-700 dark:bg-zinc-700 dark:text-zinc-100">Y</span>
              <div className="min-w-0">
                <p className="text-[13px] font-semibold leading-none text-slate-900 dark:text-zinc-100">You</p>
                <p className="mt-1.5 text-[13px] leading-5 text-slate-600 dark:text-zinc-300">{turn.question}</p>
              </div>
            </div>
            <div className="flex gap-2.5">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-violet-600 text-white">
                <Sparkles className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0">
                <p className="text-[13px] font-semibold leading-none text-violet-700 dark:text-violet-300">FinTwin</p>
                <p className="mt-1.5 text-[13px] leading-5 text-slate-600 dark:text-zinc-300" aria-live="polite">
                  {turn.body || "Checking your twin…"}
                </p>
              </div>
            </div>
          </div>
        ))}
        {suggested && !pending ? (
          <div className="flex gap-2.5">
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-violet-600 text-white">
              <Sparkles className="h-3.5 w-3.5" />
            </span>
            <div className="min-w-0">
              <p className="text-[13px] font-semibold leading-none text-violet-700 dark:text-violet-300">FinTwin</p>
              <p className="mt-1.5 text-[13px] leading-5 text-slate-600 dark:text-zinc-300">
                {turns.length ? "Next, you could ask:" : "Try asking:"}
              </p>
              <button
                type="button"
                onClick={() => send(suggested.question)}
                className="mt-1.5 rounded-full border border-violet-200 bg-violet-50 px-3 py-1 text-left text-[12px] font-semibold text-violet-700 transition hover:bg-violet-100 focus-visible:outline-2 focus-visible:outline-violet-500 dark:border-violet-400/30 dark:bg-violet-500/10 dark:text-violet-200 dark:hover:bg-violet-500/20"
              >
                {suggested.question}
              </button>
            </div>
          </div>
        ) : null}
      </div>

      <form className="px-3 pb-2.5" onSubmit={ask}>
        <div className="rounded-2xl border border-violet-100 bg-violet-50/60 px-3.5 py-2.5 dark:border-white/10 dark:bg-[#0c0c0e]">
          <label className="flex items-center gap-1.5 text-[13px]">
            <span className="shrink-0 font-semibold text-violet-600 dark:text-violet-400">@FinTwin</span>
            <input
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Ask about this month"
              aria-label="Ask FinTwin in the household thread"
              className="min-w-0 flex-1 bg-transparent text-slate-800 outline-none placeholder:text-slate-400 dark:text-zinc-200 dark:placeholder:text-zinc-500"
            />
          </label>
          <div className="mt-2 flex items-center gap-3 text-slate-400 dark:text-zinc-500">
            <Plus className="h-4 w-4" />
            <span className="text-[13px] font-semibold tracking-tight">Aa</span>
            <Smile className="h-4 w-4" />
            <AtSign className="h-4 w-4" />
            <ImageIcon className="h-4 w-4" />
            <Mic className="h-4 w-4" />
            <Paperclip className="h-4 w-4" />
            <button type="submit" className="ml-auto inline-flex items-center rounded-full bg-violet-600 px-3 py-1.5 text-white shadow-sm" aria-label="Send question">
              <Send className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
