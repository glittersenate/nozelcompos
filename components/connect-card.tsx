"use client";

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

interface ProviderDisplay {
  id: string;
  name: string;
  badge: string;
  description: string;
}

export function ConnectCard({
  isConnected = false,
  payrollProvider = null,
  onSuccess,
}: ConnectCardProps) {
  // Custom display config to show correct status headers and replace QuickBooks with BambooHR
  const providers: ProviderDisplay[] = [
    {
      id: "gusto",
      name: "Gusto",
      badge: "Live Sync (Coming Soon) + Export Ready",
      description: "Gusto payroll import format with aggregated employee rows. Maps corrections to Regular Hours, Overtime Hours, Double Time, Bonus, and Adjustment columns.",
    },
    {
      id: "rippling",
      name: "Rippling",
      badge: "Live Sync (Coming Soon) + Export Ready",
      description: "Rippling payroll import with earning codes. Each correction is a separate row with granular earning codes like REG, OT, DT, MEAL_PREM, etc.",
    },
    {
      id: "adp",
      name: "ADP",
      badge: "Live Sync (Coming Soon) + Export Ready",
      description: "ADP Workforce Now batch adjustment format. Uses employee IDs, ADP-standard earning codes (REG, OVT, DT, BAK, SIC, VAC, MPREM, WAIT, MISC), and audit-trail memos.",
    },
    {
      id: "bamboohr",
      name: "BambooHR",
      badge: "Live Sync + Export Ready",
      description: "BambooHR employee data integration. Synchronizes active workers, hourly records, and custom locations automatically to run multi-state compliance audit checks.",
    },
    {
      id: "workday",
      name: "Workday",
      badge: "Live Sync + Export Ready",
      description: "Workday EOD adjustment template. Uses Worker IDs, specific adjustment earning codes, and transaction effective dates.",
    },
    {
      id: "paychex",
      name: "Paychex",
      badge: "Live Sync + Export Ready",
      description: "Paychex check adjustment format. Uses Worker IDs, pay component adjustment codes, and memo fields.",
    },
  ];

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
          {providers.map((provider) => (
            <li
              key={provider.id}
              className="bg-card p-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1.5 sm:gap-3">
                <p className="text-sm font-medium text-foreground">
                  {provider.name}
                </p>
                <span className="font-mono text-[9px] uppercase tracking-[0.15em] text-muted-foreground">
                  {provider.badge}
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                {provider.description}
              </p>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}