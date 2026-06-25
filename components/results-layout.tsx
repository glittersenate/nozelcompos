"use client";

import { useState } from "react";
import { ComplianceChat } from "@/components/compliance-chat";
import { ResultsTopBar } from "@/app/_components/ResultsTopBar";
import { cn } from "@/lib/utils";

interface ResultsLayoutProps {
  analysisId: string;
  children: React.ReactNode;
}

/**
 * Results page layout. Owns the split between the violations content and
 * the Compliance Assistant panel. The split is rendered around a sticky
 * top bar so neither pane can swallow the toggle.
 *
 *   ┌─────────────────────────────────────────────┐
 *   │ Top bar (logo · back · chat toggle)         │
 *   ├──────────────────────────┬──────────────────┤
 *   │ Violations + summary     │ Compliance       │
 *   │                          │ Assistant        │
 *   │                          │                  │
 *   └──────────────────────────┴──────────────────┘
 *
 * The chat starts OPEN at 36% width — narrow enough that the violations
 * surface stays the primary read, wide enough that chat answers render
 * comfortably. The user can close the chat; the toggle returns to the
 * top bar (no floating icons).
 */
export function ResultsLayout({ analysisId, children }: ResultsLayoutProps) {
  const [showChat, setShowChat] = useState(true);

  return (
    <div className="min-h-screen bg-background">
      <ResultsTopBar showChat={showChat} onToggleChat={() => setShowChat((v) => !v)} />

      <div
        id="results-container"
        className="flex"
      >
        {/* Violations content — width shrinks to 0 when chat closes via container query */}
        <div
          className={cn(
            "min-w-0 transition-[width] duration-200",
            showChat ? "w-[64%]" : "w-full",
          )}
        >
          {children}
        </div>

        {/* Chat panel */}
        {showChat && (
          <div className="w-[36%] border-l border-border">
            <div className="sticky top-14 h-[calc(100vh-3.5rem)]">
              <ComplianceChat
                analysisId={analysisId}
                onClose={() => setShowChat(false)}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}