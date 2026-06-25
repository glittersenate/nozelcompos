import Link from "next/link";
import { Button } from "@/components/ui/button";
import { MobileMenu } from "@/app/_components/MobileMenu";
import { Footer } from "@/components/footer";

const CHECKS = [
  "Minimum wage (city-aware — SF, LA, San Jose, and statewide floors)",
  "Overtime — daily and weekly triggers under Labor Code §510",
  "Meal and rest period premiums — Wage Order §4 and §11",
  "Paystub itemization — Labor Code §226",
  "Second meal period — shifts over 10 hours",
  "Itemized wage deductions — Labor Code §226.2",
  "Final paycheck timing — Labor Code §201–203",
  "Misclassification signals — 1099 vs. W-2 heuristics against hours and control",
];

const FAQS = [
  {
    q: "Do you handle multiple states?",
    a: "No. Nozel checks California only. The California Labor Code and the Industrial Welfare Commission Wage Orders are dense enough that we'd rather be excellent at one jurisdiction than shallow at fifty.",
  },
  {
    q: "How do you keep up with labor law changes?",
    a: "Every check is grounded in the California Labor Code and the current Wage Orders, refreshed weekly. Your report cites the exact section that applies to each finding so you can verify it yourself before acting on it.",
  },
  {
    q: "Will Nozel make changes to my payroll?",
    a: "No. Nozel flags issues and proposes corrections — you and your payroll provider decide whether to apply them. We surface the calculation; you decide.",
  },
  {
    q: "How is my data handled?",
    a: "Encrypted in transit (TLS 1.2+) and at rest (AES-256). We never train models on your payroll data. Files are deleted after each check, or on request, whichever comes first.",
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
        <section className="border-b border-border">
          <div className="mx-auto max-w-3xl px-6 py-24 sm:py-32 lg:py-40">
            <div className="animate-fade-up space-y-7">
              <p className="font-mono text-xs uppercase tracking-[0.18em] text-muted-foreground">
                California payroll compliance
              </p>
              <h1 className="text-4xl font-medium leading-[1.05] tracking-tight text-foreground sm:text-5xl lg:text-6xl">
                California payroll compliance. Checked before it becomes
                expensive.
              </h1>
              <p className="max-w-2xl text-base text-muted-foreground sm:text-lg">
                We flag California wage, hour, and misclassification issues
                against your actual payroll export — before they turn into
                penalties, back pay, or an audit.
              </p>
              <div className="flex flex-col items-start gap-4 pt-2 sm:flex-row sm:items-center">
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
                <Link
                  href="/sign-in"
                  className="text-sm text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
                >
                  Already a customer? Sign in
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section
          id="how-it-works"
          className="border-b border-border"
        >
          <div className="mx-auto max-w-6xl px-6 py-20 sm:py-28">
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-muted-foreground">
              How it works
            </p>
            <h2 className="mt-3 max-w-2xl text-2xl font-medium tracking-tight sm:text-3xl">
              Three steps. The work is on us.
            </h2>

            <ol className="mt-14 grid gap-12 sm:grid-cols-3">
              {[
                {
                  n: "01",
                  title: "Drop in your payroll export",
                  body: "CSV from ADP, Gusto, QuickBooks, Rippling, or a provider we haven't seen yet. We map the columns once; you don't do it again.",
                },
                {
                  n: "02",
                  title: "We check California rules",
                  body: "Minimum wage, overtime, meal and rest premiums, paystub itemization, second-meal, final-paycheck timing, and misclassification signals — checked against the current Labor Code.",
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

        {/* What we check */}
        <section
          id="coverage"
          className="border-b border-border"
        >
          <div className="mx-auto max-w-3xl px-6 py-20 sm:py-28">
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-muted-foreground">
              What we check
            </p>
            <h2 className="mt-3 text-2xl font-medium tracking-tight sm:text-3xl">
              One jurisdiction, in depth.
            </h2>
            <p className="mt-6 text-base text-muted-foreground">
              Nozel covers the rules that drive the largest payroll exposure in
              California. Each check cites the controlling statute or wage
              order so your team can verify the finding before acting.
            </p>
            <ul className="mt-10 space-y-3 text-sm leading-relaxed text-foreground">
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
          <div className="mx-auto max-w-3xl px-6 py-20 sm:py-28">
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-muted-foreground">
              An example report
            </p>
            <h2 className="mt-3 text-2xl font-medium tracking-tight sm:text-3xl">
              What a check actually returns.
            </h2>
            <p className="mt-6 text-base text-muted-foreground">
              Every check returns a structured, exportable list of findings with
              citations and a suggested correction.
            </p>

            <div className="mt-10 overflow-hidden rounded-md border border-border bg-card">
              <div className="border-b border-border px-5 py-3 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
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
                  },
                  {
                    id: "EMP-1108",
                    kind: "Min wage",
                    severity: "MED",
                    amount: "$144.00",
                    cite: "Labor Code §1182.12",
                  },
                  {
                    id: "EMP-0334",
                    kind: "Meal premium",
                    severity: "LOW",
                    amount: "$36.00",
                    cite: "IWC Wage Order §4",
                  },
                ].map((row) => (
                  <div
                    key={row.id}
                    className="flex flex-wrap items-center gap-x-3 gap-y-1 px-5 py-3 text-foreground"
                  >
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
                ))}
              </div>
              <div className="border-t border-border px-5 py-3 font-mono text-[11px] text-muted-foreground">
                4 findings · 1 critical · export as PDF / CSV
              </div>
            </div>
          </div>
        </section>

        {/* Security */}
        <section
          id="security"
          className="border-b border-border"
        >
          <div className="mx-auto max-w-3xl px-6 py-20 sm:py-28">
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-muted-foreground">
              Security
            </p>
            <h2 className="mt-3 text-2xl font-medium tracking-tight sm:text-3xl">
              How your data is handled.
            </h2>
            <dl className="mt-10 space-y-7 text-sm leading-relaxed">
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
          <div className="mx-auto max-w-3xl px-6 py-20 sm:py-28">
            <h2 className="text-2xl font-medium tracking-tight sm:text-3xl">
              Book a demo.
            </h2>
            <p className="mt-4 text-base text-muted-foreground">
              We'll walk through your stack and show you what Nozel catches in
              a sample of your payroll.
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
          <div className="mx-auto max-w-3xl px-6 py-20 sm:py-28">
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-muted-foreground">
              FAQ
            </p>
            <h2 className="mt-3 text-2xl font-medium tracking-tight sm:text-3xl">
              What teams ask first.
            </h2>
            <div className="mt-10 divide-y divide-border border-y border-border">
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