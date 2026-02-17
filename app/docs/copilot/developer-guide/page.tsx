"use client";

import Link from "next/link";
import { BookOpen, Code2, Database, GitBranch } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

export default function CopilotDeveloperGuidePage() {
  return (
    <main className="min-h-screen bg-background">
      <header className="border-b border-border bg-card/95">
        <div className="mx-auto flex h-16 max-w-4xl items-center gap-2 px-4">
          <BookOpen className="h-5 w-5" />
          <span className="font-semibold">Copilot Developer Guide</span>
        </div>
      </header>

      <div className="mx-auto max-w-4xl px-4 py-12">
        <section className="mb-10">
          <h1 className="text-4xl font-bold mb-4">Architecture Overview</h1>
          <p className="text-lg text-muted-foreground">
            Compliance Copilot orchestrates intent parsing, violation queries,
            correction generation, and file exports with audit tracking.
          </p>
        </section>

        <Card className="mb-10">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <GitBranch className="h-5 w-5 text-purple-400" />
              Data Flow
            </CardTitle>
          </CardHeader>
          <CardContent>
            <pre className="bg-slate-900 text-slate-100 rounded-lg p-4 overflow-x-auto text-sm">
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
  User->>Chat: Generate Both
  Chat->>Copilot: generate files
  Copilot-->>Chat: CSV + Emails`}
            </pre>
          </CardContent>
        </Card>

        <Separator className="mb-10" />

        <section className="mb-10">
          <h2 className="text-2xl font-semibold mb-4">Core Components</h2>
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Code2 className="h-4 w-4 text-purple-400" />
                  Intent Parser
                </CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-muted-foreground">
                Regex-based parser in `lib/copilot/intent-parser.ts`.
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Database className="h-4 w-4 text-purple-400" />
                  Violation Query
                </CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-muted-foreground">
                Filtering + caching in `lib/copilot/violation-query.ts`.
              </CardContent>
            </Card>
          </div>
        </section>

        <section className="mb-10">
          <h2 className="text-2xl font-semibold mb-4">API Endpoints</h2>
          <pre className="bg-slate-900 text-slate-100 rounded-lg p-4 overflow-x-auto text-sm">
            {`POST /api/copilot/preview
POST /api/copilot/generate
POST /api/chat (copilot routing when enabled)`}
          </pre>
        </section>

        <section className="mb-10">
          <h2 className="text-2xl font-semibold mb-4">Database Schema</h2>
          <pre className="bg-slate-900 text-slate-100 rounded-lg p-4 overflow-x-auto text-sm">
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

        <section className="mb-10">
          <h2 className="text-2xl font-semibold mb-4">Testing Guide</h2>
          <pre className="bg-slate-900 text-slate-100 rounded-lg p-4 overflow-x-auto text-sm">
            {`npm run test:e2e
npm run test:e2e:ui
npm run test:e2e:headed`}
          </pre>
        </section>

        <section className="mb-10">
          <h2 className="text-2xl font-semibold mb-4">Feature Flags</h2>
          <p className="text-muted-foreground">
            Configure `COPILOT_ENABLED` and `COPILOT_BETA_USERS` to control
            rollout. See the deployment checklist for staged rollout steps.
          </p>
        </section>

        <section>
          <Link
            href="/docs/copilot"
            className="text-purple-400 hover:underline"
          >
            Back to Copilot guide
          </Link>
        </section>
      </div>
    </main>
  );
}
