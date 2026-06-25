"use client";

import { Badge } from "@/components/ui/badge";

interface CopilotPreviewBreakdownProps {
  breakdown: Record<string, number>;
}

function formatLabel(label: string): string {
  return label
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function CopilotPreviewBreakdown({
  breakdown,
}: CopilotPreviewBreakdownProps) {
  const entries = Object.entries(breakdown || {});

  if (entries.length === 0) return null;

  return (
    <div className="space-y-2">
      <p className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
        Breakdown
      </p>
      <div className="flex flex-wrap gap-2">
        {entries.map(([key, value]) => (
          <Badge
            key={key}
            variant="outline"
            className="text-xs"
          >
            {formatLabel(key)}: {value}
          </Badge>
        ))}
      </div>
    </div>
  );
}
