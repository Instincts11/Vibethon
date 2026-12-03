import Link from "next/link";
import { Logo } from "@/components/brand/logo";

export default function LoginPage() {
  return (
    <div className="ft-page grid min-h-screen place-items-center px-4">
      <div className="ft-card w-full max-w-md p-8">
        <Logo />
        <h1 className="mt-6 text-2xl font-extrabold">Welcome back</h1>
        <p className="mt-2 text-sm text-slate-500">
          Clerk authentication is wired as the production path. Local demo mode opens the product without bank login or OTPs.
        </p>
        <Link
          href="/dashboard"
          className="mt-6 flex h-12 items-center justify-center rounded-full bg-violet-600 font-semibold text-white"
        >
          Continue with demo twin
        </Link>
        <p className="mt-4 text-center text-sm text-slate-500">
          New here?{" "}
          <Link href="/register" className="font-semibold text-violet-700">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
