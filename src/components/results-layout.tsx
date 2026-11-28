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
 * Scroll ownership: each pane is its OWN scroll container
 * (`flex-1 overflow-y-auto`), not the document. This means:
 *   - Toggling the chat doesn't reflow the document height, so the
 *     left pane can't be scrolled to a different visual position
 *     just because the right pane mounted or unmounted.
 *   - The chat's `scrollIntoView` on new messages (which walks up
 *     to every scrollable ancestor) hits a body whose scrollHeight
 *     is essentially the viewport, so it's a no-op there.
 *   - Both panes keep their scroll position independently while the
 *     other reflows (typing, suggestions appearing, citations
 *     expanding, etc).
 *
 * The chat starts OPEN at 36% width — narrow enough that the violations
 * surface stays the primary read, wide enough that chat answers render
 * comfortably. The user can close the chat; the toggle returns to the
 * top bar (no floating icons).
 */
export function ResultsLayout({ analysisId, children }: ResultsLayoutProps) {
  const [showChat, setShowChat] = useState(true);

  return (
    <div className="flex h-screen min-h-screen flex-col bg-background">
      <ResultsTopBar showChat={showChat} onToggleChat={() => setShowChat((v) => !v)} />

      {/*
        Outer content row fills the remaining viewport height below the
        top bar. `overflow-hidden` clips the panes at the viewport edge —
        nothing can bleed beyond. `flex` keeps the left/right split.
      */}
      <div className="flex flex-1 overflow-hidden">
        {/* Violations content — owns its own scrollbar. Width transitions
            to w-full when the chat closes. `min-w-0` is required so the
            flex child can shrink below its content's intrinsic width and
            the internal overflow actually triggers. `scrollbar-hide`
            matches the chat's own scrollbar treatment. */}
        <div
          className={cn(
            "min-w-0 flex-1 overflow-y-auto scrollbar-hide transition-[width] duration-200",
            showChat ? "w-[64%]" : "w-full",
          )}
        >
          {/*
            Inner wrapper carries the content's own padding so that when
            there's less content than the viewport, the padding still
            shows (matches the visual rhythm of the on-screen reference).
            `min-h-full` keeps the wrapper sized to the scroll container
            even on short result pages.
          */}
          <div className="min-h-full">{children}</div>
        </div>

        {/* Chat panel — also its own scroll context. The previous
            `sticky top-14 h-[calc(100vh-3.5rem)]` wrapper is gone: sticky
            only works in a parent scroll context, and now the chat pane
            IS the scroll context. `overflow-hidden` keeps the chat's
            own internal scroll container (`.flex-1.overflow-y-auto`
            inside `ComplianceChat`) the only thing that scrolls. */}
        {showChat && (
          <div className="w-[36%] shrink-0 overflow-hidden border-l border-border">
            <ComplianceChat
              analysisId={analysisId}
              onClose={() => setShowChat(false)}
            />
          </div>
        )}
      </div>
    </div>
  );
}