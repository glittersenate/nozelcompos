"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, MessageSquare } from "lucide-react";

/**
 * Top bar for the results surface. Mirrors DashboardNav's chrome so the
 * results view reads as part of the same product. Two affordances live
 * here that the dashboard doesn't have:
 *   - back button (returns to /dashboard)
 *   - chat toggle (drives the Compliance Assistant panel)
 *
 * The chat toggle is intentionally placed at the right edge of the
 * content area, not as a floating icon — so it disappears cleanly
 * when the panel is open and lives in real chrome when closed.
 */
interface ResultsTopBarProps {
  showChat: boolean;
  onToggleChat: () => void;
}

export function ResultsTopBar({ showChat, onToggleChat }: ResultsTopBarProps) {
  return (
    <div className="sticky top-0 z-30 border-b border-border bg-background">
      <div className="mx-auto flex h-14 max-w-[1600px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <Link
            href="/dashboard"
            className="flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
            aria-label="Back to dashboard"
          >
            <ArrowLeft className="h-4 w-4" />
            <span className="hidden sm:inline">Back to dashboard</span>
          </Link>
          <span aria-hidden className="hidden h-4 w-px bg-border sm:inline-block" />
          <Link href="/dashboard" className="flex items-center gap-2.5">
            <Image
              src="/logo.png"
              alt=""
              width={30}
              height={30}
              priority
              className="h-[30px] w-[30px] saturate-0 opacity-90"
            />
            <span className="text-base font-medium tracking-tight">Nozel</span>
          </Link>
        </div>

        <div className="flex items-center gap-2">
          {!showChat && (
            <button
              type="button"
              onClick={onToggleChat}
              className="inline-flex items-center gap-2 rounded-md border border-border bg-background px-3 py-1.5 text-sm text-foreground transition-colors hover:bg-accent"
              aria-label="Open Compliance Assistant"
            >
              <MessageSquare className="h-4 w-4" />
              <span className="hidden sm:inline">Compliance Assistant</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}