"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowLeft,
  Bug,
  CheckCircle2,
  CircleHelp,
  CreditCard,
  Database,
  Inbox,
  Lightbulb,
  Loader2,
  MessageSquareHeart,
  Search,
  Send,
  ShieldCheck,
  Star,
  UserRound,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type FormEvent, type ReactNode } from "react";
import {
  feedbackApi,
  type FeedbackCategory,
  type FeedbackPriority,
  type FeedbackStatus,
  type FeedbackSummary,
  type FeedbackThread,
} from "@/lib/api";
import { cn } from "@/lib/cn";
import { Pager } from "@/components/ui/pager";
import { Select } from "@/components/ui/select";
import { usePagination } from "@/hooks/use-pagination";

const SUBJECT_MIN = 4;
const SUBJECT_MAX = 140;
const BODY_MIN = 10;
const BODY_MAX = 4000;
const DRAFT_KEY = "fintwin-feedback-draft";

const CATEGORIES: { value: FeedbackCategory; label: string; hint: string; icon: typeof Bug; placeholder: string }[] = [
  { value: "bug", label: "Report a bug", hint: "Something is broken", icon: Bug, placeholder: "What did you do, what did you expect, and what happened instead?" },
  { value: "feature", label: "Feature idea", hint: "Make FinTwin better", icon: Lightbulb, placeholder: "What would you like FinTwin to do, and what problem would it solve for you?" },
  { value: "data", label: "Data issue", hint: "Numbers look wrong", icon: Database, placeholder: "Which figure looks wrong, where did you see it, and what did you expect it to be?" },
  { value: "account", label: "Account & login", hint: "Access or profile", icon: UserRound, placeholder: "Describe the account or sign-in problem. Never share your password." },
  { value: "billing", label: "Billing", hint: "Plans and charges", icon: CreditCard, placeholder: "Tell us about the charge or plan question. Never share full card numbers." },
  { value: "other", label: "Something else", hint: "Anything on your mind", icon: CircleHelp, placeholder: "Tell us what's on your mind." },
];

const PAGES = ["Overview", "Finances", "Intelligence", "Simulations", "Settings", "AI chat", "Sign in / sign up", "Other"];

const PULSE = [
  { value: 1, emoji: "😞", label: "Very unhappy" },
  { value: 2, emoji: "🙁", label: "Unhappy" },
  { value: 3, emoji: "😐", label: "Okay" },
  { value: 4, emoji: "🙂", label: "Happy" },
  { value: 5, emoji: "😍", label: "Love it" },
];

const STATUS_META: Record<FeedbackStatus, { label: string; tone: string }> = {
  open: { label: "Open", tone: "bg-sky-50 text-sky-700 ring-sky-200 dark:bg-sky-500/10 dark:text-sky-300 dark:ring-sky-500/20" },
  in_review: { label: "In review", tone: "bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/20" },
  resolved: { label: "Resolved", tone: "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/20" },
  closed: { label: "Closed", tone: "bg-slate-100 text-slate-600 ring-slate-200 dark:bg-white/5 dark:text-zinc-400 dark:ring-white/10" },
};

const PRIORITY_TONE: Record<FeedbackPriority, string> = {
  low: "text-slate-500 dark:text-zinc-400",
  normal: "text-slate-600 dark:text-zinc-300",
  high: "text-amber-600 dark:text-amber-300",
  urgent: "text-rose-600 dark:text-rose-400",
};

const FLAG_LABEL: Record<string, string> = {
  pii_redacted: "Personal data redacted",
  secret_redacted: "Secret removed",
  abusive_language: "Abusive language",
  all_caps: "All caps",
};

type View = { kind: "new" } | { kind: "list" } | { kind: "thread"; id: string } | { kind: "admin" } | { kind: "admin-thread"; id: string };

const noopSubscribe = () => () => {};

/** True only after hydration, so client-only state (saved drafts) never mismatches SSR. */
function useHydrated() {
  return useSyncExternalStore(noopSubscribe, () => true, () => false);
}

function categoryMeta(value: FeedbackCategory) {
  return CATEGORIES.find((item) => item.value === value) ?? CATEGORIES[CATEGORIES.length - 1];
}

