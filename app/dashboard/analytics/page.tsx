import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { supabaseAdmin } from "@/lib/supabase";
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
      <main className="mx-auto max-w-5xl px-6 py-10">
        <h1 className="text-3xl font-bold mb-6">Access Denied</h1>
        <p className="text-gray-600">
          You don't have permission to access this page. Only administrators can
          view analytics.
        </p>
      </main>
    );
  }

  const counts = await getAnalyticsSummary();

  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <h1 className="text-3xl font-bold mb-6">Copilot Analytics</h1>
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Commands Sent</CardTitle>
          </CardHeader>
          <CardContent>{counts.command_sent || 0}</CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Previews Shown</CardTitle>
          </CardHeader>
          <CardContent>{counts.preview_shown || 0}</CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Files Generated</CardTitle>
          </CardHeader>
          <CardContent>
            {(counts.csv_generated || 0) + (counts.emails_generated || 0)}
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
