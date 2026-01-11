"use client";

import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";

interface ManageBillingButtonProps {
  disabled?: boolean;
  size?: "default" | "sm" | "lg";
}

export function ManageBillingButton({
  disabled = false,
  size = "default",
}: ManageBillingButtonProps) {
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  const handleManageBilling = async () => {
    setIsLoading(true);
    try {
      const response = await fetch("/api/customer-portal", {
        method: "POST",
      });

      if (!response.ok) {
        throw new Error("Failed to create portal session");
      }

      const { portalUrl } = await response.json();
      window.location.href = portalUrl;
    } catch (error) {
      toast({
        title: "Error",
        description:
          error instanceof Error
            ? error.message
            : "Failed to open billing portal",
        variant: "destructive",
      });
      setIsLoading(false);
    }
  };

  return (
    <Button
      onClick={handleManageBilling}
      variant="outline"
      disabled={disabled || isLoading}
      size={size}
      className="gap-2"
    >
      {isLoading && <Loader2 className="h-4 w-4 animate-spin" />}
      Manage Billing
    </Button>
  );
}