function relativeTime(iso: string) {
  const then = new Date(iso).getTime();
  const seconds = Math.round((Date.now() - then) / 1000);
  if (seconds < 45) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

function fullTime(iso: string) {
  return new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}

function errorText(error: unknown) {
  if (!(error instanceof Error)) return "Something went wrong. Please try again.";
  return error.message.toLowerCase().includes("failed to fetch")
    ? "Can't reach FinTwin right now. Check your connection and try again."
    : error.message;
}

export function FeedbackCenter({ email, isAdmin }: { email?: string; isAdmin: boolean }) {
  const hydrated = useHydrated();
  const [view, setView] = useState<View>({ kind: "new" });
  const [notice, setNotice] = useState<string | null>(null);
  const inbox = useQuery({
    queryKey: ["feedback", "mine"],
    queryFn: feedbackApi.list,
    refetchInterval: 45_000,
    refetchOnWindowFocus: true,
  });
  const unread = inbox.data?.unread ?? 0;
  const total = inbox.data?.items.length ?? 0;

  const tabs: { key: View["kind"]; label: string; short: string; badge?: number; icon: typeof Send }[] = [
    { key: "new", label: "New message", short: "New", icon: Send },
    { key: "list", label: "Your conversations", short: "Conversations", badge: unread || undefined, icon: Inbox },
    ...(isAdmin ? [{ key: "admin" as const, label: "Admin inbox", short: "Admin", icon: ShieldCheck }] : []),
  ];
  const activeTab = view.kind === "thread" ? "list" : view.kind === "admin-thread" ? "admin" : view.kind;

  return (
    <section className="ft-card ft-feedback p-6" aria-labelledby="ft-feedback-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <MessageSquareHeart className="h-4 w-4 text-violet-600 dark:text-violet-400" />
            <h2 id="ft-feedback-title" className="font-bold">
              Feedback &amp; support
            </h2>
          </div>
          <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">
            Talk directly to the FinTwin team — report a bug, suggest a feature, or flag numbers that look off. Replies arrive right here.
          </p>
        </div>
        <p className="ft-feedback-sla inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Usually replies within 1 business day
        </p>
      </div>

      <div role="tablist" aria-label="Feedback sections" className="ft-feedback-tabs mt-4 flex gap-1 rounded-full bg-violet-50 p-1 dark:bg-white/5">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.key}
            onClick={() => {
              setNotice(null);
              setView({ kind: tab.key } as View);
            }}
            className={cn(
              "inline-flex flex-1 items-center justify-center gap-1.5 rounded-full px-3 py-2 text-sm font-semibold transition",
              activeTab === tab.key
                ? "bg-white text-violet-700 shadow-sm dark:bg-zinc-100 dark:text-zinc-900"
                : "text-slate-500 hover:text-violet-700 dark:text-zinc-400 dark:hover:text-violet-300",
            )}
          >
            <tab.icon className="h-3.5 w-3.5 shrink-0" />
            <span className="ft-feedback-tab-label truncate">{tab.label}</span>
            <span className="ft-feedback-tab-short hidden">{tab.short}</span>
            {tab.key === "list" && total ? <span className="text-xs font-medium opacity-70">({total})</span> : null}
            {tab.badge ? (
              <span className="rounded-full bg-rose-500 px-1.5 text-[10px] font-bold leading-4 text-white" aria-label={`${tab.badge} unread`}>
                {tab.badge}
              </span>
            ) : null}
          </button>
        ))}
      </div>

      {notice ? (
        <p role="status" className="mt-4 flex items-start gap-2 rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-200">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> {notice}
        </p>
      ) : null}

      <div className="mt-4">
        {view.kind === "new" && !hydrated ? <ListSkeleton /> : null}
        {view.kind === "new" && hydrated ? (
          <NewFeedbackForm
            email={email}
            onCreated={(thread) => {
              setNotice(
                thread.redacted
                  ? "Thanks — your message is with the team. We removed sensitive details (like card numbers or OTPs) to keep you safe."
                  : "Thanks — your message is with the team. You'll see our reply in this conversation.",
              );
              setView({ kind: "thread", id: thread.id });
            }}
          />
        ) : null}
        {view.kind === "list" ? (
          <ConversationList
            loading={inbox.isLoading}
            error={inbox.error}
            items={inbox.data?.items ?? []}
            onOpen={(id) => {
              setNotice(null);
              setView({ kind: "thread", id });
            }}
            onNew={() => setView({ kind: "new" })}
          />
        ) : null}
        {view.kind === "thread" ? <UserThread id={view.id} onBack={() => setView({ kind: "list" })} /> : null}
        {view.kind === "admin" && isAdmin ? <AdminInbox onOpen={(id) => setView({ kind: "admin-thread", id })} /> : null}
        {view.kind === "admin-thread" && isAdmin ? <AdminThread id={view.id} onBack={() => setView({ kind: "admin" })} /> : null}
      </div>
    </section>
  );
}

// ── New message ────────────────────────────────────────────────────────────

type Draft = { category: FeedbackCategory; subject: string; message: string; sentiment: number | null; page: string; allowContact: boolean };
const EMPTY_DRAFT: Draft = { category: "bug", subject: "", message: "", sentiment: null, page: "", allowContact: true };

