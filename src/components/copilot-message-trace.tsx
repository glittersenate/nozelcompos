"use client";

import { useState } from "react";
import {
  ChevronRight,
  FileSearch,
  UserSearch,
  Scale,
  Calculator,
  GitCompare,
  FileEdit,
  Download,
  Wrench,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface Citation {
  title: string;
  url: string;
  snippet: string;
}

interface CopilotMessageTraceProps {
  steps?: string[];
  citations?: Citation[];
}

/** Map raw tool names to a human label + icon for the trace list. */
const STEP_META: Record<
  string,
  { label: string; Icon: typeof Wrench }
> = {
  find_violations: { label: "Scanned violations", Icon: FileSearch },
  get_employee_detail: { label: "Pulled employee record", Icon: UserSearch },
  look_up_law: { label: "Searched labor law database", Icon: Scale },
  estimate_penalty_exposure: {
    label: "Estimated statutory penalty exposure",
    Icon: Calculator,
  },
  compare_to_previous_check: {
    label: "Compared to previous check",
    Icon: GitCompare,
  },
  prepare_corrections: { label: "Prepared corrections", Icon: FileEdit },
  export_corrections: { label: "Generated export file", Icon: Download },
};

export function labelFor(step: string) {
  return (
    STEP_META[step] ?? {
      label: step.replace(/_/g, " "),
      Icon: Wrench,
    }
  );
}

/**
 * Collapsible "Olga's process" disclosure shown beneath an assistant message.
 * Surfaces the REAL tools the agent ran (from `steps`) and the government law
 * sources it cited (from `citations`) — replacing the old fixed fake trace.
 */
export function CopilotMessageTrace({
  steps = [],
  citations = [],
}: CopilotMessageTraceProps) {
  const [open, setOpen] = useState(false);

  const hasSteps = steps.length > 0;
  const hasCitations = citations.length > 0;
  if (!hasSteps && !hasCitations) return null;

  const summaryParts: string[] = [];
  if (hasSteps) {
    summaryParts.push(`${steps.length} ${steps.length === 1 ? "step" : "steps"}`);
  }
  if (hasCitations) {
    summaryParts.push(
      `${citations.length} ${citations.length === 1 ? "source" : "sources"}`,
    );
  }

  return (
    <div className="mt-3 border-t border-border/50 pt-2.5">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="group flex w-full items-center gap-1.5 text-[10px] font-normal uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:text-foreground"
      >
        <ChevronRight
          className={cn(
            "h-3 w-3 transition-transform duration-200",
            open && "rotate-90",
          )}
        />
        <span>Olga&apos;s process</span>
        <span className="text-muted-foreground/60">·</span>
        <span className="normal-case tracking-normal text-muted-foreground/80">
          {summaryParts.join(" · ")}
        </span>
      </button>

      {open && (
        <div className="mt-3 space-y-4 pl-1">
          {hasSteps && (
            <div className="space-y-2">
              <p className="text-[10px] font-normal uppercase tracking-[0.22em] text-muted-foreground/70">
                Steps
              </p>
              <ol className="space-y-1.5">
                {steps.map((step, idx) => {
                  const { label, Icon } = labelFor(step);
                  return (
                    <li
                      key={`${step}-${idx}`}
                      className="flex items-center gap-2.5 text-xs text-foreground/90"
                    >
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-border bg-card">
                        <Icon className="h-3 w-3 text-muted-foreground" />
                      </span>
                      <span>{label}</span>
                    </li>
                  );
                })}
              </ol>
            </div>
          )}

          {hasCitations && (
            <div className="space-y-2">
              <p className="text-[10px] font-normal uppercase tracking-[0.22em] text-muted-foreground/70">
                Sources
              </p>
              <div className="space-y-1.5">
                {citations.map((citation, idx) => (
                  <a
                    key={`${citation.url}-${idx}`}
                    href={citation.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block rounded-md border border-border bg-card px-3 py-2 transition-colors hover:border-foreground/40 hover:bg-accent"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[9px] rounded-sm bg-foreground/10 px-1 text-foreground">
                        {idx + 1}
                      </span>
                      <span className="truncate text-xs font-medium text-foreground">
                        {citation.title}
                      </span>
                    </div>
                    {citation.snippet && (
                      <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-muted-foreground">
                        {citation.snippet}
                      </p>
                    )}
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
