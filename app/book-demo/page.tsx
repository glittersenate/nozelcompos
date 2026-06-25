import type { Metadata } from "next";
import Link from "next/link";
import { IntakeForm } from "@/app/book-demo/_components/IntakeForm";
import { isBookDemoEnabled } from "@/lib/feature-flags";

export const metadata: Metadata = {
  title: "Book a demo — Nozel",
  description:
    "Tell us a little about your California payroll team. We'll be in touch within one business day.",
};

export default function BookDemoPage() {
  if (!isBookDemoEnabled()) {
    return (
      <div className="flex min-h-screen flex-col bg-background">
        <header className="border-b border-border">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
            <Link href="/" className="text-base font-medium tracking-tight">
              Nozel
            </Link>
          </div>
        </header>
        <main className="mx-auto flex max-w-xl flex-1 items-center px-6 py-24 text-center">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-muted-foreground">
              Paused
            </p>
            <h1 className="mt-3 text-2xl font-medium tracking-tight sm:text-3xl">
              Demo bookings are paused right now.
            </h1>
            <p className="mt-5 text-sm text-muted-foreground">
              If you'd like to talk to us, email{" "}
              <a
                href="mailto:hello@nozel.io"
                className="underline-offset-4 hover:underline"
              >
                hello@nozel.io
              </a>{" "}
              and we'll get back to you.
            </p>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link href="/" className="text-base font-medium tracking-tight">
            Nozel
          </Link>
          <Link
            href="/sign-in"
            className="text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            Sign in
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-xl flex-1 px-6 py-16 sm:py-20">
        <div className="mb-10 space-y-3">
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-muted-foreground">
            Book a demo
          </p>
          <h1 className="text-3xl font-medium tracking-tight sm:text-4xl">
            Tell us about your California payroll team.
          </h1>
          <p className="text-sm text-muted-foreground">
            Five short steps. We'll be in touch within one business day.
          </p>
        </div>

        <IntakeForm />
      </main>
    </div>
  );
}