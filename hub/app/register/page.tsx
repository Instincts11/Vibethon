import Link from "next/link";
import { Logo } from "@/components/brand/logo";

export default function RegisterPage() {
  return (
    <div className="ft-page grid min-h-screen place-items-center px-4">
      <div className="ft-card w-full max-w-md p-8">
        <Logo />
        <h1 className="mt-6 text-2xl font-extrabold">Create your FinTwin</h1>
        <p className="mt-2 text-sm text-slate-500">
          No bank passwords, UPI PINs, or OTPs are collected. You can start from manual entry or labeled synthetic demo data.
        </p>
        <Link
          href="/dashboard"
          className="mt-6 flex h-12 items-center justify-center rounded-full bg-violet-600 font-semibold text-white"
        >
          Start with demo data
        </Link>
        <p className="mt-4 text-center text-sm text-slate-500">
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-violet-700">
            Log in
          </Link>
        </p>
      </div>
    </div>
  );
}
