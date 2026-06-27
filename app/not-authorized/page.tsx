import type { Metadata } from "next";
import Link from "next/link";
import { SignOutButton } from "@clerk/nextjs";

export const metadata: Metadata = {
  title: "Access Denied — Nozel",
  description: "Your account is not activated. Request access to proceed.",
};

export default function NotAuthorizedPage() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-950 text-slate-100 font-sans">
      {/* Header */}
      <header className="border-b border-slate-900 bg-slate-950/50 backdrop-blur-md sticky top-0 z-50">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link href="/" className="text-base font-medium tracking-tight text-slate-100 hover:text-white transition-colors">
            Nozel
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-6 py-24 sm:py-32">
        <div className="relative group rounded-3xl border border-slate-900 bg-slate-900/30 p-8 sm:p-12 backdrop-blur-xl shadow-2xl overflow-hidden">
          {/* Decorative glowing gradient */}
          <div className="absolute -top-40 -left-40 h-80 w-80 rounded-full bg-indigo-500/10 blur-3xl group-hover:bg-indigo-500/20 transition-all duration-700" />
          <div className="absolute -bottom-40 -right-40 h-80 w-80 rounded-full bg-violet-500/10 blur-3xl group-hover:bg-violet-500/20 transition-all duration-700" />

          <div className="relative space-y-8 text-center sm:text-left">
            <div className="space-y-3">
              <span className="inline-block font-mono text-[10px] uppercase tracking-[0.22em] text-indigo-400 border border-indigo-500/30 rounded-full px-3 py-1 bg-indigo-500/5">
                403 Forbidden
              </span>
              <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl text-white">
                Account not activated.
              </h1>
              <p className="text-sm leading-relaxed text-slate-400">
                Access to Nozel is currently invite-only. If your organization has not activated your account, or if you believe this is an error, please get in touch with our support team.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 pt-4">
              <a
                href="mailto:hello@nozel.io?subject=Request%20Nozel%20Access"
                className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white hover:bg-indigo-500 active:bg-indigo-700 transition-colors shadow-lg shadow-indigo-600/20 hover:shadow-indigo-500/30 active:shadow-indigo-700/10"
              >
                Contact Support
              </a>
              
              <SignOutButton>
                <button className="inline-flex items-center justify-center rounded-xl border border-slate-800 bg-slate-950 px-5 py-3 text-sm font-semibold text-slate-300 hover:bg-slate-900 hover:text-white transition-all">
                  Sign out
                </button>
              </SignOutButton>
            </div>
          </div>
        </div>

        {/* Footer info */}
        <p className="mt-8 text-center text-xs text-slate-500">
          Want to learn more?{" "}
          <Link href="/" className="underline underline-offset-4 hover:text-slate-300 transition-colors">
            Go back home
          </Link>
        </p>
      </main>
    </div>
  );
}
