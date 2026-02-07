"use client";

import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Loader2, XCircle } from "lucide-react";

interface CancelSubscriptionButtonProps {
  disabled?: boolean;
  size?: "default" | "sm" | "lg";
}

export function CancelSubscriptionButton({
  disabled = false,
  size = "default",
}: CancelSubscriptionButtonProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const { toast } = useToast();

  const handleCancel = async () => {
    setIsLoading(true);
    try {
      const response = await fetch("/api/subscription/cancel", {
        method: "POST",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to cancel subscription");
      }

      toast({
        title: "Subscription Cancelled",
        description:
          data.message ||
          "Your subscription will end at the current billing period.",
      });

      setShowConfirm(false);

      // Reload after a moment to reflect changes
      setTimeout(() => window.location.reload(), 1500);
    } catch (error) {
      toast({
        title: "Error",
        description:
          error instanceof Error
            ? error.message
            : "Failed to cancel subscription",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  if (showConfirm) {
    return (
      <div className="flex gap-2">
        <Button
          onClick={handleCancel}
          variant="destructive"
          disabled={isLoading}
          size={size}
          className="gap-2"
        >
          {isLoading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <XCircle className="h-4 w-4" />
          )}
          Confirm Cancel
        </Button>
        <Button
          onClick={() => setShowConfirm(false)}
          variant="ghost"
          disabled={isLoading}
          size={size}
        >
          Keep Plan
        </Button>
      </div>
    );
  }

  return (
    <Button
      onClick={() => setShowConfirm(true)}
      variant="ghost"
      disabled={disabled}
      size={size}
      className="gap-2 text-muted-foreground hover:text-destructive"
    >
      Cancel Plan
    </Button>
  );
}
