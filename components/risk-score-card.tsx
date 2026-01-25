"use client";

import { useMemo } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Shield, AlertTriangle, CheckCircle } from "lucide-react";

interface RiskScoreCardProps {
  riskScore: number | null;
}

function getRiskLevel(
  score: number,
): "Low Risk" | "Moderate Risk" | "High Risk" {
  if (score <= 30) return "Low Risk";
  if (score <= 70) return "Moderate Risk";
  return "High Risk";
}

function getRiskColors(score: number): {
  bg: string;
  text: string;
  border: string;
  icon: string;
} {
  if (score <= 30) {
    return {
      bg: "bg-green-500/10",
      text: "text-green-500",
      border: "border-green-500/30",
      icon: "text-green-500",
    };
  }
  if (score <= 70) {
    return {
      bg: "bg-yellow-500/10",
      text: "text-yellow-500",
      border: "border-yellow-500/30",
      icon: "text-yellow-500",
    };
  }
  return {
    bg: "bg-red-500/10",
    text: "text-red-500",
    border: "border-red-500/30",
    icon: "text-red-500",
  };
}

function getRiskIcon(score: number) {
  if (score <= 30) return <CheckCircle className="h-5 w-5" />;
  if (score <= 70) return <AlertTriangle className="h-5 w-5" />;
  return <AlertTriangle className="h-5 w-5" />;
}

export function RiskScoreCard({ riskScore }: RiskScoreCardProps) {
  const colors = useMemo(() => {
    if (riskScore === null || riskScore === undefined) {
      return {
        bg: "bg-gray-500/10",
        text: "text-gray-500",
        border: "border-gray-500/30",
        icon: "text-gray-500",
      };
    }
    return getRiskColors(riskScore);
  }, [riskScore]);

  const riskLevel = useMemo(() => {
    if (riskScore === null || riskScore === undefined) {
      return "Pending";
    }
    return getRiskLevel(riskScore);
  }, [riskScore]);

  const isPending = riskScore === null || riskScore === undefined;

  return (
    <Card className={`mb-4 border-2 ${colors.border}`}>
      <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-2">
        <div>
          <CardTitle className="text-base">Compliance Risk Score</CardTitle>
          <CardDescription className="text-xs">
            Risk assessment based on violation severity and count
          </CardDescription>
        </div>
        <div className={`rounded-full p-1.5 ${colors.bg}`}>
          {isPending ? (
            <Shield className={`h-5 w-5 ${colors.icon}`} />
          ) : (
            <span className={colors.icon}>
              {getRiskIcon(riskScore as number)}
            </span>
          )}
        </div>
      </CardHeader>
      <CardContent className="pt-2">
        <div className="flex items-center gap-6">
          {/* Circular Gauge */}
          <div className="relative flex h-24 w-24 items-center justify-center flex-shrink-0">
            <svg
              className="h-full w-full transform -rotate-90"
              viewBox="0 0 100 100"
            >
              {/* Background circle */}
              <circle
                cx="50"
                cy="50"
                r="45"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                className="text-gray-700/30"
              />
              {/* Progress circle */}
              {!isPending && (
                <circle
                  cx="50"
                  cy="50"
                  r="45"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3"
                  className={colors.text}
                  strokeDasharray={`${(2 * Math.PI * 45 * riskScore!) / 100} ${2 * Math.PI * 45}`}
                  strokeLinecap="round"
                  style={{
                    transition: "stroke-dasharray 0.5s ease-in-out",
                  }}
                />
              )}
            </svg>
            {/* Center text */}
            <div className="absolute flex flex-col items-center">
              {isPending ? (
                <>
                  <p className="text-xs text-muted-foreground font-medium">
                    Analyzing
                  </p>
                </>
              ) : (
                <>
                  <p className={`text-3xl font-bold ${colors.text}`}>
                    {Math.round(riskScore as number)}
                  </p>
                  <p className="text-[10px] text-muted-foreground">0-100</p>
                </>
              )}
            </div>
          </div>

          {/* Risk Details */}
          <div className="flex-1 min-w-0">
            <div className="space-y-2">
              {/* Risk Level Badge */}
              <div>
                <p className="text-[10px] font-medium text-muted-foreground uppercase mb-1">
                  Risk Level
                </p>
                <div
                  className={`inline-block rounded-full px-3 py-1 text-sm ${colors.bg} ${colors.text} font-semibold`}
                >
                  {riskLevel}
                </div>
              </div>

              {/* Risk Description */}
              <div>
                <p className="text-[10px] font-medium text-muted-foreground uppercase mb-1">
                  What this means
                </p>
                <p className="text-xs text-muted-foreground leading-snug">
                  {isPending
                    ? "Risk score calculation in progress..."
                    : riskScore! <= 30
                      ? "Your compliance is strong. Continue monitoring for best practices."
                      : riskScore! <= 70
                        ? "Moderate compliance issues detected. Address highlighted violations to improve."
                        : "High risk of non-compliance. Immediate action on critical violations recommended."}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* High Risk Pulse Animation */}
        {!isPending && riskScore! > 70 && (
          <div className="mt-3 flex items-center gap-2 rounded-lg bg-red-500/10 p-1.5 px-2.5">
            <div className="flex h-2 w-2">
              <span className="relative inline-flex h-2 w-2 rounded-full bg-red-500">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-75"></span>
              </span>
            </div>
            <p className="text-[11px] font-medium text-red-500">
              High-risk violations require immediate attention
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