function loadDraft(): Draft {
  if (typeof window === "undefined") return EMPTY_DRAFT;
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    return raw ? { ...EMPTY_DRAFT, ...(JSON.parse(raw) as Partial<Draft>) } : EMPTY_DRAFT;
  } catch {
    return EMPTY_DRAFT;
  }
}

function NewFeedbackForm({ email, onCreated }: { email?: string; onCreated: (thread: FeedbackThread) => void }) {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<Draft>(loadDraft);
  const [touched, setTouched] = useState(false);
  const meta = categoryMeta(draft.category);

  // Keep unsent drafts across reloads so nothing the user typed is lost.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (draft.subject || draft.message) window.localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
      else window.localStorage.removeItem(DRAFT_KEY);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [draft]);

  const subjectLength = draft.subject.trim().length;
  const messageLength = draft.message.trim().length;
  const subjectError = subjectLength < SUBJECT_MIN ? `Add a short subject (at least ${SUBJECT_MIN} characters).` : null;
  const messageError = messageLength < BODY_MIN ? `Tell us a bit more (at least ${BODY_MIN} characters).` : null;

  const create = useMutation({
    mutationFn: () =>
      feedbackApi.create({
        category: draft.category,
        subject: draft.subject,
        message: draft.message,
        sentiment: draft.sentiment,
        allow_contact: draft.allowContact,
        page_context: draft.page || undefined,
      }),
    onSuccess: (thread) => {
      window.localStorage.removeItem(DRAFT_KEY);
      setDraft(EMPTY_DRAFT);
      setTouched(false);
      queryClient.setQueryData(["feedback", "thread", thread.id], thread);
      void queryClient.invalidateQueries({ queryKey: ["feedback", "mine"] });
      onCreated(thread);
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    setTouched(true);
    if (subjectError || messageError || create.isPending) return;
    create.mutate();
  }

  const update = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((current) => ({ ...current, [key]: value }));

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <fieldset>
        <legend className="text-sm font-semibold text-slate-800 dark:text-zinc-100">What is this about?</legend>
        <div className="ft-feedback-topics mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {CATEGORIES.map((item) => {
            const active = draft.category === item.value;
            return (
              <button
                key={item.value}
                type="button"
                aria-pressed={active}
                onClick={() => update("category", item.value)}
                className={cn(
                  "flex items-start gap-2.5 rounded-2xl px-3 py-2.5 text-left ring-1 transition",
                  active
                    ? "bg-violet-600 text-white ring-violet-600"
                    : "bg-white ring-violet-100 hover:ring-violet-300 dark:bg-white/5 dark:ring-white/10 dark:hover:ring-violet-500/40",
                )}
              >
                <item.icon className={cn("mt-0.5 h-4 w-4 shrink-0", active ? "text-white" : "text-violet-600 dark:text-violet-400")} />
                <span className="min-w-0">
                  <span className="block text-sm font-semibold leading-tight">{item.label}</span>
                  <span className={cn("mt-0.5 block text-xs leading-snug", active ? "text-violet-100" : "text-slate-500 dark:text-zinc-400")}>{item.hint}</span>
                </span>
              </button>
            );
          })}
        </div>
      </fieldset>

      <fieldset>
        <legend className="text-sm font-semibold text-slate-800 dark:text-zinc-100">
          How is FinTwin working for you? <span className="font-normal text-slate-400 dark:text-zinc-500">(optional)</span>
        </legend>
        <div className="ft-feedback-pulse mt-2 flex flex-wrap gap-2">
          {PULSE.map((item) => {
            const active = draft.sentiment === item.value;
            return (
              <button
                key={item.value}
                type="button"
                aria-pressed={active}
                title={item.label}
                onClick={() => update("sentiment", active ? null : item.value)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm ring-1 transition",
                  active
                    ? "bg-violet-600 font-semibold text-white ring-violet-600"
                    : "bg-white text-slate-600 ring-violet-100 hover:ring-violet-300 dark:bg-white/5 dark:text-zinc-300 dark:ring-white/10",
                )}
              >
                <span aria-hidden className="text-base leading-none">
                  {item.emoji}
                </span>
                {item.label}
              </button>
            );
          })}
        </div>
      </fieldset>

      <div className="ft-feedback-meta-row grid items-start gap-4 md:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <Field label="Subject" htmlFor="ft-fb-subject" counter={`${draft.subject.length}/${SUBJECT_MAX}`} error={touched ? subjectError : null}>
          <input
            id="ft-fb-subject"
            value={draft.subject}
            maxLength={SUBJECT_MAX}
            onChange={(event) => update("subject", event.target.value)}
            placeholder={draft.category === "feature" ? "e.g. Let me set budgets per merchant" : "e.g. Cash flow chart is blank"}
            className="ft-feedback-input"
            aria-invalid={Boolean(touched && subjectError)}
          />
        </Field>
        <Field label="Where did this happen?" htmlFor="ft-fb-page" hint="Optional">
          <Select
            id="ft-fb-page"
            value={draft.page}
            onChange={(page) => update("page", page)}
            options={[{ value: "", label: "Not sure / general" }, ...PAGES.map((page) => ({ value: page, label: page }))]}
          />
        </Field>
      </div>

      <Field label="Message" htmlFor="ft-fb-message" counter={`${draft.message.length}/${BODY_MAX}`} error={touched ? messageError : null}>
        <textarea
          id="ft-fb-message"
          value={draft.message}
          maxLength={BODY_MAX}
          rows={6}
          onChange={(event) => update("message", event.target.value)}
          placeholder={meta.placeholder}
          className="ft-feedback-input min-h-[9rem] resize-y leading-relaxed"
          aria-invalid={Boolean(touched && messageError)}
        />
      </Field>

      <p className="flex items-start gap-2 rounded-2xl bg-amber-50 px-3 py-2.5 text-xs leading-relaxed text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
        Never share passwords, OTPs, UPI PINs, CVVs or full card numbers. If you paste one by mistake, FinTwin removes it before anyone reads your message.
      </p>

      <label className="flex cursor-pointer items-start gap-3 text-sm text-slate-600 dark:text-zinc-300">
        <input
          type="checkbox"
          checked={draft.allowContact}
          onChange={(event) => update("allowContact", event.target.checked)}
          className="mt-0.5 h-4 w-4 shrink-0 accent-violet-600"
        />
        <span>
          The FinTwin team may follow up {email ? <>at <span className="font-semibold text-slate-800 dark:text-zinc-100">{email}</span></> : "by email"} about this
          message.
        </span>
      </label>

      {create.error ? (
        <p role="alert" className="flex items-start gap-2 rounded-2xl bg-rose-50 px-3 py-2.5 text-sm text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> {errorText(create.error)}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-slate-400 dark:text-zinc-500">{draft.subject || draft.message ? "Draft saved on this device." : " "}</p>
        <div className="flex gap-2">
          {draft.subject || draft.message ? (
            <button
              type="button"
              onClick={() => {
                setDraft(EMPTY_DRAFT);
                setTouched(false);
              }}
              className="rounded-full px-4 py-2 text-sm font-semibold text-slate-500 hover:bg-violet-50 dark:text-zinc-400 dark:hover:bg-white/5"
            >
              Clear
            </button>
          ) : null}
          <button
            type="submit"
            disabled={create.isPending}
            className="inline-flex items-center gap-2 rounded-full bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-violet-700 disabled:opacity-60"
          >
            {create.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            {create.isPending ? "Sending…" : "Send to the team"}
          </button>
        </div>
      </div>
    </form>
  );
}

function Field({
  label,
  htmlFor,
  counter,
  hint,
  error,
  children,
}: {
  label: string;
  htmlFor: string;
  counter?: string;
  hint?: string;
  error?: string | null;
  children: ReactNode;
}) {
  return (
    <div>
      <div className="flex min-h-5 items-baseline justify-between gap-2">
        <label htmlFor={htmlFor} className="min-w-0 truncate text-sm font-semibold text-slate-800 dark:text-zinc-100">
          {label} {hint ? <span className="whitespace-nowrap font-normal text-slate-400 dark:text-zinc-500">({hint.toLowerCase()})</span> : null}
        </label>
        {counter ? <span className="text-xs tabular-nums text-slate-400 dark:text-zinc-500">{counter}</span> : null}
      </div>
      <div className="mt-1.5">{children}</div>
      {error ? <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">{error}</p> : null}
    </div>
  );
}

// ── User conversations ─────────────────────────────────────────────────────

function StatusBadge({ status }: { status: FeedbackStatus }) {
  const meta = STATUS_META[status];
  return <span className={cn("inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1", meta.tone)}>{meta.label}</span>;
}

function ConversationList({
  loading,
  error,
  items,
  onOpen,
  onNew,
}: {
  loading: boolean;
  error: unknown;
  items: FeedbackSummary[];
  onOpen: (id: string) => void;
  onNew: () => void;
}) {
  if (loading) return <ListSkeleton />;
  if (error) return <p className="rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">{errorText(error)}</p>;
  if (!items.length)
    return (
      <div className="rounded-2xl border border-dashed border-violet-200 px-6 py-10 text-center dark:border-white/10">
        <Inbox className="mx-auto h-8 w-8 text-violet-400" />
        <p className="mt-3 font-semibold">No conversations yet</p>
        <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">When you message the team, the thread and our replies show up here.</p>
        <button type="button" onClick={onNew} className="mt-4 rounded-full bg-violet-600 px-4 py-2 text-sm font-semibold text-white">
          Write to us
        </button>
      </div>
    );
  return <PagedThreads items={items} onOpen={onOpen} />;
}

/** Thread list, 8 per page; shared by "My conversations" and the admin inbox. */
function PagedThreads({ items, onOpen, admin, resetKey }: { items: FeedbackSummary[]; onOpen: (id: string) => void; admin?: boolean; resetKey?: unknown }) {
  const page = usePagination(items, 8, resetKey);
  return (
    <div>
      <ul className="ft-feedback-list divide-y divide-violet-50 overflow-hidden rounded-2xl ring-1 ring-violet-100 dark:divide-white/5 dark:ring-white/10">
        {page.pageItems.map((item) => (
          <li key={item.id}>
            <ThreadRow item={item} onOpen={onOpen} admin={admin} />
          </li>
        ))}
      </ul>
      <Pager pagination={page} label="conversations" />
    </div>
  );
}

function ThreadRow({ item, onOpen, admin = false }: { item: FeedbackSummary; onOpen: (id: string) => void; admin?: boolean }) {
  const meta = categoryMeta(item.category);
  return (
    <button
      type="button"
      onClick={() => onOpen(item.id)}
      className="ft-feedback-row flex w-full items-start gap-3 bg-white px-4 py-3 text-left transition hover:bg-violet-50/60 dark:bg-transparent dark:hover:bg-white/5"
    >
      <span className="relative mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-600 dark:bg-white/5 dark:text-violet-300">
        <meta.icon className="h-4 w-4" />
        {item.unread ? <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-rose-500 ring-2 ring-white dark:ring-[#111113]" aria-label="Unread" /> : null}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-start justify-between gap-2">
          <span className={cn("min-w-0 text-sm leading-snug", item.unread ? "font-bold text-slate-900 dark:text-zinc-50" : "font-semibold text-slate-800 dark:text-zinc-100")}>
            {item.subject}
          </span>
          <span className="shrink-0 text-xs text-slate-400 dark:text-zinc-500">{relativeTime(item.last_activity_at)}</span>
        </span>
        {admin && item.user ? (
          <span className="mt-0.5 block truncate text-xs text-slate-500 dark:text-zinc-400">
            {item.user.name}
            {item.user.email ? ` · ${item.user.email}` : ""}
          </span>
        ) : null}
        <span className="mt-1 line-clamp-2 block text-xs leading-relaxed text-slate-500 dark:text-zinc-400">
          {item.last_author_role === "admin" ? <span className="font-semibold text-violet-600 dark:text-violet-300">FinTwin team: </span> : null}
          {item.last_message_preview}
        </span>
        <span className="mt-2 flex flex-wrap items-center gap-1.5">
          <StatusBadge status={item.status} />
          <span className="text-[11px] text-slate-400 dark:text-zinc-500">{meta.label}</span>
          {admin ? (
            <>
              <span className={cn("text-[11px] font-semibold capitalize", PRIORITY_TONE[item.priority])}>· {item.priority}</span>
              {item.moderation_flags?.map((flag) => (
                <span key={flag} className="rounded-full bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
                  {FLAG_LABEL[flag] ?? flag}
                </span>
              ))}
            </>
          ) : null}
          <span className="text-[11px] text-slate-400 dark:text-zinc-500">· {item.message_count} message{item.message_count === 1 ? "" : "s"}</span>
        </span>
      </span>
    </button>
  );
}

function ListSkeleton() {
  return (
    <div className="space-y-2" aria-busy="true" aria-label="Loading conversations">
      {[0, 1, 2].map((key) => (
        <div key={key} className="h-20 animate-pulse rounded-2xl bg-violet-50 dark:bg-white/5" />
      ))}
    </div>
  );
}

function MessageList({ thread, viewer }: { thread: FeedbackThread; viewer: "user" | "admin" }) {
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest" });
  }, [thread.messages.length]);
  return (
    <ol className="ft-feedback-messages max-h-[28rem] space-y-3 overflow-y-auto rounded-2xl bg-violet-50/60 p-3 dark:bg-white/[0.03]">
      {thread.messages.map((message) => {
        const mine = message.author_role === viewer;
        return (
          <li key={message.id} className={cn("flex", mine ? "justify-end" : "justify-start")}>
            <div
              className={cn(
                "max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed shadow-sm",
                mine
                  ? "rounded-br-md bg-violet-600 text-white"
                  : "rounded-bl-md bg-white text-slate-800 ring-1 ring-violet-100 dark:bg-[#161618] dark:text-zinc-100 dark:ring-white/10",
              )}
            >
              <p className={cn("mb-1 text-[11px] font-semibold", mine ? "text-violet-100" : "text-violet-600 dark:text-violet-300")}>
                {mine ? "You" : message.author_role === "admin" ? "FinTwin team" : message.author_name ?? "User"}
              </p>
              <p className="whitespace-pre-wrap break-words">{message.body}</p>
              <p className={cn("mt-1.5 text-right text-[10px]", mine ? "text-violet-200" : "text-slate-400 dark:text-zinc-500")}>{fullTime(message.created_at)}</p>
            </div>
          </li>
        );
      })}
      <div ref={endRef} />
    </ol>
  );
}

function ReplyBox({
  placeholder,
  pending,
  error,
  onSend,
  extra,
}: {
  placeholder: string;
  pending: boolean;
  error: unknown;
  onSend: (text: string, reset: () => void) => void;
  extra?: ReactNode;
}) {
  const [text, setText] = useState("");
  const ready = text.trim().length >= 2;
  return (
    <form
      className="mt-3 space-y-2"
      onSubmit={(event) => {
        event.preventDefault();
        if (ready && !pending) onSend(text, () => setText(""));
      }}
    >
      <label htmlFor="ft-fb-reply" className="sr-only">
        Reply
      </label>
      <textarea
        id="ft-fb-reply"
        value={text}
        rows={3}
        maxLength={BODY_MAX}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && (event.metaKey || event.ctrlKey) && ready && !pending) {
            event.preventDefault();
            onSend(text, () => setText(""));
          }
        }}
        placeholder={placeholder}
        className="ft-feedback-input resize-y leading-relaxed"
      />
      {error ? <p className="text-xs text-rose-600 dark:text-rose-400">{errorText(error)}</p> : null}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-slate-400 dark:text-zinc-500">Ctrl + Enter to send</span>
        <div className="flex flex-wrap items-center gap-2">
          {extra}
          <button
            type="submit"
            disabled={!ready || pending}
            className="inline-flex items-center gap-2 rounded-full bg-violet-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
          >
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Send
          </button>
        </div>
      </div>
    </form>
  );
}

