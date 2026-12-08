"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/cn";

/**
 * One-click demo: signs the visitor into a fresh, pre-filled twin of their own
 * and opens the dashboard. Someone already signed in goes straight there.
 */
export function DemoButton({ className, children = "Watch Demo" }: { className?: string; children?: React.ReactNode }) {
  const router = useRouter();
  const { status, signInDemo } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const open = async () => {
    if (busy) return;
    setError(null);
    if (status === "authenticated") {
      router.push("/dashboard");
      return;
    }
    setBusy(true);
    try {
      await signInDemo();
      router.push("/dashboard");
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "Couldn't start the demo.";
      setError(
        message.toLowerCase().includes("failed to fetch")
          ? "Can't reach the FinTwin API. Start the backend and try again."
          : message,
      );
      setBusy(false);
    }
  };

  return (
    <span className="ft-demo-btn-wrap inline-flex flex-col gap-1.5">
      <button type="button" onClick={open} disabled={busy} aria-busy={busy} className={cn(className, busy && "cursor-wait opacity-80")}>
        {busy ? "Opening demo…" : children}
      </button>
      {error ? (
        <span role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
          {error}
        </span>
      ) : null}
    </span>
  );
}
