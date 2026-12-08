"use client";

import { useMutation } from "@tanstack/react-query";
import {
  ArrowUp,
  Bot,
  Feather,
  LogIn,
  Sparkles,
  UserRound,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { useOverview } from "@/hooks/use-overview";
import { FeatureTour, isTourQuestion, TOUR_QUESTION } from "@/components/chat/feature-tour";
import { api, type ChatResponse } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatINR } from "@/lib/money";

type ChatMessage = {
  error?: boolean;
  /** "tour" renders the local feature self-test guide instead of text. */
  kind?: "tour";
  role: "user" | "assistant";
  text: string;
  at: string;
  payload?: ChatResponse;
};

type ChatContextValue = {
  open: boolean;
  setOpen: (open: boolean) => void;
  /** Open the panel and send a question. */
  ask: (question: string) => void;
  /** Latest structured answer, for pages that mirror it. */
  latest?: ChatResponse;
};

const ChatContext = createContext<ChatContextValue | null>(null);

// Exactly three quick chips, shown on one row above the input.
const SUGGESTIONS = [
  { label: "Test features", question: TOUR_QUESTION },
  { label: "Why it increased", question: "Why did my expenses increase versus the previous period?" },
  { label: "Category breakup", question: "Show my spending breakup by category" },
];

const STARTERS = [
  {
    q: TOUR_QUESTION,
    hint: "Step-by-step self-test with links",
  },
  {
    q: "How much did I spend on food last month?",
    hint: "Category total + vs prior period",
  },
  {
    q: "Which merchants drove dining spend?",
    hint: "Breakup by restaurant & delivery",
  },
  {
    q: "How much money was saved last month?",
    hint: "Surplus, savings rate, runway",
  },
  {
    q: "What happens if my salary is delayed by 30 days?",
    hint: "Liquidity stress test",
  },
];

// Full-screen sheet below this real window width. Uses innerWidth (like the
// fit-zoom script in app/layout.tsx) because CSS width media queries are
// unreliable while the page is zoomed in the 681–1279px range.
const FULLSCREEN_MAX_WIDTH = 900;

function subscribeResize(callback: () => void) {
  window.addEventListener("resize", callback);
  return () => window.removeEventListener("resize", callback);
}

function useFullscreenChat() {
  return useSyncExternalStore(
    subscribeResize,
    () => window.innerWidth <= FULLSCREEN_MAX_WIDTH,
    () => false,
  );
}

function clockLabel() {
  return new Date().toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
}

export function useFinTwinChat() {
  const ctx = useContext(ChatContext);
  if (!ctx)
    throw new Error("useFinTwinChat must be used inside <FinTwinChatProvider>");
  return ctx;
}

