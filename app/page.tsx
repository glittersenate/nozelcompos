import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { MobileMenu } from "@/app/_components/MobileMenu";
import { Footer } from "@/components/footer";
import { LazyVideoPlayer } from "@/components/lazy-video-player";

const CHECKS = [
  "Minimum wage (city and regional-aware — SF, LA, NYC, Long Island/Westchester, and statewide floors)",
  "Overtime — daily and weekly thresholds across all covered states",
  "Meal and rest period premiums — CA Wage Orders, NY spread-of-hours, and federal FLSA",
  "Paystub itemization — state-specific itemization requirements",
  "Second meal period — shifts over 10 hours (CA) and analogous state rules",
  "Itemized wage deductions — state-specific deduction rules",
  "Final paycheck timing — state-specific termination pay deadlines",
  "Misclassification signals — 1099 vs. W-2 heuristics against hours and control",
];

const STATS = [
  { value: "4", label: "states covered" },
  { value: "10+", label: "checks per state" },
  { value: "10+", label: "checks per payroll run" },
];

const FAQS = [
  {
    q: "Do you handle multiple states?",
    a: "Yes. Nozel supports California, New York, Ohio, and Pennsylvania compliance. Each jurisdiction is modeled in depth, from local minimum wage ordinances to state-specific overtime thresholds.",
  },
  {
    q: "How do you keep up with labor law changes?",
    a: "Every check is grounded in the CA Labor Code, NY Labor Law, Ohio Revised Code, and PA statutes, refreshed weekly. Your report cites the exact section that applies to each finding so you can verify it yourself before acting on it.",
  },
  {
    q: "How long does a check take?",
    a: "Most checks complete in under a minute for a single pay period. A 12-month export typically takes 3–5 minutes. The actual time is spent reviewing flagged items, not waiting on the engine.",
  },
  {
    q: "Do you sign a BAA or DPA?",
    a: "Yes. We sign a Data Processing Agreement before any payroll data is uploaded, and we're happy to align with your security review. Email hello@nozel.io and we'll send the standard paperwork same day.",
  },
  {
    q: "Will Nozel make changes to my payroll?",
    a: "No. Nozel flags issues and proposes corrections — you and your payroll provider decide whether to apply them. We surface the calculation; you decide.",
  },
  {
    q: "What does Nozel cost?",
    a: "Pricing is calibrated per workspace — payroll volume, number of entities, and how often you run checks. We'll walk through it on the call.",
  },
];

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <MobileMenu />

      <main className="flex-1">
        {/* Hero */}
        <section className="relative border-b border-border">
          <div className="mx-auto max-w-4xl px-6 pt-16 pb-12 sm:pt-20 sm:pb-16 lg:pt-24 lg:pb-24">
            <div className="animate-fade-up space-y-8">
              <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
                U.S. payroll compliance
              </p>
              <h1 className="text-4xl font-medium leading-[1.05] tracking-tight text-foreground sm:text-5xl lg:text-6xl">
                U.S. Payroll compliance.
                <br />
                Checked before it
                <br />
                becomes expensive.
              </h1>
              <p className="max-w-2xl text-balance text-base text-muted-foreground sm:text-lg">
                We flag wage, hour, and misclassification issues against your actual payroll export — before they turn into penalties, back pay, or an audit. Now covering California, New York, Ohio, and Pennsylvania.
              </p>
              <div className="flex flex-col items-start gap-5 pt-2 sm:flex-row sm:items-center">
                <Button asChild size="lg" className="group">
                  <Link href="/book-demo">
                    Book a demo
                    <span
                      aria-hidden
                      className="ml-2 inline-block transition-transform group-hover:translate-x-0.5"
                    >
                      →
                    </span>
                  </Link>
                </Button>
                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">
                    30 min · no prep · we'll show you a real finding on your
                    stack.
                  </p>
                  <Link
                    href="/sign-in"
                    className="text-sm text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
                  >
                    Already a customer? Sign in
                  </Link>
                </div>
              </div>

              {/* Autoplaying, unpausable premium demo video */}
              <div className="pt-8">
                <div className="relative overflow-hidden rounded-lg border border-border/80 bg-muted/20 shadow-2xl shadow-black/40">
                  <LazyVideoPlayer />
                </div>
              </div>
            </div>
          </div>

          {/* Stat strip */}
          <div className="border-t border-border">
            <div className="mx-auto grid max-w-4xl grid-cols-1 divide-y divide-border px-6 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
              {STATS.map((stat) => (
                <div
                  key={stat.label}
                  className="flex flex-col items-start gap-1 py-6 sm:items-center sm:py-8"
                >
                  <span className="font-mono text-2xl font-medium tabular-nums text-foreground sm:text-3xl">
                    {stat.value}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {stat.label}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Scroll marker */}
          <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center">
            <span
              aria-hidden
              className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground/60"
            >
              scroll ↓
            </span>
          </div>
        </section>

        {/* How it works */}
        <section
          id="how-it-works"
          className="border-b border-border"
        >
          <div className="mx-auto max-w-6xl px-6 py-24 sm:py-32 lg:py-40">
            <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
              How it works
            </p>
            <h2 className="mt-3 max-w-2xl text-balance text-2xl font-medium tracking-tight sm:text-3xl">
              Three steps. The work is on us.
            </h2>

            <ol className="mt-16 grid gap-12 sm:grid-cols-3">
              {[
                {
                  n: "01",
                  title: "Drop in your payroll export",
                  body: "CSV from ADP, Gusto, QuickBooks, Rippling, or a provider we haven't seen yet. We map the columns once; you don't do it again.",
                },
                {
                  n: "02",
                  title: "We check state and federal rules",
                  body: "Minimum wage, overtime, meal and rest premiums, paystub itemization, second-meal, final-paycheck timing, and misclassification signals — checked against current state and federal rules across our four covered jurisdictions.",
                },
                {
                  n: "03",
                  title: "You get fixes you can export",
                  body: "Every flagged item comes with the rule, the citation, and a correction you can paste back into payroll. Or hand to your provider.",
                },
              ].map((step) => (
                <li key={step.n} className="space-y-3">
                  <p className="font-mono text-xs text-muted-foreground">
                    {step.n}
                  </p>
                  <h3 className="text-base font-medium">{step.title}</h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {step.body}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Who this is for */}
        <section
          id="who"
          className="border-b border-border"
        >
          <div className="mx-auto max-w-4xl px-6 py-24 sm:py-32 lg:py-40">
            <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
              Who this is for
            </p>
            <h2 className="mt-3 text-balance text-2xl font-medium tracking-tight sm:text-3xl">
              Built for the person who owns the bill.
            </h2>
            <p className="mt-8 text-base leading-relaxed text-muted-foreground">
              Head of People, Head of Finance, or founder-operator at a U.S. employer with 50–500 employees. You don't have a payroll lawyer on retainer. You're the one who gets the call when an issue lands — and you don't want to find out about it from a state labor agency.
            </p>
            <p className="mt-6 text-base leading-relaxed text-muted-foreground">
              Nozel is the weekly check that runs in the background while you
              run the company. If something is off, you know on Monday, not in
              October.
            </p>
          </div>
        </section>

        {/* What we check */}
        <section
          id="coverage"
          className="border-b border-border"
        >
          <div className="mx-auto max-w-4xl px-6 py-24 sm:py-32 lg:py-40">
            <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
              What we check
            </p>
            <h2 className="mt-3 text-balance text-2xl font-medium tracking-tight sm:text-3xl">
              Four jurisdictions, in depth.
            </h2>
            <p className="mt-8 text-base text-muted-foreground">
              Nozel covers the rules that drive the largest payroll exposure across California, New York, Ohio, and Pennsylvania. Each check cites the controlling statute or wage order so your team can verify the finding before acting.
            </p>
            <ul className="mt-12 space-y-3 text-sm leading-relaxed text-foreground">
              {CHECKS.map((check) => (
                <li key={check} className="flex gap-4">
                  <span aria-hidden className="select-none text-muted-foreground">
                    ·
                  </span>
                  <span>{check}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* An example report */}
        <section
          id="report"
          className="border-b border-border"
        >
          <div className="mx-auto max-w-4xl px-6 py-24 sm:py-32 lg:py-40">
            <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
              An example report
            </p>
            <h2 className="mt-3 text-balance text-2xl font-medium tracking-tight sm:text-3xl">
              What a check actually returns.
            </h2>
            <p className="mt-8 text-base text-muted-foreground">
              Every check returns a structured, exportable list of findings with
              citations and a suggested correction. Each row shows the
              violation and the exact fix.
            </p>

            <div className="mt-12 overflow-hidden rounded-md border border-border bg-card">
              <div className="border-b border-border px-5 py-3 font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
                nozel · acme-roofing · 2026-04-18
              </div>
              <div className="divide-y divide-border font-mono text-xs">
                {[
                  {
                    id: "EMP-0421",
                    kind: "Overtime (8h)",
                    severity: "HIGH",
                    amount: "$612.00",
                    cite: "Labor Code §510",
                    before: "44.0 hrs · $24.00/hr · $1,056.00",
                    after: "44.0 hrs · $24.00/hr + 4.0 OT @ $36.00 · $1,200.00",
                  },
                  {
                    id: "EMP-1108",
                    kind: "Min wage",
                    severity: "MED",
                    amount: "$144.00",
                    cite: "Labor Code §1182.12",
                    before: "164.0 hrs · $15.50/hr · $2,542.00",
                    after: "164.0 hrs · $16.00/hr · $2,624.00",
                  },
                  {
                    id: "EMP-0334",
                    kind: "Meal premium",
                    severity: "LOW",
                    amount: "$36.00",
                    cite: "IWC Wage Order §4",
                    before: "1 missed meal · 0 premium",
                    after: "1 missed meal · +1 hr @ $24.00 · $24.00",
                  },
                ].map((row) => (
                  <div key={row.id} className="px-5 py-4 space-y-2">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-foreground">
                      <span className="text-muted-foreground">{row.id}</span>
                      <span aria-hidden className="text-border">·</span>
                      <span>{row.kind}</span>
                      <span aria-hidden className="text-border">·</span>
                      <span
                        className={
                          row.severity === "HIGH"
                            ? "text-foreground"
                            : "text-muted-foreground"
                        }
                      >
                        {row.severity}
                      </span>
                      <span aria-hidden className="text-border">·</span>
                      <span className="text-foreground">{row.amount}</span>
                      <span aria-hidden className="text-border">·</span>
                      <span className="text-muted-foreground">{row.cite}</span>
                    </div>
                    <div className="grid gap-1 pl-4 text-[11px] sm:grid-cols-2">
                      <div>
                        <span className="text-muted-foreground">before · </span>
                        <span className="text-foreground/80">{row.before}</span>
                      </div>
                      <div>
                        <span className="text-foreground">after · </span>
                        <span className="text-foreground">{row.after}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              <div className="flex flex-col gap-3 border-t border-border px-5 py-3 text-[11px] text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
                <p className="font-mono">
                  3 findings · 1 high · 1 med · 1 low
                </p>
                <Link
                  href="/book-demo"
                  className="font-mono text-foreground underline-offset-4 hover:underline"
                >
                  View full report →
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Security */}
        <section
          id="security"
          className="border-b border-border"
        >
          <div className="mx-auto max-w-4xl px-6 py-24 sm:py-32 lg:py-40">
            <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
              Security
            </p>
            <h2 className="mt-3 text-balance text-2xl font-medium tracking-tight sm:text-3xl">
              How your data is handled.
            </h2>
            <dl className="mt-12 space-y-8 text-sm leading-relaxed">
              <div>
                <dt className="font-medium">Encrypted in transit and at rest.</dt>
                <dd className="mt-1 text-muted-foreground">
                  TLS 1.2+ on every request; AES-256 for stored data. Your
                  payroll export never leaves our infrastructure in plaintext.
                </dd>
              </div>
              <div>
                <dt className="font-medium">Never used for model training.</dt>
                <dd className="mt-1 text-muted-foreground">
                  Your files are processed for the check you ran, then
                  discarded. They are not retained for fine-tuning, evaluation,
                  or any other model work — ours or anyone else's.
                </dd>
              </div>
              <div>
                <dt className="font-medium">Deletable on request.</dt>
                <dd className="mt-1 text-muted-foreground">
                  Files are deleted after each check, or sooner on request.
                  Email{" "}
                  <a
                    href="mailto:hello@nozel.io"
                    className="underline-offset-4 hover:underline"
                  >
                    hello@nozel.io
                  </a>{" "}
                  and we'll action it the same business day.
                </dd>
              </div>
            </dl>
          </div>
        </section>

        {/* CTA strip */}
        <section className="border-b border-border">
          <div className="mx-auto max-w-4xl px-6 py-24 sm:py-32 lg:py-40">
            <h2 className="text-balance text-2xl font-medium tracking-tight sm:text-3xl">
              Book a demo.
            </h2>
            <p className="mt-6 max-w-2xl text-base text-muted-foreground">
              We'll walk through your stack and show you what Nozel catches in
              a sample of your payroll. 30 minutes, no prep, and you'll leave
              with at least one real finding.
            </p>
            <div className="mt-8">
              <Button asChild size="lg" className="group">
                <Link href="/book-demo">
                  Book a demo
                  <span
                    aria-hidden
                    className="ml-2 inline-block transition-transform group-hover:translate-x-0.5"
                  >
                    →
                  </span>
                </Link>
              </Button>
            </div>
            <p className="mt-6 text-sm text-muted-foreground">
              Pricing is calibrated per workspace — we'll walk through it on
              the call.
            </p>
          </div>
        </section>

        {/* FAQ */}
        <section
          id="faq"
          className="border-b border-border"
        >
          <div className="mx-auto max-w-4xl px-6 py-24 sm:py-32 lg:py-40">
            <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
              FAQ
            </p>
            <h2 className="mt-3 text-balance text-2xl font-medium tracking-tight sm:text-3xl">
              What teams ask first.
            </h2>
            <div className="mt-12 divide-y divide-border border-y border-border">
              {FAQS.map((faq) => (
                <details
                  key={faq.q}
                  className="group py-5"
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-6 text-base font-medium">
                    <span>{faq.q}</span>
                    <span
                      aria-hidden
                      className="font-mono text-xs text-muted-foreground transition-transform group-open:rotate-45"
                    >
                      +
                    </span>
                  </summary>
                  <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                    {faq.a}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}