"use client";

import { useRef, useState, type FormEvent } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/cn";

type Mode = "signin" | "signup";

export function AuthForms({
  initialMode = "signin",
  onSuccess,
  variant = "popup",
}: {
  initialMode?: Mode;
  onSuccess?: () => void;
  variant?: "popup" | "page";
}) {
  const { signIn, signUp, signInDemo } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [mode, setMode] = useState<Mode>(initialMode);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  // Synchronous guard: blocks repeat submits (held Enter, double clicks) before
  // React re-renders the disabled button, and while the post-login route loads.
  const inFlight = useRef(false);
  const page = variant === "page";

  async function onTryDemo() {
    if (inFlight.current) return;
    setError(null);
    inFlight.current = true;
    setPending(true);
    try {
      await signInDemo();
      onSuccess?.();
      router.push("/dashboard");
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "Couldn't start the demo. Try again.";
      setError(message.toLowerCase().includes("failed to fetch") ? "Can't reach the FinTwin API. Start the backend and try again." : message);
      inFlight.current = false;
      setPending(false);
    }
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (inFlight.current) return;
    setError(null);
    if (mode === "signup") {
      if (fullName.trim().length < 2) {
        setError("Enter your name.");
        return;
      }
      if (password.length < 8) {
        setError("Use at least 8 characters.");
        return;
      }
      if (password !== confirm) {
        setError("Passwords do not match.");
        return;
      }
    }
    inFlight.current = true;
    setPending(true);
    let navigating = false;
    try {
      if (mode === "signup") await signUp(fullName.trim(), email.trim(), password);
      else await signIn(email.trim(), password);
      onSuccess?.();
      if (pathname === "/" || pathname === "/login" || pathname === "/register") {
        const next = searchParams.get("next");
        const safeNext = next && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
        navigating = true;
        router.push(safeNext);
      }
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "Something went wrong. Try again.";
      setError(message.toLowerCase().includes("failed to fetch") ? "Can't reach the FinTwin API. Start the backend and try again." : message);
    } finally {
      // Stay locked while the dashboard route loads; this form unmounts on arrival.
      if (!navigating) {
        inFlight.current = false;
        setPending(false);
      }
    }
  }

  return (
    <div className={page ? "ft-auth-form-page" : "ft-auth-form-popup"}>
      {page ? null : (
        <div className="grid grid-cols-2 rounded-full bg-violet-50 p-1 text-sm font-semibold dark:bg-white/5">
          <button
            type="button"
            className={cn(
              "rounded-full px-3 py-2",
              mode === "signin"
                ? "bg-white text-violet-700 shadow-sm dark:bg-zinc-100 dark:text-zinc-900"
                : "text-slate-500 dark:text-zinc-400",
            )}
            onClick={() => {
              setMode("signin");
              setError(null);
            }}
          >
            Sign in
          </button>
          <button
            type="button"
            className={cn(
              "rounded-full px-3 py-2",
              mode === "signup"
                ? "bg-white text-violet-700 shadow-sm dark:bg-zinc-100 dark:text-zinc-900"
                : "text-slate-500 dark:text-zinc-400",
            )}
            onClick={() => {
              setMode("signup");
              setError(null);
            }}
          >
            Sign up
          </button>
        </div>
      )}
      <form className={page ? "ft-auth-fields" : "mt-4 space-y-3"} onSubmit={onSubmit}>
        {mode === "signup" ? (
          <Field page={page} label="Full name" value={fullName} onChange={setFullName} autoComplete="name" placeholder="Bhanu Priya" />
        ) : null}
        <Field page={page} label="Email" type="email" value={email} onChange={setEmail} autoComplete="email" placeholder="you@email.com" />
        <Field
          page={page}
          label="Password"
          type="password"
          value={password}
          onChange={setPassword}
          autoComplete={mode === "signup" ? "new-password" : "current-password"}
          placeholder={mode === "signup" ? "At least 8 characters" : "Your password"}
        />
        {mode === "signup" ? (
          <Field
            page={page}
            label="Confirm password"
            type="password"
            value={confirm}
            onChange={setConfirm}
            autoComplete="new-password"
            placeholder="Repeat password"
          />
        ) : null}
        {error ? <p className={page ? "ft-auth-error" : "text-sm text-rose-600 dark:text-rose-400"}>{error}</p> : null}
        <button
          type="submit"
          disabled={pending}
          className={
            page
              ? "ft-auth-submit"
              : "flex h-11 w-full items-center justify-center rounded-full bg-violet-600 font-semibold text-white disabled:opacity-60 dark:bg-white dark:text-black dark:hover:bg-zinc-200"
          }
        >
          {pending ? "Please wait…" : mode === "signup" ? "Create account" : "Sign in"}
        </button>
      </form>
      <p className="mt-3 text-center text-sm text-slate-500 dark:text-zinc-400">
        Just looking?{" "}
        <button
          type="button"
          onClick={onTryDemo}
          disabled={pending}
          className="font-semibold text-violet-700 underline-offset-4 hover:underline disabled:opacity-60 dark:text-violet-300"
        >
          Try the demo — no sign-up
        </button>
      </p>
      <p className={page ? "ft-auth-note" : "mt-3 text-xs leading-5 text-slate-500 dark:text-zinc-400"}>
        This password is only for your FinTwin account. Bank passwords, UPI PINs, OTPs, and CVVs are never collected.
      </p>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  autoComplete,
  placeholder,
  page = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  autoComplete: string;
  placeholder: string;
  page?: boolean;
}) {
  if (page) {
    return (
      <label className="ft-auth-field">
        <span className="ft-auth-label">{label}</span>
        <input
          required
          type={type}
          value={value}
          autoComplete={autoComplete}
          placeholder={placeholder}
          onChange={(event) => onChange(event.target.value)}
          className="ft-auth-input"
        />
      </label>
    );
  }

  return (
    <label className="block text-sm font-semibold text-slate-700 dark:text-zinc-200">
      {label}
      <input
        required
        type={type}
        value={value}
        autoComplete={autoComplete}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        className="mt-1 w-full rounded-2xl bg-violet-50/80 px-3 py-2.5 font-medium text-slate-900 outline-none ring-1 ring-violet-100 placeholder:font-normal placeholder:text-slate-400 focus:ring-violet-400 dark:bg-white/5 dark:text-zinc-50 dark:ring-white/10 dark:placeholder:text-zinc-500 dark:focus:ring-violet-400"
      />
    </label>
  );
}
