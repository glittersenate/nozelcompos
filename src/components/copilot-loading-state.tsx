"use client";

import { Card } from "@/components/ui/card";
import { Loader2 } from "lucide-react";

interface CopilotLoadingStateProps {
  step: string;
}

export function CopilotLoadingState({ step }: CopilotLoadingStateProps) {
  return (
    <Card className="p-4">
      <div className="flex items-center gap-3">
        <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
        <p className="text-sm text-muted-foreground">{step}</p>
      </div>
    </Card>
  );
}
