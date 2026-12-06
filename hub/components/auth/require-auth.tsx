"use client";

import { useRouter, usePathname } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useAuth } from "@/lib/auth";

export function RequireAuth({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const ready = status === "authenticated";

  useEffect(() => {
    if (status !== "anonymous") return;
    const next = pathname && pathname !== "/login" ? `?next=${encodeURIComponent(pathname)}` : "";
    router.replace(`/login${next}`);
  }, [pathname, router, status]);

  return (
    <>
      {!ready ? (
        <div className="grid min-h-[50vh] place-items-center px-4">
          <p className="text-sm font-semibold text-slate-500 dark:text-zinc-400">
            {status === "loading" ? "Checking your session…" : "Redirecting to sign in…"}
          </p>
        </div>
      ) : null}
      {/* Keep the route segment mounted so Instant Navigation validation can see it. */}
      <div className={ready ? undefined : "hidden"} aria-hidden={!ready}>
        {children}
      </div>
    </>
  );
}
