"use client";

import { ExternalLink } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { getCitationUrl, getCitationSearchUrl } from "@/lib/citation-links";
import { getLawTextPreview } from "@/lib/law-text-cache";

interface CitationLinkProps {
  citation: string;
  className?: string;
}

export function CitationLink({ citation, className }: CitationLinkProps) {
  const url = getCitationUrl(citation) || getCitationSearchUrl(citation);
  const preview = getLawTextPreview(citation);

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className={`inline-flex items-center gap-1 text-purple-600 dark:text-purple-400 underline decoration-purple-500/50 hover:decoration-purple-500 hover:text-purple-700 dark:hover:text-purple-300 transition-colors ${
            className || ""
          }`}
        >
          <span>{citation}</span>
          <ExternalLink className="h-3 w-3 text-purple-500" />
        </a>
      </TooltipTrigger>
      <TooltipContent side="top" className="max-w-xs">
        {preview ? (
          <div className="space-y-1">
            <p className="font-semibold">{preview.title}</p>
            <p className="text-xs opacity-90">{preview.summary}</p>
            {preview.effectiveDate && (
              <p className="text-xs opacity-75">
                Effective: {preview.effectiveDate}
              </p>
            )}
            <p className="text-xs opacity-75 pt-1 border-t border-white/20">
              Click to view official source
            </p>
          </div>
        ) : (
          <div className="space-y-1">
            <p className="font-semibold">{citation}</p>
            <p className="text-xs opacity-75">Click to view official source</p>
          </div>
        )}
      </TooltipContent>
    </Tooltip>
  );
}