function ThreadHeader({ thread, onBack }: { thread: FeedbackThread; onBack: () => void }) {
  const meta = categoryMeta(thread.category);
  return (
    <div className="mb-3 flex items-start gap-3">
      <button
        type="button"
        onClick={onBack}
        aria-label="Back to conversations"
        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-violet-50 text-violet-700 hover:bg-violet-100 dark:bg-white/5 dark:text-violet-300"
      >
        <ArrowLeft className="h-4 w-4" />
      </button>
      <div className="min-w-0 flex-1">
        <h3 className="font-bold leading-snug text-slate-900 dark:text-zinc-50">{thread.subject}</h3>
        <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-zinc-400">
          <StatusBadge status={thread.status} /> {meta.label} · opened {relativeTime(thread.created_at)}
        </p>
      </div>
    </div>
  );
}

function UserThread({ id, onBack }: { id: string; onBack: () => void }) {
  const queryClient = useQueryClient();
  const thread = useQuery({
    queryKey: ["feedback", "thread", id],
    queryFn: () => feedbackApi.get(id),
    refetchInterval: 30_000,
  });
  const sync = (data: FeedbackThread) => {
    queryClient.setQueryData(["feedback", "thread", id], data);
    void queryClient.invalidateQueries({ queryKey: ["feedback", "mine"] });
  };
  // Opening a thread marks it read on the server; refresh the unread badge.
  useEffect(() => {
    if (thread.data) void queryClient.invalidateQueries({ queryKey: ["feedback", "mine"] });
  }, [thread.data, queryClient]);
  const reply = useMutation({ mutationFn: (text: string) => feedbackApi.reply(id, text), onSuccess: sync });
  const resolve = useMutation({ mutationFn: () => feedbackApi.resolve(id), onSuccess: sync });
  const rate = useMutation({ mutationFn: (rating: number) => feedbackApi.rate(id, rating), onSuccess: sync });

  if (thread.isLoading) return <ListSkeleton />;
  if (thread.error || !thread.data)
    return (
      <div>
        <button type="button" onClick={onBack} className="mb-3 text-sm font-semibold text-violet-600">
          ← Back
        </button>
        <p className="rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">{errorText(thread.error)}</p>
      </div>
    );
  const data = thread.data;
  const finished = data.status === "resolved" || data.status === "closed";

  return (
    <div>
      <ThreadHeader thread={data} onBack={onBack} />
      <MessageList thread={data} viewer="user" />

      {finished ? (
        <div className="mt-3 rounded-2xl bg-emerald-50 px-4 py-3 dark:bg-emerald-500/10">
          <p className="text-sm font-semibold text-emerald-800 dark:text-emerald-200">
            {data.resolution_rating ? "Thanks for rating our answer." : "Did this solve your issue?"}
          </p>
          <div className="mt-2 flex items-center gap-1" role="radiogroup" aria-label="Rate the answer">
            {[1, 2, 3, 4, 5].map((value) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={data.resolution_rating === value}
                aria-label={`${value} star${value > 1 ? "s" : ""}`}
                disabled={rate.isPending}
                onClick={() => rate.mutate(value)}
                className="rounded-md p-0.5 transition hover:scale-110"
              >
                <Star
                  className={cn(
                    "h-6 w-6",
                    (data.resolution_rating ?? 0) >= value ? "fill-amber-400 text-amber-400" : "text-emerald-300 dark:text-emerald-700",
                  )}
                />
              </button>
            ))}
          </div>
          {data.status === "resolved" ? (
            <p className="mt-2 text-xs text-emerald-700/80 dark:text-emerald-300/80">Still stuck? Reply below and we&apos;ll reopen it.</p>
          ) : null}
        </div>
      ) : null}

      {data.status === "closed" ? (
        <p className="mt-3 rounded-2xl bg-slate-100 px-4 py-3 text-sm text-slate-600 dark:bg-white/5 dark:text-zinc-300">
          This conversation is closed. Start a new message if you need more help.
        </p>
      ) : (
        <ReplyBox
          placeholder={data.status === "resolved" ? "Reply to reopen this conversation…" : "Add more detail or reply to the team…"}
          pending={reply.isPending}
          error={reply.error}
          onSend={(text, reset) => reply.mutate(text, { onSuccess: reset })}
          extra={
            !finished ? (
              <button
                type="button"
                disabled={resolve.isPending}
                onClick={() => resolve.mutate()}
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-semibold text-emerald-700 hover:bg-emerald-50 dark:text-emerald-300 dark:hover:bg-emerald-500/10"
              >
                <CheckCircle2 className="h-4 w-4" /> Mark as solved
              </button>
            ) : null
          }
        />
      )}
    </div>
  );
}

