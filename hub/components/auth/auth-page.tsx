import Image from "next/image";
import Link from "next/link";
import { Fraunces } from "next/font/google";
import { Suspense } from "react";
import { AuthForms } from "@/components/auth/auth-forms";
import { Logo } from "@/components/brand/logo";
import { ThemeToggle } from "@/components/shell/theme-toggle";

const display = Fraunces({
  subsets: ["latin"],
  variable: "--font-auth-display",
});

const COPY = {
  signin: {
    panelTitle: "FinTwin AI",
    panelBody: "One place for spending, cash flow, and decisions you can trust.",
    switchPrefix: "New here?",
    switchHref: "/register",
    switchLabel: "Create an account",
  },
  signup: {
    panelTitle: "FinTwin AI",
    panelBody: "Bring money clarity online — then ask, forecast, and simulate.",
    switchPrefix: "Already set up?",
    switchHref: "/login",
    switchLabel: "Sign in instead",
  },
} as const;

export function AuthPage({ mode }: { mode: "signin" | "signup" }) {
  const signup = mode === "signup";
  const copy = signup ? COPY.signup : COPY.signin;

  return (
    <div className={`${display.variable} ft-app ft-auth-shell ${signup ? "ft-auth-shell--signup" : "ft-auth-shell--signin"}`}>
      <div role="main" id="main-content" tabIndex={-1} className={`ft-auth-stage ${signup ? "ft-auth-stage--flip" : ""}`}>
        <section className="ft-auth-panel" aria-label={signup ? "Sign up" : "Sign in"}>
          <header className="ft-auth-top">
            <Link href="/" className="ft-auth-brand" aria-label="FinTwin AI home">
              <Logo />
            </Link>
            <ThemeToggle />
          </header>

          <div className="ft-auth-main">
            <h1 className="sr-only">{signup ? "Sign up" : "Sign in"}</h1>

            <div className="ft-auth-form-wrap">
              <Suspense fallback={<p className="ft-auth-loading">Loading form…</p>}>
                <AuthForms initialMode={mode} variant="page" />
              </Suspense>
            </div>

            <p className="ft-auth-switch">
              {copy.switchPrefix}{" "}
              <Link href={copy.switchHref} className="ft-auth-switch-link">
                {copy.switchLabel}
              </Link>
            </p>
          </div>
        </section>

        <aside className="ft-auth-visual">
          {/* Whole illustration on its own white background: no crop, no dark overlay. */}
          <div className="ft-auth-visual-art">
            <Image
              src="/Work_7.webp"
              alt="Person working at a laptop"
              fill
              priority
              sizes="(max-width: 680px) 100vw, 50vw"
              className="ft-auth-visual-img"
            />
          </div>
          <div className="ft-auth-visual-content">
            <p className="ft-auth-visual-brand">{copy.panelTitle}</p>
            <p className="ft-auth-visual-copy">{copy.panelBody}</p>
          </div>
        </aside>
      </div>
    </div>
  );
}
