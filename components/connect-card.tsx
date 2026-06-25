import { listAdapters } from "@/lib/payroll-adapters";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

/**
 * Connect card for the dashboard.
 *
 * Honestly frames what Nozel supports today and what is coming next:
 *
 *   • Today — every supported provider has a working CSV export adapter,
 *     so a user can run a check, get violations, and export corrections
 *     in their provider's import format.
 *
 *   • Tomorrow — direct sync (OAuth/pull from the provider's API) is
 *     a partner-program-level build. Not available yet. The card lists
 *     it explicitly so users know the roadmap.
 *
 * Reads the adapter list from `lib/payroll-adapters` so the supported
 * providers stay in sync with what the export engine can actually do.
 */
export function ConnectCard() {
  const adapters = listAdapters().filter((a) => a.id !== "generic");

  return (
    <Card id="connect">
      <CardHeader className="space-y-3">
        <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
          Connect
        </p>
        <CardTitle className="text-balance text-xl font-medium tracking-tight sm:text-2xl">
          Bring your payroll export. We handle the rest.
        </CardTitle>
        <CardDescription>
          Today: download a CSV from your payroll provider, drop it into the
          check above. The export side is wired up for every provider below.
          Direct sync (OAuth pull) is on the roadmap.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="grid gap-px overflow-hidden rounded-md border border-border bg-border sm:grid-cols-2">
          {adapters.map((adapter) => (
            <li
              key={adapter.id}
              className="bg-card p-4"
            >
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-sm font-medium text-foreground">
                  {adapter.metadata.displayName}
                </p>
                <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
                  Export ready
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                {adapter.metadata.description}
              </p>
            </li>
          ))}
        </ul>
        <p className="mt-4 font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
          Direct sync — coming next
        </p>
      </CardContent>
    </Card>
  );
}