// ── Admin moderation ───────────────────────────────────────────────────────

const ADMIN_FILTERS: { value: string; label: string }[] = [
  { value: "active", label: "Needs attention" },
  { value: "open", label: "Open" },
  { value: "in_review", label: "In review" },
  { value: "resolved", label: "Resolved" },
  { value: "closed", label: "Closed" },
  { value: "all", label: "All" },
];

function AdminInbox({ onOpen }: { onOpen: (id: string) => void }) {
  const [status, setStatus] = useState("active");
  const [category, setCategory] = useState("");
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(query), 300);
    return () => window.clearTimeout(timer);
  }, [query]);
  const inbox = useQuery({
    queryKey: ["feedback", "admin", status, category, debounced],
    queryFn: () => feedbackApi.admin.list({ status, category, q: debounced }),
    refetchInterval: 30_000,
  });
  const counts = inbox.data?.counts;
  const stats = useMemo(
    () => [
      { label: "Open", value: counts?.open ?? 0 },
      { label: "In review", value: counts?.in_review ?? 0 },
      { label: "Resolved", value: counts?.resolved ?? 0 },
      { label: "Avg. rating", value: inbox.data?.avg_resolution_rating ? `${inbox.data.avg_resolution_rating}★` : "—" },
    ],
    [counts, inbox.data?.avg_resolution_rating],
  );

  return (
    <div className="space-y-3">
      <div className="ft-feedback-stats grid grid-cols-2 gap-2 sm:grid-cols-4">
        {stats.map((item) => (
          <div key={item.label} className="rounded-2xl bg-violet-50 px-3 py-2.5 dark:bg-white/5">
            <p className="text-lg font-extrabold tabular-nums text-slate-900 dark:text-zinc-50">{item.value}</p>
            <p className="text-xs text-slate-500 dark:text-zinc-400">{item.label}</p>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <label className="flex min-w-[12rem] flex-1 items-center gap-2 rounded-full bg-violet-50 px-3 py-2 text-sm dark:bg-white/5">
          <Search className="h-4 w-4 shrink-0 text-slate-400" />
          <span className="sr-only">Search subjects</span>
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search subjects…" className="min-w-0 flex-1 bg-transparent outline-none" />
        </label>
        <div className="w-44 shrink-0">
          <Select aria-label="Status filter" variant="pill" value={status} onChange={setStatus} options={ADMIN_FILTERS} />
        </div>
        <div className="w-44 shrink-0">
          <Select
            aria-label="Topic filter"
            variant="pill"
            value={category}
            onChange={setCategory}
            options={[
              { value: "", label: "All topics" },
              ...CATEGORIES.map((item) => ({ value: item.value, label: item.label, icon: item.icon })),
            ]}
          />
        </div>
      </div>
      {inbox.isLoading ? (
        <ListSkeleton />
      ) : inbox.error ? (
        <p className="rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">{errorText(inbox.error)}</p>
      ) : inbox.data?.items.length ? (
        <PagedThreads items={inbox.data.items} onOpen={onOpen} admin />
      ) : (
        <p className="rounded-2xl border border-dashed border-violet-200 px-4 py-8 text-center text-sm text-slate-500 dark:border-white/10 dark:text-zinc-400">
          Nothing here — inbox zero.
        </p>
      )}
    </div>
  );
}

function AdminThread({ id, onBack }: { id: string; onBack: () => void }) {
  const queryClient = useQueryClient();
  const thread = useQuery({ queryKey: ["feedback", "admin-thread", id], queryFn: () => feedbackApi.admin.get(id) });
  const [nextStatus, setNextStatus] = useState<FeedbackStatus | "">("");
  const sync = (data: FeedbackThread) => {
    queryClient.setQueryData(["feedback", "admin-thread", id], data);
    void queryClient.invalidateQueries({ queryKey: ["feedback", "admin"] });
  };
  const reply = useMutation({
    mutationFn: (text: string) => feedbackApi.admin.reply(id, text, nextStatus || undefined),
    onSuccess: sync,
  });
  const update = useMutation({
    mutationFn: (body: { status?: FeedbackStatus; priority?: FeedbackPriority }) => feedbackApi.admin.update(id, body),
    onSuccess: sync,
  });

  if (thread.isLoading) return <ListSkeleton />;
  if (thread.error || !thread.data) return <p className="text-sm text-rose-600">{errorText(thread.error)}</p>;
  const data = thread.data;

  return (
    <div>
      <ThreadHeader thread={data} onBack={onBack} />
      <dl className="ft-feedback-meta mb-3 grid gap-2 text-xs sm:grid-cols-2">
        <Meta label="From" value={`${data.user?.name ?? "Unknown"}${data.user?.email ? ` · ${data.user.email}` : ""}`} />
        <Meta label="Follow-up by email" value={data.allow_contact ? "Allowed" : "Not allowed"} />
        <Meta label="Where" value={data.page_context ?? "Not specified"} />
        <Meta label="Mood when sent" value={data.sentiment ? `${PULSE[data.sentiment - 1].emoji} ${PULSE[data.sentiment - 1].label}` : "Not given"} />
        <Meta label="Client" value={data.client_info ?? "—"} wide />
        {data.moderation_flags?.length ? <Meta label="Moderation" value={data.moderation_flags.map((flag) => FLAG_LABEL[flag] ?? flag).join(", ")} wide warn /> : null}
      </dl>
      <div className="mb-3 flex flex-wrap gap-2">
        <label className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-zinc-400">
          Status
          <Select
            aria-label="Status"
            variant="pill"
            size="sm"
            fullWidth={false}
            className="w-32"
            value={data.status}
            disabled={update.isPending}
            onChange={(status) => update.mutate({ status })}
            options={(Object.keys(STATUS_META) as FeedbackStatus[]).map((value) => ({ value, label: STATUS_META[value].label }))}
          />
        </label>
        <label className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-zinc-400">
          Priority
          <Select
            aria-label="Priority"
            variant="pill"
            size="sm"
            fullWidth={false}
            className="w-28"
            value={data.priority}
            disabled={update.isPending}
            onChange={(priority) => update.mutate({ priority })}
            options={(["low", "normal", "high", "urgent"] as FeedbackPriority[]).map((value) => ({
              value,
              label: value[0].toUpperCase() + value.slice(1),
            }))}
          />
        </label>
      </div>
      <MessageList thread={data} viewer="admin" />
      <ReplyBox
        placeholder="Reply as the FinTwin team…"
        pending={reply.isPending}
        error={reply.error ?? update.error}
        onSend={(text, reset) =>
          reply.mutate(text, {
            onSuccess: () => {
              reset();
              setNextStatus("");
            },
          })
        }
        extra={
          <Select<FeedbackStatus | "">
            aria-label="Status after reply"
            variant="pill"
            size="sm"
            fullWidth={false}
            className="w-52"
            value={nextStatus}
            onChange={setNextStatus}
            options={[
              { value: "", label: "Keep status" },
              { value: "in_review", label: "Reply & mark in review" },
              { value: "resolved", label: "Reply & resolve" },
              { value: "closed", label: "Reply & close" },
            ]}
          />
        }
      />
    </div>
  );
}

function Meta({ label, value, wide, warn }: { label: string; value: string; wide?: boolean; warn?: boolean }) {
  return (
    <div className={cn("rounded-xl px-3 py-2", wide && "sm:col-span-2", warn ? "bg-rose-50 dark:bg-rose-500/10" : "bg-violet-50 dark:bg-white/5")}>
      <dt className="text-[11px] text-slate-500 dark:text-zinc-400">{label}</dt>
      <dd className={cn("mt-0.5 break-words font-semibold", warn ? "text-rose-700 dark:text-rose-300" : "text-slate-800 dark:text-zinc-100")}>{value}</dd>
    </div>
  );
}
