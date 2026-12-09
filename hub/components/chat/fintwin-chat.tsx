"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import {
  ArrowUp,
  AudioLines,
  Bot,
  Check,
  Feather,
  LogIn,
  Mic,
  MicOff,
  PhoneOff,
  Settings2,
  Sparkles,
  UserRound,
  Volume2,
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
import { FeatureTour, isTourQuestion, TOUR_QUESTION } from "@/components/chat/feature-tour";
import { browserVoiceAvailable, useBrowserVoice, useBrowserVoices } from "@/hooks/use-browser-voice";
import { type LiveNote, useVoiceSession } from "@/hooks/use-voice-session";
import { api, type ChatResponse, type VoiceConfig } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import {
  formatElapsed,
  noticeLabel,
  pickVoice,
  statusLabel,
  VOICE_PREF_KEY,
  type VoiceAnswerEvent,
} from "@/lib/voice";

type ChatMessage = {
  error?: boolean;
  /** "tour" renders the local feature self-test guide instead of text. */
  kind?: "tour";
  role: "user" | "assistant";
  text: string;
  at: string;
  payload?: ChatResponse;
  /** Asked and answered by voice. */
  via?: "voice";
  /** Voice answers carry these directly (the full payload stays server-side). */
  insights?: string[];
  ai?: ChatResponse["ai"];
};

