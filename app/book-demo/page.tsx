import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Book a demo — Nozel",
  description:
    "Tell us a little about your California payroll team. We'll be in touch.",
};

export default function BookDemoPage() {
  const calendlyUrl = process.env.NEXT_PUBLIC_CALENDLY_URL;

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
            We'll be in touch within one business day.
          </p>
        </div>

        {calendlyUrl ? (
          <iframe
            src={calendlyUrl}
            width="100%"
            height="630px"
            frameBorder="0"
            title="Book a demo"
          />
        ) : (
          <p className="text-sm text-muted-foreground">
            Scheduling is temporarily unavailable. Email{" "}
            <a
              href="mailto:hello@nozel.io"
              className="underline-offset-4 hover:underline"
            >
              hello@nozel.io
            </a>
            .
          </p>
        )}
      </main>
    </div>
  );
}