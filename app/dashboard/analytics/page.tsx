import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

async function getAnalyticsSummary() {
  const { data: events } = await supabaseAdmin
    .from("copilot_analytics")
    .select("event_type, created_at")
    .gte(
      "created_at",
      new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
    );

  const counts: Record<string, number> = {};
  (events || []).forEach((event) => {
    counts[event.event_type] = (counts[event.event_type] || 0) + 1;
  });

  return counts;
}

export default async function AnalyticsPage() {
  // Authentication and authorization check
  const { userId, sessionClaims } = await auth();

  if (!userId) {
    redirect("/sign-in");
  }

  // Check if user is admin (if metadata available, check role)
  const metadataRole = (sessionClaims as any)?.metadata?.role;
  const publicRole = (sessionClaims as any)?.publicMetadata?.role;
  const isAdmin = metadataRole === "admin" || publicRole === "admin";

  if (!isAdmin) {
    return (
      <main className="mx-auto max-w-3xl px-6 py-16">
        <p className="font-mono text-xs uppercase tracking-[0.18em] text-muted-foreground">
          Access denied
        </p>
        <h1 className="mt-3 text-2xl font-medium tracking-tight">
          Admins only.
        </h1>
        <p className="mt-3 text-sm text-muted-foreground">
          Analytics are restricted to administrators. If you need access, ask an
          admin in your workspace.
        </p>
      </main>
    );
  }

  const counts = await getAnalyticsSummary();

  return (
    <main className="mx-auto max-w-5xl px-6 py-12">
      <p className="font-mono text-xs uppercase tracking-[0.18em] text-muted-foreground">
        Internal · admin only
      </p>
      <h1 className="mt-3 text-2xl font-medium tracking-tight sm:text-3xl">
        Copilot analytics
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Last 7 days of compliance-copilot events.
      </p>

      <div className="mt-10 grid gap-px overflow-hidden rounded-md border border-border bg-border md:grid-cols-3">
        <Card className="rounded-none border-0 bg-card">
          <CardHeader>
            <CardTitle className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
              Commands sent
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="font-mono text-2xl font-medium tabular-nums">
              {counts.command_sent || 0}
            </div>
          </CardContent>
        </Card>
        <Card className="rounded-none border-0 bg-card">
          <CardHeader>
            <CardTitle className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
              Previews shown
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="font-mono text-2xl font-medium tabular-nums">
              {counts.preview_shown || 0}
            </div>
          </CardContent>
        </Card>
        <Card className="rounded-none border-0 bg-card">
          <CardHeader>
            <CardTitle className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
              Files generated
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="font-mono text-2xl font-medium tabular-nums">
              {(counts.csv_generated || 0) + (counts.emails_generated || 0)}
            </div>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}