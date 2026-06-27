"use client";

import { useState, useTransition } from "react";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

interface EmailNotificationToggleProps {
  userId: string;
  initialEnabled: boolean;
  initialDay: number;
}

const AVAILABLE_DAYS = Array.from({ length: 28 }, (_, i) => i + 1);

export function EmailNotificationToggle({
  userId,
  initialEnabled,
  initialDay,
}: EmailNotificationToggleProps) {
  const [isEnabled, setIsEnabled] = useState(initialEnabled);
  const [dayOfMonth, setDayOfMonth] = useState(initialDay);
  const [isPending, startTransition] = useTransition();
  const { toast } = useToast();

  const updatePreferences = (enabled: boolean, day: number) => {
    startTransition(async () => {
      try {
        const response = await fetch("/api/user/notifications", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email_notifications_enabled: enabled,
            monthly_report_day: day,
          }),
        });

        if (!response.ok) {
          throw new Error("Failed to update preferences");
        }

        toast({
          title: "Preferences updated",
          description: enabled
            ? `Monthly compliance report enabled for the ${getOrdinal(day)} of every month.`
            : "Monthly compliance report disabled.",
        });
      } catch (error) {
        // Revert UI states
        setIsEnabled(initialEnabled);
        setDayOfMonth(initialDay);
        toast({
          title: "Error",
          description: "Failed to update notification preferences.",
          variant: "destructive",
        });
      }
    });
  };

  const handleToggle = (checked: boolean) => {
    setIsEnabled(checked);
    updatePreferences(checked, dayOfMonth);
  };

  const handleDayChange = (day: number) => {
    setDayOfMonth(day);
    updatePreferences(isEnabled, day);
  };

  // Helper to format ordinals (1st, 2nd, 3rd, etc.)
  const getOrdinal = (n: number) => {
    const s = ["th", "st", "nd", "rd"];
    const v = n % 100;
    return n + (s[(v - 20) % 10] || s[v] || s[0]);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4 space-y-0">
        <Label htmlFor="email-notifications" className="flex flex-col space-y-0.5">
          <span className="text-sm font-medium text-foreground">
            Monthly compliance report
          </span>
          <span className="text-xs font-normal text-muted-foreground">
            Receive a detailed California Labor Code compliance summary once a month.
          </span>
        </Label>
        <Switch
          id="email-notifications"
          checked={isEnabled}
          onCheckedChange={handleToggle}
          disabled={isPending}
        />
      </div>

      {isEnabled && (
        <div className="flex items-center justify-between gap-4 rounded-md border border-border bg-card px-4 py-3">
          <div className="space-y-0.5">
            <p className="text-[10px] font-normal uppercase tracking-[0.22em] text-muted-foreground">
              Delivery day
            </p>
            <p className="text-sm text-foreground">
              {getOrdinal(dayOfMonth)} of every month
            </p>
          </div>
          <Select
            value={String(dayOfMonth)}
            onValueChange={(v) => handleDayChange(Number(v))}
            disabled={isPending}
          >
            <SelectTrigger
              className="h-9 w-[120px]"
              aria-label="Delivery day of the month"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {AVAILABLE_DAYS.map((day) => (
                <SelectItem key={day} value={String(day)}>
                  {getOrdinal(day)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
    </div>
  );
}
