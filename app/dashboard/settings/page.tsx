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
import { ArrowLeft, CheckCircle, AlertCircle, BookOpen } from "lucide-react";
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

  const trialStatus = getTrialStatus(user);
  const trialBanner = formatTrialBanner(user);

  // Determine subscription badge
  const getSubscriptionBadge = () => {
    switch (user.subscription_status) {
      case "trial":
        return (
          <Badge className="bg-purple-500/20 text-purple-400 border-purple-500/30">
            Trial Plan
          </Badge>
        );
      case "active":
        return (
          <Badge className="bg-green-500/20 text-green-400 border-green-500/30">
            Pro Plan (Active)
          </Badge>
        );
      case "expired":
        return (
          <Badge className="bg-red-500/20 text-red-400 border-red-500/30">
            Upgrade Required
          </Badge>
        );
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-border bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/60">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <h1 className="text-xl font-bold">Settings</h1>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Back Button */}
        <Link href="/dashboard">
          <Button variant="ghost" size="sm" className="gap-2 mb-6">
            <ArrowLeft className="h-4 w-4" />
            Back to Dashboard
          </Button>
        </Link>

        {/* Profile Section */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>Profile</CardTitle>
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
                <CardTitle>Subscription</CardTitle>
                <CardDescription>Manage your subscription plan</CardDescription>
              </div>
              {getSubscriptionBadge()}
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {user.subscription_status === "trial" && (
              <>
                <div className="rounded-lg border border-purple-500/20 bg-purple-500/10 p-4">
                  <p className="text-sm font-medium text-purple-400 mb-2">
                    {trialBanner}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Upgrade to Pro to get unlimited compliance checks and
                    advanced features.
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-muted-foreground">Checks Used</p>
                    <p className="text-2xl font-bold">
                      {user.trial_checks_used}/3
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">
                      Days Remaining
                    </p>
                    <p className="text-2xl font-bold">
                      {Math.max(
                        0,
                        7 -
                          Math.floor(
                            (Date.now() - new Date(user.created_at).getTime()) /
                              (1000 * 60 * 60 * 24),
                          ),
                      )}
                    </p>
                  </div>
                </div>
              </>
            )}

            {user.subscription_status === "active" && (
              <>
                <div className="rounded-lg border border-green-500/20 bg-green-500/10 p-4 flex items-start gap-3">
                  <CheckCircle className="h-5 w-5 text-green-400 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-medium text-green-400">
                      You have an active Pro subscription
                    </p>
                    <p className="text-sm text-muted-foreground mt-1">
                      Enjoy unlimited compliance checks and priority support.
                    </p>
                  </div>
                </div>
              </>
            )}

            {user.subscription_status === "expired" && (
              <>
                <div className="rounded-lg border border-red-500/20 bg-red-500/10 p-4 flex items-start gap-3">
                  <AlertCircle className="h-5 w-5 text-red-400 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-medium text-red-400">
                      Trial expired or subscription canceled
                    </p>
                    <p className="text-sm text-muted-foreground mt-1">
                      Upgrade to Pro to continue using Nozel compliance checks.
                    </p>
                  </div>
                </div>
              </>
            )}

            <div className="pt-4 flex gap-2">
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
            <CardTitle>Usage</CardTitle>
            <CardDescription>Your compliance check statistics</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 gap-4">
              <div>
                <p className="text-sm text-muted-foreground">Total Checks</p>
                <p className="text-2xl font-bold">{stats.total_checks}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">
                  Total Violations
                </p>
                <p className="text-2xl font-bold">{stats.total_violations}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">
                  Avg Compliance Score
                </p>
                <p className="text-2xl font-bold">
                  {stats.avg_compliance_score.toFixed(1)}%
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Email Notifications Section */}
        <Card>
          <CardHeader>
            <CardTitle>Email Notifications</CardTitle>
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
        <Card className="mt-6">
          <CardHeader>
            <CardTitle>API Keys</CardTitle>
            <CardDescription>
              Manage API keys for programmatic access to Nozel compliance checks
            </CardDescription>
            <div className="mt-4">
              <Link href="/docs">
                <Button variant="outline" size="sm" className="gap-2">
                  <BookOpen className="h-4 w-4" />
                  View API Documentation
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
