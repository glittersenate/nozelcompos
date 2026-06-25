"use client";

import Link from "next/link";
import {
  BookOpen,
  Code2,
  Database,
  GitBranch,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

export default function CopilotDeveloperGuidePage() {
  return (
    <main className="min-h-screen bg-background">
      <header className="border-b border-border bg-card/95">
        <div className="mx-auto flex h-16 max-w-4xl items-center gap-2 px-4">
          <BookOpen className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm font-medium text-foreground">
            Copilot developer guide
          </span>
        </div>
      </header>

      <div className="mx-auto max-w-4xl px-6 py-16 space-y-12">
        <section className="space-y-3 border-b border-border pb-8">
          <p className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
            Docs · Copilot · Developer guide
          </p>
          <h1 className="text-3xl font-medium text-foreground tracking-tight">
            Architecture overview
          </h1>
          <p className="text-muted-foreground max-w-2xl">
            Compliance Copilot orchestrates intent parsing, violation
            queries, correction generation, and file exports with audit
            tracking.
          </p>
        </section>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base font-medium">
              <GitBranch className="h-4 w-4 text-muted-foreground" />
              Data flow
            </CardTitle>
          </CardHeader>
          <CardContent>
            <pre className="rounded-md border border-border bg-muted p-4 overflow-x-auto text-xs font-mono text-foreground">
{`sequenceDiagram
  participant User
  participant Chat
  participant Copilot
  participant DB

  User->>Chat: Fix CA overtime violations
  Chat->>Copilot: parseIntent + queryViolations
  Copilot->>DB: Fetch violations
  Copilot-->>Chat: Preview + actionId
  Chat->>User: Preview card
  User->>Chat: Generate both
  Chat->>Copilot: generate files
  Copilot-->>Chat: CSV + emails`}
            </pre>
          </CardContent>
        </Card>

        <Separator />

        <section className="space-y-4">
          <h2 className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
            Core components
          </h2>
          <div className="grid gap-px overflow-hidden rounded-md border border-border bg-border md:grid-cols-2">
            <Card className="border-0 rounded-none bg-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base font-medium">
                  <Code2 className="h-4 w-4 text-muted-foreground" />
                  Intent parser
                </CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-muted-foreground">
                Regex-based parser in{" "}
                <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">
                  lib/copilot/intent-parser.ts
                </code>
                .
              </CardContent>
            </Card>
            <Card className="border-0 rounded-none bg-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base font-medium">
                  <Database className="h-4 w-4 text-muted-foreground" />
                  Violation query
                </CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-muted-foreground">
                Filtering and caching in{" "}
                <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">
                  lib/copilot/violation-query.ts
                </code>
                .
              </CardContent>
            </Card>
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
            API endpoints
          </h2>
          <pre className="rounded-md border border-border bg-muted p-4 overflow-x-auto text-xs font-mono text-foreground">
{`POST /api/copilot/preview
POST /api/copilot/generate
POST /api/chat (copilot routing when enabled)`}
          </pre>
        </section>

        <section className="space-y-3">
          <h2 className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
            Database schema
          </h2>
          <pre className="rounded-md border border-border bg-muted p-4 overflow-x-auto text-xs font-mono text-foreground">
{`copilot_actions
- id
- user_id
- analysis_id
- parsed_intent
- violations_count
- total_adjustment_amount
- action_taken

copilot_analytics
- id
- user_id
- analysis_id
- event_type
- metadata
- created_at`}
          </pre>
        </section>

        <section className="space-y-3">
          <h2 className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
            Testing
          </h2>
          <pre className="rounded-md border border-border bg-muted p-4 overflow-x-auto text-xs font-mono text-foreground">
{`npm run test:e2e
npm run test:e2e:ui
npm run test:e2e:headed`}
          </pre>
        </section>

        <section className="space-y-3">
          <h2 className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
            Feature flags
          </h2>
          <p className="text-sm text-muted-foreground">
            Configure{" "}
            <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">
              COPILOT_ENABLED
            </code>{" "}
            and{" "}
            <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">
              COPILOT_BETA_USERS
            </code>{" "}
            to control rollout. See the deployment checklist for staged
            rollout steps.
          </p>
        </section>

        <section>
          <Link
            href="/docs/copilot"
            className="text-foreground underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground text-sm"
          >
            Back to Copilot guide
          </Link>
        </section>
      </div>
    </main>
  );
}