type VoiceControls = Omit<ReturnType<typeof useVoiceSession>, "start"> & {
  available: boolean;
  /** "agent": LiveKit voice agent. "browser": the browser's own speech, no server. */
  mode: "agent" | "browser";
  options: VoiceConfig["voices"];
  chosen: string;
  onChoose: (voice: string) => void;
  onStart: () => void;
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

function subscribeStorage(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener("fintwin-voice-pref", callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("fintwin-voice-pref", callback);
  };
}

function useVoicePref() {
  const saved = useSyncExternalStore(
    subscribeStorage,
    () => window.localStorage.getItem(VOICE_PREF_KEY),
    () => null,
  );
  const save = useCallback((voice: string) => {
    window.localStorage.setItem(VOICE_PREF_KEY, voice);
    window.dispatchEvent(new Event("fintwin-voice-pref"));
  }, []);
  return [saved, save] as const;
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

  // ---- Voice chat ----
  // With a LiveKit voice agent configured, voice runs through it. Otherwise it
  // runs free in the browser (Web Speech API), answered by the same endpoint.
  const voiceConfig = useQuery({
    queryKey: ["voice-config"],
    queryFn: api.voiceConfig,
    enabled: signedIn,
    staleTime: 5 * 60_000,
    retry: 1,
  });
  const voiceOptions = useMemo(
    () => (voiceConfig.data?.enabled ? voiceConfig.data.voices : []),
    [voiceConfig.data],
  );
  const agentVoice = voiceOptions.length > 0;
  const browserCapable = useSyncExternalStore(noSubscribe, browserVoiceAvailable, () => false);
  const browserMode = signedIn && !agentVoice && !voiceConfig.isLoading && browserCapable;
  const browserVoices = useBrowserVoices(browserMode);
  const menuOptions = agentVoice ? voiceOptions : browserVoices;
  const [savedVoice, saveVoice] = useVoicePref();
  const chosenVoice = pickVoice(
    savedVoice,
    menuOptions.map((item) => item.id),
    agentVoice ? (voiceConfig.data?.default_voice ?? "Kore") : (browserVoices[0]?.id ?? ""),
  );

  // Only a verified answer from the user's data becomes a chat entry: exactly one
  // question and one reply per spoken turn. Small talk, unclear audio, off-topic
  // refusals and errors are spoken and shown briefly in the voice bar instead.
  const onVoiceAnswer = useCallback((event: VoiceAnswerEvent) => {
    const at = clockLabel();
    if (event.conversation_id) setConversationId(event.conversation_id);
    setMessages((current) => [
      ...current,
      { role: "user", text: event.question, at, via: "voice" },
      { role: "assistant", text: event.answer, at, via: "voice", insights: event.insights, ai: event.ai },
    ]);
  }, []);
  const agentSession = useVoiceSession({ onAnswer: onVoiceAnswer });
  const browserSession = useBrowserVoice({ onAnswer: onVoiceAnswer });
  const voiceSession = agentVoice ? agentSession : browserSession;
  const { start: startVoice } = voiceSession;
  const { stop: stopAgentVoice } = agentSession;
  const { stop: stopBrowserVoice } = browserSession;
  const stopVoice = useCallback(async () => {
    await Promise.all([stopAgentVoice(), stopBrowserVoice()]);
  }, [stopAgentVoice, stopBrowserVoice]);
  const voice: VoiceControls = {
    ...voiceSession,
    available: signedIn && (agentVoice || browserMode),
    mode: agentVoice ? "agent" : "browser",
    options: menuOptions,
    chosen: chosenVoice,
    onChoose: saveVoice,
    onStart: () => void startVoice({ voice: chosenVoice, conversationId }),
  };

  // Signing out ends any live voice session (the mic must not outlive the account).
  useEffect(() => {
    if (!signedIn) void stopVoice();
  }, [signedIn, stopVoice]);

  // Closing the panel hides the voice controls, so it also ends voice chat:
  // the microphone is never live without a visible way to stop it.
  const closePanel = useCallback(() => {
    setOpen(false);
    void stopVoice();
  }, [stopVoice]);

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
        onClose={closePanel}
        voice={voice}
        messages={messages}
        pending={chat.isPending}
        draft={draft}
        onDraft={setDraft}
        onAsk={ask}
      />
      <ChatLauncher
        open={open}
        hidden={open && fullscreen}
        onToggle={() => (open ? closePanel() : setOpen(true))}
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
  voice,
}: {
  open: boolean;
  fullscreen: boolean;
  signedIn: boolean;
  onClose: () => void;
  voice: VoiceControls;
  messages: ChatMessage[];
  pending: boolean;
  draft: string;
  onDraft: (value: string) => void;
  onAsk: (value: string) => void;
}) {
  const threadRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const pathname = usePathname();
  const [voiceMenuOpen, setVoiceMenuOpen] = useState(false);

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
        {voice.available && voice.options.length > 0 ? (
          <div className="relative">
            <button
              type="button"
              onClick={() => setVoiceMenuOpen((current) => !current)}
              aria-label="Voice settings"
              aria-expanded={voiceMenuOpen}
              aria-controls="ft-voice-menu"
              className="ft-chat-close"
            >
              <Settings2 className="h-4 w-4" />
            </button>
            {voiceMenuOpen ? (
              <VoiceMenu
                voice={voice}
                onDone={() => setVoiceMenuOpen(false)}
              />
            ) : null}
          </div>
        ) : null}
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
                voice={message.via === "voice"}
              />
            ) : (
              <AssistantBubble key={`${message.role}-${index}`} at={message.at} voice={message.via === "voice"}>
                <p className={message.error ? "text-rose-600 dark:text-rose-400" : undefined}>{message.text}</p>
                {(message.payload?.insights ?? message.insights)?.length ? (
                  <div className="mt-3">
                    <p className="font-semibold">Key takeaways:</p>
                    <ul className="mt-1 space-y-1 text-slate-600 dark:text-zinc-300">
                      {(message.payload?.insights ?? message.insights ?? []).map((item) => (
                        <li key={item} className="flex gap-2">
                          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-violet-500" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
                {/* A greeting or a goodbye isn't computed from data: no provenance badge. */}
                {(message.payload?.ai ?? message.ai) && (message.payload?.ai ?? message.ai)!.mode !== "smalltalk" ? (
                  <AnswerProvenance ai={(message.payload?.ai ?? message.ai)!} />
                ) : null}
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
          {voice.active || voice.notice ? <VoiceBar voice={voice} /> : null}
          <div className="ft-chat-suggestions" hidden={voice.active}>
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
              placeholder={voice.active ? "Speak, or type a question..." : "Ask anything about your finances..."}
              aria-label="Ask FinTwin AI"
            />
            {/* While a session runs, its controls (mute, end) live in the voice bar. */}
            {voice.available && !voice.active ? (
              <button
                type="button"
                onClick={voice.onStart}
                aria-label="Talk to FinTwin AI"
                title="Talk instead of typing"
                className="ft-chat-mic"
              >
                <Mic className="h-4 w-4" />
              </button>
            ) : null}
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

function VoiceTag() {
  return (
    <span className="mr-1 inline-flex items-center gap-0.5 align-[-1px] text-[10px] font-semibold uppercase tracking-wide opacity-75">
      <Mic className="h-3 w-3" aria-hidden />
      <span className="sr-only">Spoken</span>
    </span>
  );
}

function AssistantBubble({
  children,
  at,
  voice = false,
}: {
  children: ReactNode;
  at: string;
  voice?: boolean;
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
            {voice ? <VoiceTag /> : null}
            {at}
          </p>
        ) : null}
      </div>
    </div>
  );
}

function UserBubble({ text, at, voice = false }: { text: string; at: string; voice?: boolean }) {
  return (
    <div className="flex items-start justify-end gap-2">
      <div className="min-w-0 max-w-[85%] rounded-2xl rounded-tr-md bg-violet-600 px-3 py-2 text-[13px] leading-relaxed text-white">
        {text}
        {at ? (
          <p className="mt-1 text-right text-[10px] text-violet-200">
            {voice ? <VoiceTag /> : null}
            {at}
          </p>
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
  // A refusal is not an answer: never badge it as "computed from your records".
  const refused = ai.mode === "blocked" || ai.mode === "out_of_scope";
  const label =
    ai.mode === "llm"
      ? `Worded by ${ai.provider ?? "AI"} · figures verified`
      : ai.mode === "blocked"
        ? "Safety filter · instructions ignored"
        : ai.mode === "out_of_scope"
          ? "Outside FinTwin's scope · not answered"
          : "Computed from your records";
  const tone =
    ai.mode === "llm"
      ? "bg-violet-50 text-violet-700 ring-violet-200 dark:bg-violet-500/10 dark:text-violet-300 dark:ring-violet-500/30"
      : refused
        ? "bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/30"
        : "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/30";
  const title =
    ai.mode === "llm"
      ? `Every number was checked against your data before display.${ai.usage ? ` ${ai.usage.input_tokens + ai.usage.output_tokens} tokens.` : ""}`
      : ai.reason ?? "Deterministic answer from FinTwin's own calculations.";
  return (
    <p className="mt-3">
      <span title={title} className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-semibold ring-1 ${tone}`}>
        <span aria-hidden>{ai.mode === "llm" ? "✦" : refused ? "!" : "✓"}</span>
        {label}
      </span>
    </p>
  );
}

/** Live voice session controls, or the last voice notice. */
function VoiceBar({ voice }: { voice: VoiceControls }) {
  if (!voice.active && voice.notice) {
    return (
      <div
        role={voice.notice.tone === "error" ? "alert" : "status"}
        className="ft-voice-notice"
        data-tone={voice.notice.tone}
      >
        <p className="min-w-0 flex-1">{voice.notice.text}</p>
        <button type="button" onClick={voice.clearNotice} aria-label="Dismiss" className="ft-voice-icon-btn">
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  }
  const label = statusLabel(voice.status, voice.agentState);
  const speaking = voice.status === "live" && voice.agentState === "speaking";
  const listening = voice.status === "live" && !speaking && voice.agentState !== "thinking";
  return (
    <div className="ft-voice-bar" data-state={voice.status === "live" ? voice.agentState : voice.status}>
      <span className="ft-voice-orb" aria-hidden>
        <AudioLines className="h-4 w-4" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 text-[12.5px] font-semibold" aria-live="polite">
          <span className="truncate">{voice.muted && listening ? "Muted" : label}</span>
          {voice.startedAt ? <Elapsed since={voice.startedAt} /> : null}
        </p>
        {voice.liveNote && !voice.caption ? (
          <LiveNoteLine note={voice.liveNote} />
        ) : (
          <p className="truncate text-[11.5px] opacity-75" aria-live="off">
            {voice.caption || (listening && !voice.muted ? "Ask about spending, savings or a what-if." : "\u00a0")}
          </p>
        )}
      </div>
      {voice.audioBlocked ? (
        <button type="button" onClick={() => void voice.unlockAudio()} className="ft-voice-chip">
          <Volume2 className="h-3.5 w-3.5" /> Enable sound
        </button>
      ) : null}
      <button
        type="button"
        onClick={() => void voice.toggleMute()}
        aria-label={voice.muted ? "Unmute microphone" : "Mute microphone"}
        aria-pressed={voice.muted}
        className="ft-voice-icon-btn"
        disabled={voice.status !== "live" && voice.status !== "reconnecting"}
      >
        {voice.muted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
      </button>
      <button
        type="button"
        onClick={() => void voice.stop()}
        aria-label="End voice chat"
        className="ft-voice-icon-btn ft-voice-end"
      >
        <PhoneOff className="h-4 w-4" />
      </button>
    </div>
  );
}

/** A spoken turn that isn't in the chat: what was heard, and why there's no answer. */
function LiveNoteLine({ note }: { note: LiveNote }) {
  const label = noticeLabel(note.kind);
  const detail = note.kind === "smalltalk" || !note.heard ? note.message : `“${note.heard}”`;
  return (
    <p className="ft-voice-note truncate text-[11.5px]" data-kind={note.kind} role="status" title={note.message}>
      {label ? <span className="ft-voice-note-label">{label}</span> : null}
      <span className="opacity-80">{detail}</span>
    </p>
  );
}

function Elapsed({ since }: { since: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  return (
    <span className="font-mono text-[11px] font-medium tabular-nums opacity-70" aria-hidden>
      {formatElapsed((now - since) / 1000)}
    </span>
  );
}

/** `browserVoiceAvailable` never changes while the page is open. */
function noSubscribe() {
  return () => undefined;
}

function VoiceMenu({ voice, onDone }: { voice: VoiceControls; onDone: () => void }) {
  return (
    <div id="ft-voice-menu" role="dialog" aria-label="Voice settings" className="ft-voice-menu">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-violet-600 dark:text-violet-300">
        Assistant voice
      </p>
      <div role="radiogroup" aria-label="Assistant voice" className="mt-1.5 grid gap-1">
        {voice.options.map((option) => {
          const selected = option.id === voice.chosen;
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => {
                voice.onChoose(option.id);
                onDone();
              }}
              className="ft-voice-option"
              data-selected={selected ? "" : undefined}
            >
              <span className="font-semibold">{option.id}</span>
              <span className="text-[11px] opacity-70">{option.style}</span>
              {selected ? <Check className="ml-auto h-3.5 w-3.5" aria-hidden /> : null}
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-[11px] leading-snug text-slate-500 dark:text-zinc-400">
        {voice.active
          ? "Applies to your next voice session."
          : voice.mode === "browser"
            ? "Tap the mic to talk. Your browser's built-in speech service turns your voice into text; FinTwin never records audio."
            : "Tap the mic to talk. It's only on while voice chat is open, and audio isn't recorded."}
      </p>
    </div>
  );
}
