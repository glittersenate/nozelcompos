import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Book a demo — Nozel",
  description:
    "Tell us a little about your California payroll team. We'll be in touch.",
};

export default function BookDemoPage() {
  const calendlyUrl = process.env.NEXT_PUBLIC_CALENDLY_URL;

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      {/* Header — exact DashboardNav chrome */}
      <header className="border-b border-border bg-background">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-5 sm:px-6 sm:py-4 lg:px-8">
          <Link href="/" className="flex items-center gap-2.5">
            <Image
              src="/logo.png"
              alt=""
              width={30}
              height={30}
              priority
              className="h-[30px] w-[30px] saturate-0 opacity-90"
            />
            <span className="text-base font-medium tracking-tight">Nozel</span>
          </Link>
          <Link
            href="/sign-in"
            className="text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            Sign in
          </Link>
        </div>
      </header>

      {/* Page content — scrollable, Calendly centred and independently scrollable */}
      <main className="flex flex-1 flex-col items-center px-6 py-16 sm:py-20 overflow-y-auto">
        <div className="w-full max-w-2xl space-y-10">
          {/* Copy block */}
          <div className="space-y-3">
            <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
              Book a demo
            </p>
            <h1 className="text-3xl font-medium tracking-tight sm:text-4xl">
              Tell us about your California payroll team.
            </h1>
            <p className="text-sm text-muted-foreground">
              We&apos;ll be in touch within one business day.
            </p>
          </div>

          {/* Calendly embed — centred, independently scrollable */}
          {calendlyUrl ? (
            <div className="rounded-md border border-border overflow-hidden">
              <iframe
                src={calendlyUrl}
                width="100%"
                height="680"
                frameBorder="0"
                scrolling="yes"
                title="Book a demo"
                className="block w-full"
                style={{ minHeight: 680 }}
              />
            </div>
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
        </div>
      </main>
    </div>
  );
}