export function FinTwinChatProvider({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const signedIn = status === "authenticated";
  const [open, setOpen] = useState(false);
  const [conversationId, setConversationId] = useState<string>();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");

  const chat = useMutation({
    mutationFn: (value: string) => api.chat(value, conversationId),
    onMutate: (sent) => {
      setMessages((current) => [...current, { role: "user", text: sent, at: clockLabel() }]);
    },
    onSuccess: (payload) => {
      setConversationId(payload.conversation_id);
      setMessages((current) => [
        ...current,
        { role: "assistant", text: payload.answer, at: clockLabel(), payload },
      ]);
    },
    onError: (error) => {
      const reason = error instanceof Error ? error.message : "";
      const text = reason.toLowerCase().includes("failed to fetch")
        ? "I couldn't reach FinTwin AI. Check that the backend is running, then ask again."
        : reason || "Something went wrong answering that. Please try again.";
      setMessages((current) => [...current, { role: "assistant", text, at: clockLabel(), error: true }]);
    },
  });

  const ask = useCallback(
    (value: string) => {
      const trimmed = value.trim();
      setOpen(true);
      if (!signedIn || !trimmed || chat.isPending) return;
      setDraft("");
      if (isTourQuestion(trimmed)) {
        // Answered locally: a guided checklist, not a finance query.
        const at = clockLabel();
        setMessages((current) => [
          ...current,
          { role: "user", text: trimmed, at },
          { role: "assistant", text: "", at, kind: "tour" },
        ]);
        return;
      }
      chat.mutate(trimmed);
    },
    [chat, signedIn],
  );

  // A new session must never see the previous user's conversation
  // (reset during render on sign-out, per React's "adjust state on prop change").
  const [wasSignedIn, setWasSignedIn] = useState(signedIn);
  if (wasSignedIn !== signedIn) {
    setWasSignedIn(signedIn);
    if (!signedIn) {
      setMessages([]);
      setConversationId(undefined);
      setDraft("");
    }
  }

  const latest = useMemo(
    () => [...messages].reverse().find((item) => item.payload)?.payload,
    [messages],
  );

  const fullscreen = useFullscreenChat();

  // Full-screen sheet: lock page scroll behind it.
  useEffect(() => {
    if (!open || !fullscreen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open, fullscreen]);

  const value = useMemo<ChatContextValue>(
    () => ({ open, setOpen, ask, latest }),
    [open, ask, latest],
  );

  return (
    <ChatContext.Provider value={value}>
      {children}
      <ChatPanel
        open={open}
        fullscreen={fullscreen}
        signedIn={signedIn}
        onClose={() => setOpen(false)}
        messages={messages}
        pending={chat.isPending}
        draft={draft}
        onDraft={setDraft}
        onAsk={ask}
      />
      <ChatLauncher
        open={open}
        hidden={open && fullscreen}
        onToggle={() => setOpen((current) => !current)}
      />
    </ChatContext.Provider>
  );
}

function ChatLauncher({
  open,
  hidden,
  onToggle,
}: {
  open: boolean;
  hidden: boolean;
  onToggle: () => void;
}) {
  if (hidden) return null;
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={open ? "Close FinTwin AI chat" : "Open FinTwin AI chat"}
      aria-expanded={open}
      aria-controls="ft-chat-panel"
      className="ft-chat-launcher"
      data-open={open ? "" : undefined}
    >
      <span className="ft-chat-launcher-glow" aria-hidden />
      <span className="ft-chat-launcher-core">
        {open ? (
          <X className="h-6 w-6" strokeWidth={2.25} />
        ) : (
          <Feather className="h-6 w-6" strokeWidth={2.1} />
        )}
      </span>
      {!open ? (
        <>
          <span
            className="ft-chat-launcher-spark ft-chat-launcher-spark-a"
            aria-hidden
          />
          <span
            className="ft-chat-launcher-spark ft-chat-launcher-spark-b"
            aria-hidden
          />
        </>
      ) : null}
    </button>
  );
}

function ChatPanel({
  open,
  fullscreen,
  signedIn,
  onClose,
  messages,
  pending,
  draft,
  onDraft,
  onAsk,
}: {
  open: boolean;
  fullscreen: boolean;
  signedIn: boolean;
  onClose: () => void;
  messages: ChatMessage[];
  pending: boolean;
  draft: string;
  onDraft: (value: string) => void;
  onAsk: (value: string) => void;
}) {
  const threadRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const overview = useOverview("last_month", null, { enabled: signedIn });
  const pathname = usePathname();
  const data = overview.data;
  const food = data?.spending_by_category.find((item) =>
    /food/i.test(item.name),
  );
  const change = data?.kpis.expense_change_pct;

  useEffect(() => {
    const thread = threadRef.current;
    if (thread) thread.scrollTop = thread.scrollHeight;
  }, [messages, pending, open]);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => inputRef.current?.focus(), 180);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  return (
    <section
      id="ft-chat-panel"
      role="dialog"
      aria-modal={fullscreen && open ? "true" : "false"}
      aria-label="Ask FinTwin AI"
      aria-hidden={!open}
      inert={!open}
      className="ft-chat-panel"
      data-open={open ? "" : undefined}
      data-fullscreen={fullscreen ? "" : undefined}
    >
      <header className="ft-chat-head">
        <span className="ft-chat-avatar ft-chat-avatar-lg" aria-hidden>
          <Feather className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[15px] font-bold leading-tight text-slate-900 dark:text-zinc-50">
            Ask FinTwin AI
          </h2>
          <p className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-emerald-600 dark:text-emerald-400">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
            Online · Your Financial Intelligence Partner
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close chat"
          className="ft-chat-close"
        >
          <X className="h-4 w-4" />
        </button>
      </header>

      {!signedIn ? (
        <div className="ft-chat-thread ft-scroll-hide">
          <AssistantBubble at="">
            <p className="font-semibold text-slate-800 dark:text-zinc-100">
              Hi — I&apos;m your FinTwin assistant.
            </p>
            <p className="mt-1.5 text-slate-600 dark:text-zinc-300">
              Sign in and I&apos;ll answer questions about your spending,
              savings, bills, and runway — grounded in your own ledger.
            </p>
          </AssistantBubble>
          <div className="rounded-2xl bg-violet-50/80 p-3 dark:bg-[#0c0c0e] dark:ring-1 dark:ring-white/8">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-violet-600 dark:text-violet-300">
              You&apos;ll be able to ask
            </p>
            <ul className="mt-2 space-y-1.5 text-[13px] text-slate-700 dark:text-zinc-200">
              {STARTERS.map((item) => (
                <li key={item.q} className="flex gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-violet-500" />
                  <span>{item.q}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}

      {signedIn ? (
        <div ref={threadRef} className="ft-chat-thread ft-scroll-hide">
          {messages.length === 0 ? (
            <>
              <AssistantBubble at="">
                <p className="font-semibold text-slate-800 dark:text-zinc-100">
                  Hi — I&apos;m your FinTwin assistant.
                </p>
                <p className="mt-1.5 text-slate-600 dark:text-zinc-300">
                  I read your live twin: income, expenses, merchants, bills, and
                  anomalies. Numbers stay grounded in your ledger — balances are
                  never invented.
                </p>
              </AssistantBubble>
              <div className="rounded-2xl bg-violet-50/80 p-3 dark:bg-[#0c0c0e] dark:ring-1 dark:ring-white/8">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-violet-600 dark:text-violet-300">
                  Try asking
                </p>
                <ul className="mt-2 space-y-2">
                  {STARTERS.map((item) => (
                    <li key={item.q}>
                      <button
                        type="button"
                        onClick={() => onAsk(item.q)}
                        className="ft-chat-starter"
                      >
                        <span className="block font-semibold text-slate-800 dark:text-zinc-100">
                          {item.q}
                        </span>
                        <span className="mt-0.5 block text-[11px] text-slate-500 dark:text-zinc-400">
                          {item.hint}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
              {data ? (
                <AssistantBubble at="">
                  <p className="text-slate-600 dark:text-zinc-300">
                    For{" "}
                    <span className="font-semibold text-slate-800 dark:text-zinc-100">
                      {data.period.label}
                    </span>
                    , expenses are{" "}
                    <span className="font-semibold text-slate-800 dark:text-zinc-100">
                      {formatINR(data.kpis.expenses)}
                    </span>
                    {change !== null && change !== undefined
                      ? `, ${change > 0 ? "up" : "down"} ${Math.abs(change).toFixed(1)}% vs the previous period`
                      : ""}
                    {food ? (
                      <>
                        . Food &amp; dining alone is{" "}
                        <span className="font-semibold text-slate-800 dark:text-zinc-100">
                          {formatINR(food.amount)}
                        </span>{" "}
                        ({food.share}% of spend).
                      </>
                    ) : (
                      "."
                    )}
                  </p>
                </AssistantBubble>
              ) : null}
            </>
          ) : null}

          {messages.map((message, index) =>
            message.kind === "tour" ? (
              <AssistantBubble key={`tour-${index}`} at={message.at}>
                <FeatureTour onAsk={onAsk} onNavigate={fullscreen ? onClose : undefined} />
              </AssistantBubble>
            ) : message.role === "user" ? (
              <UserBubble
                key={`${message.role}-${index}`}
                at={message.at}
                text={message.text}
              />
            ) : (
              <AssistantBubble key={`${message.role}-${index}`} at={message.at}>
                <p className={message.error ? "text-rose-600 dark:text-rose-400" : undefined}>{message.text}</p>
                {message.payload?.insights?.length ? (
                  <div className="mt-3">
                    <p className="font-semibold">Key takeaways:</p>
                    <ul className="mt-1 space-y-1 text-slate-600 dark:text-zinc-300">
                      {message.payload.insights.map((item) => (
                        <li key={item} className="flex gap-2">
                          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-violet-500" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
                {message.payload?.ai ? <AnswerProvenance ai={message.payload.ai} /> : null}
              </AssistantBubble>
            ),
          )}

          {pending ? (
            <AssistantBubble at="">
              <span className="inline-flex items-center gap-2 text-slate-500 dark:text-zinc-400">
                Analyzing your transactions
                <span className="inline-flex gap-1">
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-violet-400 [animation-delay:0ms]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-violet-400 [animation-delay:120ms]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-violet-400 [animation-delay:240ms]" />
                </span>
              </span>
            </AssistantBubble>
          ) : null}
        </div>
      ) : null}

      {!signedIn ? (
        <Link
          href={
            pathname && pathname !== "/login" && pathname !== "/register"
              ? `/login?next=${encodeURIComponent(pathname)}`
              : "/login"
          }
          onClick={onClose}
          className="ft-chat-signin"
        >
          <LogIn className="h-4 w-4" /> Sign in to chat
        </Link>
      ) : null}

      {signedIn ? (
        <>
          <div className="ft-chat-suggestions">
            {SUGGESTIONS.map((item) => (
              <button
                key={item.label}
                type="button"
                className="ft-chat-chip"
                data-active={draft === item.question ? "" : undefined}
                onClick={() => {
                  // Put the question in the box below; the send button asks it.
                  onDraft(item.question);
                  window.requestAnimationFrame(() => {
                    const input = inputRef.current;
                    if (!input) return;
                    input.focus();
                    input.setSelectionRange(input.value.length, input.value.length);
                    input.scrollLeft = input.scrollWidth;
                  });
                }}
              >
                {item.label}
              </button>
            ))}
          </div>

          <form
            className="ft-chat-form"
            onSubmit={(event) => {
              event.preventDefault();
              onAsk(draft);
            }}
          >
            <Sparkles
              className="ml-2 h-4 w-4 shrink-0 text-violet-500"
              aria-hidden
            />
            <input
              ref={inputRef}
              value={draft}
              onChange={(event) => onDraft(event.target.value)}
              className="ft-chat-input"
              placeholder="Ask anything about your finances..."
              aria-label="Ask FinTwin AI"
            />
            <button
              type="submit"
              aria-label="Send"
              className="ft-chat-send"
              disabled={pending || !draft.trim()}
            >
              <ArrowUp className="h-4 w-4" strokeWidth={2.5} />
            </button>
          </form>
        </>
      ) : null}
    </section>
  );
}

function AssistantBubble({
  children,
  at,
}: {
  children: ReactNode;
  at: string;
}) {
  return (
    <div className="flex items-start gap-2">
      <span className="ft-chat-avatar" aria-label="FinTwin AI">
        <Bot className="h-4 w-4" />
      </span>
      <div className="min-w-0 flex-1 rounded-2xl rounded-tl-md bg-white px-3 py-2 text-[13px] leading-relaxed shadow-sm ring-1 ring-violet-100 dark:bg-[#0c0c0e] dark:ring-white/8">
        {children}
        {at ? (
          <p className="mt-1 text-right text-[10px] text-slate-400 dark:text-zinc-500">
            {at}
          </p>
        ) : null}
      </div>
    </div>
  );
}

function UserBubble({ text, at }: { text: string; at: string }) {
  return (
    <div className="flex items-start justify-end gap-2">
      <div className="min-w-0 max-w-[85%] rounded-2xl rounded-tr-md bg-violet-600 px-3 py-2 text-[13px] leading-relaxed text-white">
        {text}
        {at ? (
          <p className="mt-1 text-right text-[10px] text-violet-200">{at}</p>
        ) : null}
      </div>
      <span className="ft-chat-avatar ft-chat-avatar-user" aria-label="You">
        <UserRound className="h-4 w-4" />
      </span>
    </div>
  );
}


/** Small badge telling the user where an answer came from and how it was checked. */
function AnswerProvenance({ ai }: { ai: NonNullable<ChatResponse["ai"]> }) {
  const label =
    ai.mode === "llm"
      ? `Worded by ${ai.provider ?? "AI"} · figures verified`
      : ai.mode === "blocked"
        ? "Safety filter · instructions ignored"
        : "Computed from your records";
  const tone =
    ai.mode === "llm"
      ? "bg-violet-50 text-violet-700 ring-violet-200 dark:bg-violet-500/10 dark:text-violet-300 dark:ring-violet-500/30"
      : ai.mode === "blocked"
        ? "bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/30"
        : "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/30";
  const title =
    ai.mode === "llm"
      ? `Every number was checked against your data before display.${ai.usage ? ` ${ai.usage.input_tokens + ai.usage.output_tokens} tokens.` : ""}`
      : ai.reason ?? "Deterministic answer from FinTwin's own calculations.";
  return (
    <p className="mt-3">
      <span title={title} className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-semibold ring-1 ${tone}`}>
        <span aria-hidden>{ai.mode === "llm" ? "✦" : ai.mode === "blocked" ? "!" : "✓"}</span>
        {label}
      </span>
    </p>
  );
}
