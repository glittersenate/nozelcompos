"use client";

import { ExternalLink } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface CitationLinkProps {
  citation: string;
  className?: string;
}

export function CitationLink({ citation, className }: CitationLinkProps) {
  const url = `https://www.google.com/search?q=${encodeURIComponent(citation)}`;

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className={`inline-flex items-center gap-1 text-foreground underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground transition-colors ${
            className || ""
          }`}
        >
          <span>{citation}</span>
          <ExternalLink className="h-3 w-3 text-muted-foreground" />
        </a>
      </TooltipTrigger>
      <TooltipContent side="top" className="max-w-xs">
        <div className="space-y-1">
          <p className="font-semibold">{citation}</p>
          <p className="text-xs opacity-75">Search for this citation</p>
        </div>
      </TooltipContent>
    </Tooltip>
  );
}
