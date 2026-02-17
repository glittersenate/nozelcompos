"use client";

import Link from "next/link";
import { BookOpen, Sparkles, FileSpreadsheet, Mail } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";

export default function CopilotDocsPage() {
  return (
    <main className="min-h-screen bg-background">
      <header className="border-b border-border bg-card/95">
        <div className="mx-auto flex h-16 max-w-4xl items-center gap-2 px-4">
          <BookOpen className="h-5 w-5" />
          <span className="font-semibold">Compliance Copilot</span>
        </div>
      </header>

      <div className="mx-auto max-w-4xl px-4 py-12">
        <section className="mb-12">
          <Badge className="mb-4 bg-purple-500/20 text-purple-300">
            Guided Remediation
          </Badge>
          <h1 className="text-4xl font-bold mb-4">
            What is Compliance Copilot?
          </h1>
          <p className="text-lg text-muted-foreground">
            Compliance Copilot helps you turn violation insights into actionable
            correction files. Ask for fixes in chat, review a preview, and
            download CSVs and email templates in minutes.
          </p>
        </section>

        <Separator className="mb-10" />

        <section className="mb-12">
          <h2 className="text-2xl font-semibold mb-4">Getting Started</h2>
          <div className="grid gap-4 md:grid-cols-3">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Sparkles className="h-4 w-4 text-purple-400" />
                  Open Chat
                </CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-muted-foreground">
                Go to a results page and open the Compliance Assistant chat.
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <FileSpreadsheet className="h-4 w-4 text-purple-400" />
                  Preview
                </CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-muted-foreground">
                Run a fix command to see a correction preview and breakdown.
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Mail className="h-4 w-4 text-purple-400" />
                  Generate Files
                </CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-muted-foreground">
                Download payroll CSVs and optional employee notifications.
              </CardContent>
            </Card>
          </div>
        </section>

        <section className="mb-12">
          <h2 className="text-2xl font-semibold mb-4">Supported Commands</h2>
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Fix Commands</CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-muted-foreground">
                <ul className="list-disc pl-5 space-y-1">
                  <li>Fix CA overtime violations</li>
                  <li>Fix NY minimum wage violations</li>
                  <li>Fix TX meal break violations</li>
                </ul>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Query Commands</CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-muted-foreground">
                <ul className="list-disc pl-5 space-y-1">
                  <li>Show CA overtime violations</li>
                  <li>Show NY minimum wage violations</li>
                  <li>Show TX meal break violations</li>
                </ul>
              </CardContent>
            </Card>
          </div>
        </section>

        <section className="mb-12">
          <h2 className="text-2xl font-semibold mb-4">
            Using the Preview Card
          </h2>
          <p className="text-muted-foreground">
            The preview card summarizes the number of violations, employees
            affected, and total adjustment amount. Review the breakdown and
            choose a payroll system before generating files.
          </p>
        </section>

        <section className="mb-12">
          <h2 className="text-2xl font-semibold mb-4">Generating Files</h2>
          <p className="text-muted-foreground mb-4">
            Choose between CSV-only or CSV + Emails. Copilot will prepare a CSV
            tailored to your payroll system and optional email templates.
          </p>
          <ul className="list-disc pl-5 text-muted-foreground space-y-1">
            <li>CSV Only: payroll import file</li>
            <li>CSV + Emails: includes employee notification templates</li>
          </ul>
        </section>

        <section className="mb-12">
          <h2 className="text-2xl font-semibold mb-4">FAQ</h2>
          <div className="space-y-3 text-muted-foreground">
            <p>
              <strong>What if no violations are found?</strong> Try a different
              state or violation type.
            </p>
            <p>
              <strong>Can I regenerate files?</strong> Yes, rerun the command or
              generate again from the preview.
            </p>
            <p>
              <strong>Which payroll systems are supported?</strong> Gusto,
              Rippling, ADP, QuickBooks, and Generic.
            </p>
            <p>
              <strong>How long are files available?</strong> Files are generated
              on demand and should be downloaded immediately.
            </p>
          </div>
        </section>

        <section>
          <h2 className="text-2xl font-semibold mb-4">Need More Help?</h2>
          <Link
            href="/docs/copilot/developer-guide"
            className="text-purple-400 hover:underline"
          >
            Read the developer guide
          </Link>
        </section>
      </div>
    </main>
  );
}
