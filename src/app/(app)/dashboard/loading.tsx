/**
 * Route-level loading state for the dashboard. Replaces the global
 * spinning logo with a skeleton that mirrors the dashboard's geometry
 * — 4 KPI cards in a row, 2-col layout for upload + recent checks,
 * Connect card below. The transition from results→dashboard now reads
 * as "page materializing" instead of "spinner → hard cut".
 *
 * `animate-pulse` is built into Tailwind. `bg-muted` reuses the
 * existing token so the skeleton inherits the V2 canvas automatically.
 * Padding/spacing matches the real page (same `max-w-7xl`, same
 * `space-y-12`) so the swap is geometric — no layout shift.
 */
export default function DashboardLoading() {
  return (
    <div
      role="status"
      aria-label="Loading dashboard"
      className="min-h-screen bg-background"
    >
      <main className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8 lg:py-20">
        {/* Page header — eyebrow + h1 placeholders */}
        <div className="mb-12 space-y-2">
          <div className="h-3 w-24 animate-pulse rounded-sm bg-muted/60" />
          <div className="h-9 w-72 animate-pulse rounded-sm bg-muted/40" />
        </div>

        {/* Stats Cards — 4-column grid with placeholder values */}
        <div className="mb-12 grid gap-px overflow-hidden rounded-md border border-border bg-border sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="rounded-none border-0 bg-card p-6">
              <div className="flex items-center justify-between pb-2">
                <div className="h-3 w-20 animate-pulse rounded-sm bg-muted/60" />
                <div className="h-3.5 w-3.5 animate-pulse rounded-sm bg-muted/40" />
              </div>
              <div className="mt-2 h-7 w-16 animate-pulse rounded-sm bg-muted/40" />
              <div className="mt-2 h-3 w-24 animate-pulse rounded-sm bg-muted/60" />
            </div>
          ))}
        </div>

        {/* Two-column layout — upload + recent checks */}
        <div className="grid gap-12 lg:grid-cols-2">
          {/* Upload column */}
          <div className="space-y-4">
            <div className="h-4 w-40 animate-pulse rounded-sm bg-muted/60" />
            <div className="rounded-md border border-border bg-card p-8">
              <div className="flex flex-col items-center gap-3">
                <div className="h-12 w-12 animate-pulse rounded-full bg-muted/40" />
                <div className="h-4 w-48 animate-pulse rounded-sm bg-muted/60" />
                <div className="h-3 w-32 animate-pulse rounded-sm bg-muted/60" />
              </div>
            </div>
          </div>

          {/* Recent checks column */}
          <div className="space-y-4">
            <div className="h-4 w-32 animate-pulse rounded-sm bg-muted/60" />
            <div className="rounded-md border border-border bg-card">
              <div className="border-b border-border p-6">
                <div className="h-3 w-28 animate-pulse rounded-sm bg-muted/60" />
              </div>
              <div className="p-6">
                <div className="space-y-4">
                  {[0, 1, 2, 3, 4].map((i) => (
                    <div key={i} className="flex items-center justify-between">
                      <div className="h-4 w-48 animate-pulse rounded-sm bg-muted/40" />
                      <div className="h-4 w-12 animate-pulse rounded-sm bg-muted/60" />
                      <div className="h-4 w-10 animate-pulse rounded-sm bg-muted/60" />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Connect card placeholder — keeps the rhythm below the fold */}
        <div className="mt-16 rounded-md border border-border bg-card p-8">
          <div className="space-y-3">
            <div className="h-3 w-20 animate-pulse rounded-sm bg-muted/60" />
            <div className="h-5 w-56 animate-pulse rounded-sm bg-muted/40" />
            <div className="h-3 w-full max-w-md animate-pulse rounded-sm bg-muted/60" />
          </div>
        </div>
      </main>
    </div>
  );
}