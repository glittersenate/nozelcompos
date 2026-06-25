"use client";

import { useMemo } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Shield } from "lucide-react";

interface RiskScoreCardProps {
  riskScore: number | null;
}

function getRiskLevel(
  score: number,
): "Low" | "Moderate" | "High" {
  if (score <= 30) return "Low";
  if (score <= 70) return "Moderate";
  return "High";
}

export function RiskScoreCard({ riskScore }: RiskScoreCardProps) {
  const isPending = riskScore === null || riskScore === undefined;
  const riskLevel = isPending ? "Pending" : getRiskLevel(riskScore);

  const description = isPending
    ? "Risk score calculation in progress."
    : riskScore! <= 30
      ? "Your compliance posture is strong. Continue monitoring for best practices."
      : riskScore! <= 70
        ? "Moderate compliance issues detected. Address the highlighted violations to improve."
        : "High risk of non-compliance. Immediate action on critical violations recommended.";

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-2">
        <div>
          <CardTitle className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
            Compliance risk score
          </CardTitle>
          <CardDescription className="mt-1 text-xs">
            Risk based on violation severity and count
          </CardDescription>
        </div>
        <Shield className="h-4 w-4 text-muted-foreground" />
      </CardHeader>
      <CardContent className="pt-4">
        <div className="flex items-center gap-8">
          {/* Circular gauge — single ink */}
          <div className="relative flex h-24 w-24 shrink-0 items-center justify-center">
            <svg
              className="h-full w-full -rotate-90"
              viewBox="0 0 100 100"
            >
              <circle
                cx="50"
                cy="50"
                r="45"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                className="text-border"
              />
              {!isPending && (
                <circle
                  cx="50"
                  cy="50"
                  r="45"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3"
                  className="text-foreground"
                  strokeDasharray={`${(2 * Math.PI * 45 * riskScore!) / 100} ${2 * Math.PI * 45}`}
                  strokeLinecap="round"
                  style={{
                    transition: "stroke-dasharray 0.5s ease-in-out",
                  }}
                />
              )}
            </svg>
            <div className="absolute flex flex-col items-center">
              {isPending ? (
                <p className="text-xs text-muted-foreground">—</p>
              ) : (
                <>
                  <p className="font-mono text-3xl font-medium tabular-nums text-foreground">
                    {Math.round(riskScore as number)}
                  </p>
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                    0–100
                  </p>
                </>
              )}
            </div>
          </div>

          {/* Risk Details */}
          <div className="min-w-0 flex-1 space-y-4">
            <div>
              <p className="text-[10px] font-normal uppercase tracking-wider text-muted-foreground">
                Risk level
              </p>
              <p className="mt-1 text-sm font-medium text-foreground">
                {riskLevel}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-normal uppercase tracking-wider text-muted-foreground">
                What this means
              </p>
              <p className="mt-1 text-sm leading-snug text-muted-foreground">
                {description}
              </p>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}