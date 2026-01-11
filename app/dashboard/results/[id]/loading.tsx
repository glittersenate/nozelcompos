import { Skeleton } from "@/components/ui/skeleton";
import { Card } from "@/components/ui/card";

export default function ResultsLoading() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/20">
      <div className="container py-8">
        {/* Header Skeleton */}
        <div className="mb-8">
          <Skeleton className="h-10 w-40" />
        </div>

        {/* Title Section Skeleton */}
        <Card className="mb-8 p-6 border-brand-purple/20">
          <Skeleton className="h-10 w-64 mb-3" />
          <Skeleton className="h-4 w-32" />
        </Card>

        {/* Stats Cards Skeleton */}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 mb-6">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i} className="p-6">
              <Skeleton className="h-4 w-24 mb-4" />
              <Skeleton className="h-8 w-16" />
            </Card>
          ))}
        </div>

        {/* Severity Breakdown Skeleton */}
        <Card className="mb-6 p-6">
          <Skeleton className="h-6 w-40 mb-4" />
          <div className="flex gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="flex items-center gap-2">
                <Skeleton className="h-6 w-20" />
                <Skeleton className="h-6 w-8" />
              </div>
            ))}
          </div>
        </Card>

        {/* Export Button Skeleton */}
        <div className="mb-6 flex justify-end">
          <Skeleton className="h-10 w-40" />
        </div>

        {/* Table Skeleton */}
        <Card className="p-6">
          <Skeleton className="h-6 w-48 mb-4" />
          <div className="space-y-3">
            <Skeleton className="h-10 w-full" />
            {[1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
