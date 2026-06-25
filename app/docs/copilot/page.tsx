"use client";

import Link from "next/link";
import {
  BookOpen,
  MessageSquare,
  FileSpreadsheet,
  Mail,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";

export default function CopilotDocsPage() {
  return (
    <main className="min-h-screen bg-background">
      <header className="border-b border-border bg-card/95">
        <div className="mx-auto flex h-16 max-w-4xl items-center gap-2 px-4">
          <BookOpen className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm font-medium text-foreground">
            Compliance Copilot
          </span>
        </div>
      </header>

      <div className="mx-auto max-w-4xl px-6 py-16 space-y-12">
        <section className="space-y-4 border-b border-border pb-10">
          <Badge
            variant="outline"
            className="font-normal uppercase tracking-wider text-xs"
          >
            Guided remediation
          </Badge>
          <h1 className="text-3xl font-medium text-foreground tracking-tight">
            What is Compliance Copilot?
          </h1>
          <p className="text-muted-foreground max-w-2xl">
            Compliance Copilot helps you turn violation insights into
            actionable correction files. Ask for fixes in chat, review a
            preview, and download CSVs and email templates in minutes.
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
            Getting started
          </h2>
          <div className="grid gap-px overflow-hidden rounded-md border border-border bg-border md:grid-cols-3">
            <Card className="border-0 rounded-none bg-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base font-medium">
                  <MessageSquare className="h-4 w-4 text-muted-foreground" />
                  Open chat
                </CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-muted-foreground">
                Go to a results page and open the Compliance Assistant.
              </CardContent>
            </Card>
            <Card className="border-0 rounded-none bg-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base font-medium">
                  <FileSpreadsheet className="h-4 w-4 text-muted-foreground" />
                  Preview
                </CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-muted-foreground">
                Run a fix command to see a correction preview and breakdown.
              </CardContent>
            </Card>
            <Card className="border-0 rounded-none bg-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base font-medium">
                  <Mail className="h-4 w-4 text-muted-foreground" />
                  Generate files
                </CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-muted-foreground">
                Download payroll CSVs and optional employee notifications.
              </CardContent>
            </Card>
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
            Supported commands
          </h2>
          <div className="grid gap-px overflow-hidden rounded-md border border-border bg-border md:grid-cols-2">
            <Card className="border-0 rounded-none bg-card">
              <CardHeader>
                <CardTitle className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
                  Fix commands
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="list-disc pl-5 space-y-1 text-sm text-foreground">
                  <li>Fix CA overtime violations</li>
                  <li>Fix CA minimum wage violations</li>
                  <li>Fix CA meal break violations</li>
                </ul>
              </CardContent>
            </Card>
            <Card className="border-0 rounded-none bg-card">
              <CardHeader>
                <CardTitle className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
                  Query commands
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="list-disc pl-5 space-y-1 text-sm text-foreground">
                  <li>Show CA overtime violations</li>
                  <li>Show CA minimum wage violations</li>
                  <li>Show CA meal break violations</li>
                </ul>
              </CardContent>
            </Card>
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
            Using the preview card
          </h2>
          <p className="text-sm text-muted-foreground max-w-2xl">
            The preview card summarizes the number of violations, employees
            affected, and total adjustment amount. Review the breakdown and
            choose a payroll system before generating files.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
            Generating files
          </h2>
          <p className="text-sm text-muted-foreground max-w-2xl">
            Choose between CSV-only or CSV + emails. Copilot will prepare a
            CSV tailored to your payroll system and optional email templates.
          </p>
          <ul className="list-disc pl-5 text-sm text-muted-foreground space-y-1">
            <li>CSV only — payroll import file.</li>
            <li>CSV + emails — includes employee notification templates.</li>
          </ul>
        </section>

        <Separator />

        <section className="space-y-4">
          <h2 className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
            FAQ
          </h2>
          <dl className="space-y-4">
            <div>
              <dt className="text-sm font-medium text-foreground">
                What if no violations are found?
              </dt>
              <dd className="text-sm text-muted-foreground mt-1">
                Try a different violation type.
              </dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-foreground">
                Can I regenerate files?
              </dt>
              <dd className="text-sm text-muted-foreground mt-1">
                Yes, rerun the command or generate again from the preview.
              </dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-foreground">
                Which payroll systems are supported?
              </dt>
              <dd className="text-sm text-muted-foreground mt-1">
                Gusto, Rippling, ADP, QuickBooks, and Generic.
              </dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-foreground">
                How long are files available?
              </dt>
              <dd className="text-sm text-muted-foreground mt-1">
                Files are generated on demand and should be downloaded
                immediately.
              </dd>
            </div>
          </dl>
        </section>

        <section className="space-y-3">
          <h2 className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
            Need more help?
          </h2>
          <Link
            href="/docs/copilot/developer-guide"
            className="text-foreground underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground text-sm"
          >
            Read the developer guide
          </Link>
        </section>
      </div>
    </main>
  );
}