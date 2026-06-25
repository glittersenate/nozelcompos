"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ArrowRight } from "lucide-react";

interface UpgradeButtonProps {
  disabled?: boolean;
  size?: "default" | "sm" | "lg";
}

/**
 * V2: pricing is calibrated per workspace and there is no self-serve
 * upgrade. This button now routes to /book-demo so the trial-expired
 * surfaces still have a clear next step that matches the sales-led
 * positioning of the rest of the product.
 */
export function UpgradeButton({
  disabled = false,
  size = "default",
}: UpgradeButtonProps) {
  return (
    <Button
      asChild
      disabled={disabled}
      size={size}
      className="gap-2 group"
    >
      <Link href="/book-demo">
        Talk to sales
        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
      </Link>
    </Button>
  );
}