import { redirect } from "next/navigation";
import { auth, currentUser } from "@clerk/nextjs/server";
import { getUser, getUserStats } from "@/lib/db/queries";
import { DashboardNav } from "@/app/_components/DashboardNav";
import { EmailNotificationToggle } from "@/components/email-notification-toggle";
import { ManageBillingButton } from "@/components/manage-billing-button";
import { UpgradeButton } from "@/components/upgrade-button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";

export default async function SettingsPage() {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");

  // Fan out: Clerk session, Clerk profile, Supabase user, Supabase stats.
  // All four run in parallel; the page used to await them sequentially
  // which is why settings felt like it took an eternity on cold load.
  const [clerkUser, dbUser, stats] = await Promise.all([
    currentUser(),
    getUser(userId),
    getUserStats(userId).catch(() => ({
      total_checks: 0,
      total_violations: 0,
      avg_compliance_score: 0,
      avg_risk_score: null,
    })),
  ]);

  // If the row doesn't exist yet (first visit after Clerk signup), create
  // it. This stays sequential because everything below depends on `user`.
  let user = dbUser;
  if (!user && clerkUser) {
    const { createUser } = await import("@/lib/db/queries");
    user = await createUser({
      id: userId,
      email: clerkUser.emailAddresses[0]?.emailAddress || "",
      name: clerkUser.fullName || null,
      trial_started_at: new Date().toISOString(),
      trial_checks_used: 0,
      subscription_status: "trial" as const,
      dodo_payment_id: null,
      email_notifications_enabled: true,
    });
  }

  if (!user) redirect("/sign-in");

  const fullName = clerkUser?.fullName || user.name || "Account holder";
  const email = user.email;
  const memberSince = new Date(user.created_at).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
  });

  // Plan wordmark — single ink, no accent color.
  const planLabel =
    user.subscription_status === "active"
      ? "Pro · active"
      : user.subscription_status === "trial"
        ? "Trial"
        : "Ended";

  // Helper copy per plan state. V2 is sales-led; "Talk to sales" is the
  // single CTA. No upgrade flows, no self-serve trial mechanics.
  const planHelper =
    user.subscription_status === "active"
      ? "Pricing is calibrated per workspace. Talk to sales to expand usage or update seats."
      : user.subscription_status === "trial"
        ? "Pricing is calibrated per workspace. Talk to sales to enable a Pro plan."
        : "Trial ended. Talk to sales to continue using Nozel.";

  const isActive = user.subscription_status === "active";

  return (
    <div className="min-h-screen bg-background">
      <DashboardNav />

      <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8 lg:py-20">
        {/* Back link — sits as a small mono anchor, not a button. Matches
            the landing / dashboard rhythm. */}
        <Link
          href="/dashboard"
          className="mb-10 inline-flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span className="font-mono uppercase tracking-[0.22em]">
            Back to dashboard
          </span>
        </Link>

        {/* Page header — eyebrow + h1 + quiet subline. Same rhythm as
            the dashboard, no card chrome. */}
        <div className="mb-10 space-y-2">
          <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
            Settings
          </p>
          <h1 className="text-balance text-3xl font-medium tracking-tight sm:text-4xl">
            Account & preferences
          </h1>
          <p className="max-w-xl text-sm text-muted-foreground">
            Your account, plan, and notification preferences.
          </p>
        </div>

        {/* Single card, three sections. Divided by hairline borders so the
            page reads as "one settings surface" rather than four stacked
            cards. */}
        <Card>
          {/* ── Account ───────────────────────────────────────────────── */}
          <div className="px-6 py-5">
            <p className="text-[10px] font-normal uppercase tracking-[0.22em] text-muted-foreground">
              Account
            </p>
            <div className="mt-2.5 flex items-baseline justify-between gap-4">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-foreground">
                  {fullName}
                </p>
                <p className="mt-0.5 truncate font-mono text-xs text-muted-foreground">
                  {email}
                </p>
              </div>
              <p className="shrink-0 font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
                Member since {memberSince}
              </p>
            </div>
          </div>

          <div className="border-t border-border" />

          {/* ── Plan ─────────────────────────────────────────────────── */}
          <div className="px-6 py-5">
            <div className="flex items-baseline justify-between gap-4">
              <p className="text-[10px] font-normal uppercase tracking-[0.22em] text-muted-foreground">
                Plan
              </p>
              <p className="font-mono text-xs text-foreground">{planLabel}</p>
            </div>
            <p className="mt-2.5 max-w-xl text-sm text-muted-foreground">
              {planHelper}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <UpgradeButton size="sm" />
              {isActive && (
                <>
                  <ManageBillingButton size="sm" />
                  <Button asChild variant="ghost" size="sm">
                    <Link href="/book-demo?intent=cancel">
                      Cancel plan
                    </Link>
                  </Button>
                </>
              )}
            </div>
          </div>

          <div className="border-t border-border" />

          {/* ── Usage (compact) ──────────────────────────────────────── */}
          <div className="px-6 py-5">
            <p className="text-[10px] font-normal uppercase tracking-[0.22em] text-muted-foreground">
              Usage
            </p>
            <dl className="mt-3 grid grid-cols-3 divide-x divide-border rounded-md border border-border">
              <div className="px-4 py-3">
                <dt className="text-[10px] font-normal uppercase tracking-[0.22em] text-muted-foreground">
                  Checks
                </dt>
                <dd className="mt-1 font-mono text-2xl font-medium tabular-nums text-foreground">
                  {stats.total_checks}
                </dd>
              </div>
              <div className="px-4 py-3">
                <dt className="text-[10px] font-normal uppercase tracking-[0.22em] text-muted-foreground">
                  Issues
                </dt>
                <dd className="mt-1 font-mono text-2xl font-medium tabular-nums text-foreground">
                  {stats.total_violations}
                </dd>
              </div>
              <div className="px-4 py-3">
                <dt className="text-[10px] font-normal uppercase tracking-[0.22em] text-muted-foreground">
                  Avg score
                </dt>
                <dd className="mt-1 font-mono text-2xl font-medium tabular-nums text-foreground">
                  {stats.avg_compliance_score.toFixed(1)}%
                </dd>
              </div>
            </dl>
          </div>

          <div className="border-t border-border" />

          {/* ── Notifications ────────────────────────────────────────── */}
          <div className="px-6 py-5">
            <EmailNotificationToggle
              userId={userId}
              initialEnabled={user.email_notifications_enabled}
            />
          </div>
        </Card>
      </main>
    </div>
  );
}
