"use client";

import { useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { MessageSquare, X } from "lucide-react";
import { ComplianceChat } from "@/components/compliance-chat";
import { cn } from "@/lib/utils";

interface ResultsLayoutProps {
  analysisId: string;
  children: React.ReactNode;
}

export function ResultsLayout({ analysisId, children }: ResultsLayoutProps) {
  const [showChat, setShowChat] = useState(true);
  const [chatWidth, setChatWidth] = useState(33); // percentage
  const [isResizing, setIsResizing] = useState(false);
  const [status, setStatus] = useState<"processing" | "completed" | null>(null);
  const [hasRefreshedAfterCompletion, setHasRefreshedAfterCompletion] =
    useState(false);

  const handleMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    setIsResizing(true);
  };

  const handleMouseMove = useCallback(
    (e: MouseEvent) => {
      if (!isResizing) return;

      const container = document.getElementById("results-container");
      if (!container) return;

      const containerRect = container.getBoundingClientRect();
      const newChatWidth =
        ((containerRect.right - e.clientX) / containerRect.width) * 100;

      // Clamp between 20% and 50%
      const clampedWidth = Math.min(Math.max(newChatWidth, 20), 50);
      setChatWidth(clampedWidth);
    },
    [isResizing]
  );

  const handleMouseUp = () => {
    setIsResizing(false);
  };

  useEffect(() => {
    if (isResizing) {
      document.addEventListener("mousemove", handleMouseMove);
      document.addEventListener("mouseup", handleMouseUp);
      return () => {
        document.removeEventListener("mousemove", handleMouseMove);
        document.removeEventListener("mouseup", handleMouseUp);
      };
    }
  }, [isResizing, handleMouseMove]);

  // Poll analysis status while viewing results page
  // DISABLED: Since analysis is now synchronous, no need to poll
  useEffect(() => {
    // Analysis completes before results page loads, so always set to completed
    setStatus("completed");

    // No polling needed anymore
    return () => {};
  }, [analysisId]);

  return (
    <div className="relative">
      {/* In-progress banner */}
      {status === "processing" && (
        <div className="fixed left-1/2 top-2 z-50 -translate-x-1/2 rounded-md border border-border bg-card px-3 py-1 text-xs text-foreground shadow-md">
          Analysis running — results will update automatically
        </div>
      )}
      {/* Toggle Chat Button - Fixed position */}
      {!showChat && (
        <Button
          onClick={() => setShowChat(true)}
          className="fixed right-4 top-24 z-50"
          size="icon"
          variant="default"
        >
          <MessageSquare className="h-5 w-5" />
        </Button>
      )}

      {/* Main Content Area */}
      <div
        id="results-container"
        className="flex gap-0"
        style={{ cursor: isResizing ? "col-resize" : "default" }}
      >
        {/* Violations Content */}
        <div
          className="transition-all duration-300"
          style={{ width: showChat ? `${100 - chatWidth}%` : "100%" }}
        >
          {children}
        </div>

        {/* Resize Handle */}
        {showChat && (
          <div
            onMouseDown={handleMouseDown}
            className={cn(
              "group relative flex w-px cursor-col-resize items-center justify-center bg-border hover:bg-foreground/30 transition-colors",
              isResizing && "bg-foreground/50"
            )}
          >
            <div className="absolute inset-y-0 -left-1 -right-1" />
          </div>
        )}

        {/* Chat Panel */}
        {showChat && (
          <div
            className="relative bg-background"
            style={{ width: `${chatWidth}%` }}
          >
            <div className="sticky top-0 h-screen overflow-hidden">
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
