import { redirect } from "next/navigation";
import { auth, currentUser } from "@clerk/nextjs/server";
import {
  getUser,
  getUserStats,
  getApiKeys,
  createUser,
} from "@/lib/db/queries";
import { formatTrialBanner, getTrialStatus } from "@/lib/auth-utils";
import { ApiKeysManager } from "@/components/api-keys-manager";
import { UpgradeButton } from "@/components/upgrade-button";
import { ManageBillingButton } from "@/components/manage-billing-button";
import { EmailNotificationToggle } from "@/components/email-notification-toggle";
import { CancelSubscriptionButton } from "@/components/cancel-subscription-button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";

export default async function SettingsPage() {
  const { userId } = await auth();

  if (!userId) {
    redirect("/sign-in");
  }

  const clerkUser = await currentUser();
  let user = await getUser(userId);

  // If user doesn't exist in database, create them
  if (!user && clerkUser) {
    try {
      user = await createUser({
        id: userId,
        email: clerkUser.emailAddresses[0]?.emailAddress || "",
        name: clerkUser.firstName || clerkUser.username || "User",
        trial_started_at: new Date().toISOString(),
        trial_checks_used: 0,
        subscription_status: "trial",
        dodo_payment_id: null,
        email_notifications_enabled: true,
      });
    } catch (error) {
      console.error("Failed to create user in settings:", error);
      // User creation failed, show error
      return (
        <div className="min-h-screen bg-background flex items-center justify-center">
          <div className="text-center">
            <h1 className="text-2xl font-bold mb-4">Account Setup Error</h1>
            <p className="text-muted-foreground mb-6">
              We couldn't set up your account. Please try refreshing the page or
              contact support.
            </p>
            <Link href="/dashboard">
              <Button>Back to Dashboard</Button>
            </Link>
          </div>
        </div>
      );
    }
  }

  if (!user) {
    redirect("/sign-in");
  }

  const stats = await getUserStats(userId);
  const apiKeys = await getApiKeys(userId);
  const maskedApiKeys = apiKeys.map((k) => ({
    ...k,
    key: `api_nozel_...${k.key.slice(-8)}`,
  }));

  const trialStatus = await getTrialStatus(user);
  const trialBanner = formatTrialBanner(user);

  // Subscription status wordmark — single ink, no color
  const subscriptionLabel =
    user.subscription_status === "trial"
      ? "Trial"
      : user.subscription_status === "active"
        ? "Pro · active"
        : "Expired";

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-border bg-background">
        <div className="mx-auto flex h-16 max-w-3xl items-center px-4 sm:px-6 lg:px-8">
          <Link
            href="/dashboard"
            className="text-base font-medium tracking-tight text-foreground"
          >
            Nozel
          </Link>
          <span className="ml-3 text-xs uppercase tracking-wider text-muted-foreground">
            Settings
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
        {/* Back Button */}
        <Link href="/dashboard">
          <Button variant="tertiary" size="sm" className="gap-2 mb-8">
            <ArrowLeft className="h-4 w-4" />
            Back to dashboard
          </Button>
        </Link>

        {/* Profile Section */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
              Profile
            </CardTitle>
            <CardDescription>Your account information</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <p className="text-sm text-muted-foreground">Email</p>
              <p className="font-medium">{user.email}</p>
            </div>
            {clerkUser?.firstName && (
              <div>
                <p className="text-sm text-muted-foreground">Name</p>
                <p className="font-medium">
                  {clerkUser.firstName} {clerkUser.lastName || ""}
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Subscription Section */}
        <Card className="mb-6">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
                  Subscription
                </CardTitle>
                <CardDescription>Manage your subscription plan</CardDescription>
              </div>
              <Badge variant="outline" className="text-[10px] font-normal uppercase tracking-wider">
                {subscriptionLabel}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            {user.subscription_status === "trial" && (
              <>
                <p className="text-sm text-foreground">
                  <span className="font-medium">{trialBanner}</span>{" "}
                  <span className="text-muted-foreground">
                    Talk to sales to extend your workspace.
                  </span>
                </p>
                <div className="grid grid-cols-2 gap-px overflow-hidden rounded-md border border-border bg-border">
                  <div className="bg-card p-4">
                    <p className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
                      Checks used
                    </p>
                    <p className="mt-1 font-mono text-2xl font-medium tabular-nums text-foreground">
                      {user.trial_checks_used}/3
                    </p>
                  </div>
                  <div className="bg-card p-4">
                    <p className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
                      Days remaining
                    </p>
                    <p className="mt-1 font-mono text-2xl font-medium tabular-nums text-foreground">
                      {trialStatus.daysRemaining}
                    </p>
                  </div>
                </div>
              </>
            )}

            {user.subscription_status === "active" && (
              <p className="text-sm text-foreground">
                <span className="font-medium">
                  You have an active Pro subscription.
                </span>{" "}
                <span className="text-muted-foreground">
                  Unlimited compliance checks and priority support.
                </span>
              </p>
            )}

            {user.subscription_status === "expired" && (
              <p className="text-sm text-foreground">
                <span className="font-medium">
                  Trial expired or subscription canceled.
                </span>{" "}
                <span className="text-muted-foreground">
                  Talk to sales to continue using Nozel.
                </span>
              </p>
            )}

            <div className="flex gap-2">
              {user.subscription_status === "trial" ||
              user.subscription_status === "expired" ? (
                <UpgradeButton size="lg" />
              ) : (
                <>
                  <ManageBillingButton size="lg" />
                  <CancelSubscriptionButton size="lg" />
                </>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Usage Section */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
              Usage
            </CardTitle>
            <CardDescription>Your compliance check statistics</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 gap-px overflow-hidden rounded-md border border-border bg-border">
              <div className="bg-card p-4">
                <p className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
                  Total checks
                </p>
                <p className="mt-1 font-mono text-2xl font-medium tabular-nums text-foreground">
                  {stats.total_checks}
                </p>
              </div>
              <div className="bg-card p-4">
                <p className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
                  Total violations
                </p>
                <p className="mt-1 font-mono text-2xl font-medium tabular-nums text-foreground">
                  {stats.total_violations}
                </p>
              </div>
              <div className="bg-card p-4">
                <p className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
                  Avg score
                </p>
                <p className="mt-1 font-mono text-2xl font-medium tabular-nums text-foreground">
                  {stats.avg_compliance_score.toFixed(1)}%
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Email Notifications Section */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
              Email notifications
            </CardTitle>
            <CardDescription>
              Manage your email notification preferences
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Separator className="mb-6" />
            <EmailNotificationToggle
              userId={userId}
              initialEnabled={user.email_notifications_enabled}
            />
          </CardContent>
        </Card>

        {/* API Keys Section */}
        <Card>
          <CardHeader>
            <CardTitle className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
              API keys
            </CardTitle>
            <CardDescription>
              Manage API keys for programmatic access to Nozel compliance checks
            </CardDescription>
            <div className="mt-4">
              <Link href="/docs">
                <Button variant="tertiary" size="sm">
                  View API documentation →
                </Button>
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            <Separator className="mb-6" />
            <ApiKeysManager
              initialKeys={maskedApiKeys}
              isProUser={user.subscription_status === "active"}
            />
          </CardContent>
        </Card>
      </main>
    </div>
  );
}