import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { AuthForms } from "@/components/auth/auth-forms";
import { Logo } from "@/components/brand/logo";
import { ThemeToggle } from "@/components/shell/theme-toggle";

export function AuthPage({ mode }: { mode: "signin" | "signup" }) {
  const signup = mode === "signup";

  return (
    <div className={`ft-app ${signup ? "bg-[var(--ft-auth-alt)]" : "bg-[var(--ft-auth)]"}`}>
      <div className="ft-auth-grid grid min-h-screen lg:grid-cols-2">
        <section className={`ft-auth-form relative flex flex-col px-5 py-8 sm:px-10 lg:px-16 ${signup ? "lg:order-last" : ""}`}>
          <div className="flex items-center justify-between gap-3">
            <Logo />
            <ThemeToggle />
          </div>
          <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-8">
            <p className={`text-sm font-semibold ${signup ? "text-fuchsia-700 dark:text-fuchsia-300" : "text-violet-600 dark:text-violet-300"}`}>
              {signup ? "New account" : "Welcome back"}
            </p>
            <h1 className="ft-auth-title mt-2 text-4xl font-extrabold tracking-tight text-slate-900 dark:text-zinc-50">
              {signup ? "Sign up" : "Sign in"}
            </h1>
            <p className="mt-3 text-sm leading-6 text-slate-500 dark:text-zinc-400">
              {signup
                ? "Add your basic details to create a FinTwin account. You only see the books you add."
                : "Enter your email and password to open your own financial twin."}
            </p>

            <div
              className={`mt-8 rounded-[28px] p-5 sm:p-7 ${
                signup
                  ? "bg-white shadow-[0_18px_50px_rgba(76,29,149,0.08)] ring-1 ring-violet-100 dark:bg-[#111113] dark:shadow-none dark:ring-white/10"
                  : "bg-violet-50/50 ring-1 ring-violet-100 dark:bg-white/5 dark:ring-white/10"
              }`}
            >
              <Suspense fallback={<p className="text-sm text-slate-500 dark:text-zinc-400">Loading form…</p>}>
                <AuthForms initialMode={mode} variant="page" />
              </Suspense>
            </div>

            <p className="mt-6 text-sm text-slate-500 dark:text-zinc-400">
              {signup ? (
                <>
                  Already have an account?{" "}
                  <Link href="/login" className="font-semibold text-violet-700 dark:text-violet-300">
                    Go to sign in
                  </Link>
                </>
              ) : (
                <>
                  Need an account?{" "}
                  <Link href="/register" className="font-semibold text-violet-700 dark:text-violet-300">
                    Go to sign up
                  </Link>
                </>
              )}
            </p>
          </div>
        </section>

        <aside
          className={`relative flex min-h-64 items-center justify-center overflow-hidden lg:min-h-screen ${
            signup ? "bg-[var(--ft-auth-panel-alt)]" : "bg-[var(--ft-auth-panel)]"
          }`}
        >
          <div
            className={`pointer-events-none absolute -left-10 top-10 h-56 w-56 rounded-full blur-3xl ${
              signup ? "bg-rose-300/50 dark:bg-rose-500/20" : "bg-violet-300/50 dark:bg-violet-500/20"
            }`}
          />
          <div
            className={`pointer-events-none absolute bottom-0 right-0 h-72 w-72 rounded-full blur-3xl ${
              signup ? "bg-fuchsia-200/70 dark:bg-fuchsia-500/15" : "bg-fuchsia-200/60 dark:bg-fuchsia-500/15"
            }`}
          />
          <div className="relative z-10 w-full max-w-xl px-6 py-8 lg:px-12">
            <Image
              src="/Work_7.jpg"
              alt="Person launching a project from a laptop"
              width={1200}
              height={1200}
              priority
              className="h-auto w-full object-contain dark:brightness-95 dark:contrast-105"
            />
            <p className={`mt-4 text-center text-sm font-semibold ${signup ? "text-fuchsia-800 dark:text-fuchsia-200" : "text-violet-800 dark:text-violet-200"}`}>
              {signup ? "Start your twin with the details that matter." : "Pick up where your finances left off."}
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
