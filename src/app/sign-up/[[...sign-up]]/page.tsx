import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, ArrowRight, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

/**
 * /sign-up — by-invitation gate.
 *
 * Nozel is sales-led. The product is provisioned after a demo with
 * our team, not through a self-serve form. This page replaces
 * Clerk's stock <SignUp /> component with a polite gate that
 * explains the situation and routes the visitor to /book-demo.
 *
 * The route still exists (so old `nozel.io/sign-up` links don't
 * 404), but the page never offers an account-creation form.
 */
export default function SignUpPage() {
  return (
    <main className="relative min-h-screen bg-background">
      {/* Top bar — same shape as the dashboard / sign-in top bar. */}
      <div className="border-b border-border bg-background">
        <div className="mx-auto flex h-14 max-w-[1600px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link
            href="/"
            className="flex items-center gap-2.5"
            aria-label="Nozel home"
          >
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
            href="/"
            className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to home
          </Link>
        </div>
      </div>

      <div className="mx-auto flex min-h-[calc(100vh-3.5rem)] max-w-md flex-col items-stretch justify-center px-6 py-16">
        {/* Eyebrow + headline */}
        <div className="mb-8 space-y-2 text-center">
          <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
            Sign up
          </p>
          <h1 className="text-balance text-2xl font-medium tracking-tight">
            Nozel is by invitation
          </h1>
          <p className="text-sm text-muted-foreground">
            Every workspace is provisioned after a demo with our team, so
            we can scope the right India statutory checks for your payroll stack.
          </p>
        </div>

        <Card>
          <CardContent className="space-y-5 p-6">
            {/* Step 1 — book a demo */}
            <div className="flex items-start gap-3">
              <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-border bg-card text-xs font-medium text-foreground">
                1
              </div>
              <div>
                <p className="text-sm font-medium text-foreground">
                  Book a 30-minute demo
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  We'll show you a real finding on a payroll export and
                  answer architecture questions.
                </p>
              </div>
            </div>

            {/* Step 2 — receive the invite */}
            <div className="flex items-start gap-3">
              <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-border bg-card text-xs font-medium text-foreground">
                2
              </div>
              <div>
                <p className="text-sm font-medium text-foreground">
                  Receive an invite email
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  After the call, we provision your workspace and email a
                  one-time sign-in link to the address you provided.
                </p>
              </div>
            </div>

            {/* Step 3 — land in the dashboard */}
            <div className="flex items-start gap-3">
              <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-border bg-card text-xs font-medium text-foreground">
                3
              </div>
              <div>
                <p className="text-sm font-medium text-foreground">
                  Run your first check
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Drop a payroll export into the dashboard; Nozel flags
                  PF, ESI, TDS, gratuity, and minimum-wage issues in
                  seconds.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Primary CTA */}
        <Button
          asChild
          size="lg"
          className="group mt-6 w-full gap-2"
        >
          <Link href="/book-demo">
            Book a demo
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </Link>
        </Button>

        {/* Secondary — sign in if already invited */}
        <Link
          href="/sign-in"
          className="mt-4 inline-flex items-center justify-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
        >
          <MailCheck className="h-3.5 w-3.5" />
          Already have an invite? Sign in
        </Link>
      </div>
    </main>
  );
}