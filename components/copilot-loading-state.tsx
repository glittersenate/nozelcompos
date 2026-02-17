"use client";

import { Card } from "@/components/ui/card";
import { Loader2 } from "lucide-react";

interface CopilotLoadingStateProps {
  step: string;
}

export function CopilotLoadingState({ step }: CopilotLoadingStateProps) {
  return (
    <Card className="border border-purple-500/30 bg-purple-500/10 p-4">
      <div className="flex items-center gap-3">
        <Loader2 className="h-4 w-4 animate-spin text-purple-400" />
        <p className="text-sm text-muted-foreground">{step}</p>
      </div>
    </Card>
  );
}
