"use client";

import { listAdapters } from "@/lib/payroll-adapters";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { MergeLinkButton } from "./merge-link-button";

interface ConnectCardProps {
  isConnected?: boolean;
  payrollProvider?: string | null;
  onSuccess?: () => void;
}

/**
 * Connect card for the dashboard.
 *
 * Support direct sync (OAuth/pull from the provider's API via Merge.dev)
 * and falls back to CSV upload.
 */
export function ConnectCard({
  isConnected = false,
  payrollProvider = null,
  onSuccess,
}: ConnectCardProps) {
  const adapters = listAdapters().filter((a) => a.id !== "generic");

  return (
    <Card id="connect">
      <CardHeader className="space-y-3">
        <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
          Connect
        </p>
        <CardTitle className="text-balance text-xl font-medium tracking-tight sm:text-2xl">
          Bring your payroll export. We handle the rest.
        </CardTitle>
        <CardDescription>
          {isConnected
            ? `Connected to ${payrollProvider?.toUpperCase()} via direct sync. We pull your payroll data automatically.`
            : "Connect directly to your payroll provider for automatic daily sync, or continue upload using CSV files as a fallback."}
        </CardDescription>
        <div className="pt-2">
          <MergeLinkButton onSuccess={onSuccess} isConnected={isConnected} />
        </div>
      </CardHeader>
      <CardContent>
        <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground mb-3">
          Supported Integrations & Export Templates
        </p>
        <ul className="grid gap-px overflow-hidden rounded-md border border-border bg-border sm:grid-cols-2">
          {adapters.map((adapter) => (
            <li
              key={adapter.id}
              className="bg-card p-4"
            >
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-sm font-medium text-foreground">
                  {adapter.metadata.displayName}
                </p>
                <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
                  Live Sync + Export
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                {adapter.metadata.description}
              </p>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}