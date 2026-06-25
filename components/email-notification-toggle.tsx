"use client";

import { useState, useTransition } from "react";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";

interface EmailNotificationToggleProps {
  userId: string;
  initialEnabled: boolean;
}

export function EmailNotificationToggle({
  userId,
  initialEnabled,
}: EmailNotificationToggleProps) {
  const [isEnabled, setIsEnabled] = useState(initialEnabled);
  const [isPending, startTransition] = useTransition();
  const { toast } = useToast();

  const handleToggle = (checked: boolean) => {
    setIsEnabled(checked);

    startTransition(async () => {
      try {
        const response = await fetch("/api/user/notifications", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email_notifications_enabled: checked,
          }),
        });

        if (!response.ok) {
          throw new Error("Failed to update preferences");
        }

        toast({
          title: "Preferences updated",
          description: checked
            ? "You will receive weekly compliance summary emails."
            : "You will no longer receive email notifications.",
        });
      } catch (error) {
        setIsEnabled(!checked); // Revert on error
        toast({
          title: "Error",
          description: "Failed to update notification preferences.",
          variant: "destructive",
        });
      }
    });
  };

  return (
    <div className="flex items-center justify-between gap-4 space-y-0">
      <Label htmlFor="email-notifications" className="flex flex-col space-y-0.5">
        <span className="text-sm font-medium text-foreground">
          Weekly compliance summary
        </span>
        <span className="text-xs font-normal text-muted-foreground">
          A summary of this week's checks and any new violations.
        </span>
      </Label>
      <Switch
        id="email-notifications"
        checked={isEnabled}
        onCheckedChange={handleToggle}
        disabled={isPending}
      />
    </div>
  );
}
