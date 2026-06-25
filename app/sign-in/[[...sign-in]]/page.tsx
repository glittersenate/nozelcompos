import Link from "next/link";
import Image from "next/image";
import { ArrowLeft } from "lucide-react";
import { SignIn } from "@clerk/nextjs";
import { clerkAppearance } from "@/lib/clerk-appearance";

/**
 * Sign-in page — visible only to invited members.
 *
 * The Clerk `<SignIn />` widget is wrapped in V2 chrome: a top
 * `Back to home` mono link, the Nozel mark + product name above the
 * card, a tight sign-in-only message, and a footer line reinforcing
 * that sign-up is by invitation (so a curious visitor who lands here
 * via a stale link understands what Nozel is).
 *
 * Public sign-up lives at `/sign-up` as a polite gate page pointing
 * to `/book-demo`; see `app/sign-up/[[...sign-up]]/page.tsx`.
 */
export default function SignInPage() {
  return (
    <main className="relative min-h-screen bg-background">
      {/* Top bar — same shape as the dashboard top bar so the
          authenticated and unauthenticated surfaces feel like one
          product. */}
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

      {/* Centered sign-in surface */}
      <div className="mx-auto flex min-h-[calc(100vh-3.5rem)] max-w-md flex-col items-stretch justify-center px-6 py-16">
        {/* Eyebrow + headline */}
        <div className="mb-8 space-y-2 text-center">
          <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
            Welcome back
          </p>
          <h1 className="text-balance text-2xl font-medium tracking-tight">
            Sign in to Nozel
          </h1>
          <p className="text-sm text-muted-foreground">
            Enter the email your workspace was provisioned with.
          </p>
        </div>

        <SignIn
          appearance={clerkAppearance}
          // No social signup CTA on the form — invited members use email
          // + the OTP code that came in their invite email.
          signUpUrl="/sign-up"
        />

        {/* Footer — replaces Clerk's stock "Secured by Clerk" badge */}
        <p className="mt-8 text-center font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
          Sign-in is for invited members only.
          <br />
          <Link
            href="/book-demo"
            className="text-foreground transition-colors hover:text-foreground/80"
          >
            Book a demo →
          </Link>
        </p>
      </div>
    </main>
  );
}