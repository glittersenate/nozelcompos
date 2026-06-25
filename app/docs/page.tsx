"use client";

import Link from "next/link";
import { useState } from "react";
import {
  Copy,
  Check,
  BookOpen,
  Zap,
  BarChart3,
  ArrowRight,
  Download,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";

export default function DocsPage() {
  const [copiedSection, setCopiedSection] = useState<string | null>(null);

  const copyToClipboard = (text: string, section: string) => {
    navigator.clipboard.writeText(text);
    setCopiedSection(section);
    setTimeout(() => setCopiedSection(null), 2000);
  };

  const CodeBlock = ({
    code,
    section,
  }: {
    code: string;
    language: string;
    section: string;
  }) => (
    <div className="relative">
      <pre className="rounded-md border border-border bg-muted p-4 overflow-x-auto text-xs font-mono text-foreground">
        <code>{code}</code>
      </pre>
      <button
        onClick={() => copyToClipboard(code, section)}
        className="absolute top-2 right-2 p-2 rounded-md hover:bg-accent text-muted-foreground hover:text-foreground transition-colors"
        title="Copy to clipboard"
        aria-label="Copy to clipboard"
      >
        {copiedSection === section ? (
          <Check className="h-4 w-4" />
        ) : (
          <Copy className="h-4 w-4" />
        )}
      </button>
    </div>
  );

  return (
    <main className="min-h-screen bg-background">
      {/* Navigation Header */}
      <header className="sticky top-0 z-50 border-b border-border bg-card/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4">
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm font-medium text-foreground">
              API documentation
            </span>
          </div>
          <a
            href="/openapi.json"
            target="_blank"
            rel="noopener noreferrer"
            download
          >
            <Button variant="outline" size="sm" className="gap-2">
              <Download className="h-4 w-4" />
              OpenAPI spec
            </Button>
          </a>
        </div>
      </header>

      <div className="mx-auto max-w-4xl px-4 py-16">
        {/* Hero */}
        <section className="mb-16 space-y-4 border-b border-border pb-10">
          <p className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
            API · v1
          </p>
          <h1 className="text-3xl font-medium text-foreground tracking-tight">
            Nozel Compliance API
          </h1>
          <p className="text-muted-foreground max-w-2xl">
            Automate California payroll compliance checks with real-time
            analysis and rule-based violation detection.
          </p>

          {/* Feature Highlights */}
          <div className="grid grid-cols-1 gap-px overflow-hidden rounded-md border border-border bg-border sm:grid-cols-3 mt-8">
            <Card className="border-0 rounded-none bg-card">
              <CardContent className="pt-6 space-y-2">
                <Zap className="h-5 w-5 text-muted-foreground" />
                <p className="text-sm font-medium text-foreground">
                  Real-time analysis
                </p>
                <p className="text-xs text-muted-foreground">
                  Instant checks against the Labor Code and Wage Orders.
                </p>
              </CardContent>
            </Card>
            <Card className="border-0 rounded-none bg-card">
              <CardContent className="pt-6 space-y-2">
                <BarChart3 className="h-5 w-5 text-muted-foreground" />
                <p className="text-sm font-medium text-foreground">
                  Async batch
                </p>
                <p className="text-xs text-muted-foreground">
                  Process thousands of employees with webhooks.
                </p>
              </CardContent>
            </Card>
            <Card className="border-0 rounded-none bg-card">
              <CardContent className="pt-6 space-y-2">
                <BookOpen className="h-5 w-5 text-muted-foreground" />
                <p className="text-sm font-medium text-foreground">
                  California scope
                </p>
                <p className="text-xs text-muted-foreground">
                  Built around CA Labor Code, Wage Orders, and city minimums.
                </p>
              </CardContent>
            </Card>
          </div>
        </section>

        <Separator className="mb-12" />

        {/* Quick Start */}
        <section className="mb-12">
          <h2 className="text-xs font-normal uppercase tracking-wider text-muted-foreground mb-4">
            Quick start
          </h2>
          <ol className="space-y-4 list-decimal pl-5 marker:text-muted-foreground">
            <li className="text-sm text-foreground">
              <span className="font-medium">Get your API key</span> — visit{" "}
              <Link
                href="/dashboard/settings"
                className="text-foreground underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground"
              >
                Settings → API Keys
              </Link>
              .
            </li>
            <li className="text-sm text-foreground">
              <span className="font-medium">Authenticate</span> — include your
              key as a Bearer token in the Authorization header.
            </li>
            <li className="text-sm text-foreground">
              <span className="font-medium">Analyze</span> — POST to
              <code className="mx-1 rounded bg-muted px-1.5 py-0.5 font-mono text-xs">
                /api/v1/analyze
              </code>
              to check a single employee.
            </li>
          </ol>
        </section>

        <Separator className="mb-12" />

        {/* Authentication */}
        <section className="mb-12 space-y-4">
          <h2 className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
            Authentication
          </h2>
          <p className="text-sm text-muted-foreground">
            All API requests require Bearer token authentication. Include your
            API key in the Authorization header:
          </p>

          <CodeBlock
            code={"Authorization: Bearer api_nozel_xxxxxxxxxxxxx"}
            language="bash"
            section="auth-header"
          />

          <div className="rounded-md border border-border bg-card p-4">
            <p className="text-xs font-normal uppercase tracking-wider text-muted-foreground mb-1">
              Security
            </p>
            <p className="text-sm text-muted-foreground">
              Never expose your API key in client-side code. Always keep it
              server-side or use environment variables.
            </p>
          </div>
        </section>

        <Separator className="mb-12" />

        {/* API Endpoints */}
        <section className="mb-12 space-y-8">
          <h2 className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
            API endpoints
          </h2>

          {/* POST /analyze */}
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="font-mono text-xs">POST</Badge>
                <code className="text-sm font-mono">/api/v1/analyze</code>
              </div>
              <CardDescription>
                Single employee real-time compliance analysis.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div>
                <h4 className="text-xs font-normal uppercase tracking-wider text-muted-foreground mb-2">
                  Request body
                </h4>
                <CodeBlock
                  code={`{
  "name": "John Doe",
  "location": "CA",
  "hours_worked": 45,
  "gross_pay": 675,
  "industry": "Retail",
  "hourly_rate": 15,
  "classification": "Non-Exempt"
}`}
                  language="json"
                  section="analyze-request"
                />
              </div>

              <div>
                <h4 className="text-xs font-normal uppercase tracking-wider text-muted-foreground mb-2">
                  Response · 200 OK
                </h4>
                <CodeBlock
                  code={`{
  "success": true,
  "employee": { "name": "John Doe", "location": "CA" },
  "violations": [
    {
      "type": "OVERTIME",
      "severity": "HIGH",
      "description": "Employee worked overtime without proper compensation",
      "law_citation": "CA Labor Code §510",
      "penalty_estimate": "$850-$1,200",
      "suggested_fix": "Pay overtime at 1.5x for hours over 8/day"
    }
  ],
  "compliance_score": 65,
  "analysis_time_ms": 234
}`}
                  language="json"
                  section="analyze-response"
                />
              </div>

              <div>
                <h4 className="text-xs font-normal uppercase tracking-wider text-muted-foreground mb-2">
                  cURL
                </h4>
                <CodeBlock
                  code={`curl -X POST https://nozel.io/api/v1/analyze \\
  -H "Authorization: Bearer api_nozel_xxxxxxxxxxxxx" \\
  -H "Content-Type: application/json" \\
  -d '{
    "name": "John Doe",
    "location": "CA",
    "hours_worked": 45,
    "gross_pay": 675,
    "hourly_rate": 15
  }'`}
                  language="bash"
                  section="analyze-curl"
                />
              </div>

              <div>
                <h4 className="text-xs font-normal uppercase tracking-wider text-muted-foreground mb-2">
                  JavaScript
                </h4>
                <CodeBlock
                  code={`const response = await fetch('https://nozel.io/api/v1/analyze', {
  method: 'POST',
  headers: {
    'Authorization': 'Bearer api_nozel_xxxxxxxxxxxxx',
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    name: 'John Doe',
    location: 'CA',
    hours_worked: 45,
    gross_pay: 675,
    hourly_rate: 15
  })
});

const data = await response.json();
console.log(data);`}
                  language="javascript"
                  section="analyze-javascript"
                />
              </div>

              <div>
                <h4 className="text-xs font-normal uppercase tracking-wider text-muted-foreground mb-2">
                  Python
                </h4>
                <CodeBlock
                  code={`import requests

headers = {
    'Authorization': 'Bearer api_nozel_xxxxxxxxxxxxx',
    'Content-Type': 'application/json'
}

payload = {
    'name': 'John Doe',
    'location': 'CA',
    'hours_worked': 45,
    'gross_pay': 675,
    'hourly_rate': 15
}

response = requests.post(
    'https://nozel.io/api/v1/analyze',
    headers=headers,
    json=payload
)

print(response.json())`}
                  language="python"
                  section="analyze-python"
                />
              </div>
            </CardContent>
          </Card>

          {/* POST /batch */}
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="font-mono text-xs">POST</Badge>
                <code className="text-sm font-mono">/api/v1/batch</code>
              </div>
              <CardDescription>
                Async batch processing for multiple employees.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div>
                <h4 className="text-xs font-normal uppercase tracking-wider text-muted-foreground mb-2">
                  Request body
                </h4>
                <CodeBlock
                  code={`{
  "employees": [
    {
      "name": "John Doe",
      "location": "CA",
      "hours_worked": 45,
      "gross_pay": 675,
      "hourly_rate": 15
    }
  ]
}`}
                  language="json"
                  section="batch-request"
                />
              </div>

              <div>
                <h4 className="text-xs font-normal uppercase tracking-wider text-muted-foreground mb-2">
                  Response · 202 Accepted
                </h4>
                <CodeBlock
                  code={`{
  "success": true,
  "batch_id": "batch_7c9f8e2d1a5b",
  "status": "processing",
  "total_employees": 1,
  "estimated_completion_seconds": 15,
  "webhook_enabled": false
}`}
                  language="json"
                  section="batch-response"
                />
              </div>

              <div>
                <h4 className="text-xs font-normal uppercase tracking-wider text-muted-foreground mb-2">
                  cURL
                </h4>
                <CodeBlock
                  code={`curl -X POST https://nozel.io/api/v1/batch \\
  -H "Authorization: Bearer api_nozel_xxxxxxxxxxxxx" \\
  -H "Content-Type: application/json" \\
  -d '{
    "employees": [
      {
        "name": "John Doe",
        "location": "CA",
        "hours_worked": 45,
        "gross_pay": 675
      }
    ]
  }'`}
                  language="bash"
                  section="batch-curl"
                />
              </div>
            </CardContent>
          </Card>

          {/* GET /batch/{id}/status */}
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="font-mono text-xs">GET</Badge>
                <code className="text-sm font-mono">
                  /api/v1/batch/{"[id]"}/status
                </code>
              </div>
              <CardDescription>
                Check batch processing status and results.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div>
                <h4 className="text-xs font-normal uppercase tracking-wider text-muted-foreground mb-2">
                  URL parameters
                </h4>
                <div className="space-y-2 text-sm">
                  <div className="flex items-baseline gap-2">
                    <code className="rounded bg-muted px-2 py-0.5 font-mono text-xs">
                      id
                    </code>
                    <span className="text-muted-foreground">
                      The batch ID returned from the initial request.
                    </span>
                  </div>
                </div>
              </div>

              <div>
                <h4 className="text-xs font-normal uppercase tracking-wider text-muted-foreground mb-2">
                  Response · 200 OK
                </h4>
                <CodeBlock
                  code={`{
  "batch_id": "batch_7c9f8e2d1a5b",
  "status": "completed",
  "total_employees": 1,
  "violations_found": 1,
  "compliance_score": 92,
  "processing_time_seconds": 12.5
}`}
                  language="json"
                  section="batch-status-response"
                />
              </div>

              <div>
                <h4 className="text-xs font-normal uppercase tracking-wider text-muted-foreground mb-2">
                  cURL
                </h4>
                <CodeBlock
                  code={`curl -X GET https://nozel.io/api/v1/batch/batch_7c9f8e2d1a5b/status \\
  -H "Authorization: Bearer api_nozel_xxxxxxxxxxxxx"`}
                  language="bash"
                  section="batch-status-curl"
                />
              </div>
            </CardContent>
          </Card>

          {/* Keys Management */}
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <code className="text-sm font-mono">/api/v1/keys</code>
                <Badge variant="outline" className="ml-2 font-normal">
                  Dashboard only
                </Badge>
              </div>
              <CardDescription>
                Manage API keys (Clerk-authenticated, dashboard only).
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-8">
              <div className="rounded-md border border-border bg-card p-4">
                <p className="text-xs font-normal uppercase tracking-wider text-muted-foreground mb-1">
                  Access
                </p>
                <p className="text-sm text-muted-foreground">
                  Available only from the dashboard
                  (<Link
                    href="/dashboard/settings"
                    className="text-foreground underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground"
                  >
                    /dashboard/settings
                  </Link>
                  ) when signed in. This endpoint cannot be called with an API
                  key. Requires Pro subscription to create keys. Limited to
                  five keys per user.
                </p>
              </div>

              {/* GET */}
              <div className="border-l-2 border-border pl-4 space-y-3">
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="font-mono text-xs">GET</Badge>
                  <code className="text-sm font-mono">/api/v1/keys</code>
                </div>
                <p className="text-sm text-muted-foreground">
                  List all API keys with masked values.
                </p>
                <CodeBlock
                  code={`{
  "apiKeys": [
    {
      "id": "key_abc123",
      "name": "Production API Key",
      "key": "****...abc123",
      "webhook_url": "https://your-domain.com/webhooks/compliance",
      "created_at": "2024-01-15T10:30:00Z"
    }
  ]
}`}
                  language="json"
                  section="keys-list-response"
                />
              </div>

              {/* POST */}
              <div className="border-l-2 border-border pl-4 space-y-3">
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="font-mono text-xs">POST</Badge>
                  <code className="text-sm font-mono">/api/v1/keys</code>
                </div>
                <p className="text-sm text-muted-foreground">
                  Create a new API key.
                </p>
                <CodeBlock
                  code={`{
  "name": "Production API Key",
  "webhook_url": "https://your-domain.com/webhooks/compliance"
}`}
                  language="json"
                  section="keys-create-request"
                />
                <CodeBlock
                  code={`{
  "id": "key_abc123",
  "name": "Production API Key",
  "key": "api_nozel_xxxxxxxxxxxxx",
  "webhook_url": "https://your-domain.com/webhooks/compliance",
  "created_at": "2024-01-15T10:30:00Z"
}`}
                  language="json"
                  section="keys-create-response"
                />
              </div>

              {/* PATCH */}
              <div className="border-l-2 border-border pl-4 space-y-3">
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="font-mono text-xs">PATCH</Badge>
                  <code className="text-sm font-mono">/api/v1/keys</code>
                </div>
                <p className="text-sm text-muted-foreground">
                  Update webhook URL or test webhook endpoint.
                </p>
                <CodeBlock
                  code={`{
  "keyId": "key_abc123",
  "webhook_url": "https://your-domain.com/webhooks/new-endpoint"
}`}
                  language="json"
                  section="keys-update-webhook"
                />
                <CodeBlock
                  code={`{
  "keyId": "key_abc123",
  "test_webhook": true
}`}
                  language="json"
                  section="keys-test-webhook"
                />
              </div>

              {/* DELETE */}
              <div className="border-l-2 border-border pl-4 space-y-3">
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="font-mono text-xs">DELETE</Badge>
                  <code className="text-sm font-mono">/api/v1/keys</code>
                </div>
                <p className="text-sm text-muted-foreground">
                  Revoke (delete) an API key.
                </p>
                <CodeBlock
                  code={`{ "keyId": "key_abc123" }`}
                  language="json"
                  section="keys-delete-request"
                />
                <CodeBlock
                  code={`{
  "success": true,
  "message": "API key revoked successfully"
}`}
                  language="json"
                  section="keys-delete-response"
                />
              </div>

              <div className="rounded-md border border-border bg-card p-4">
                <p className="text-xs font-normal uppercase tracking-wider text-muted-foreground mb-1">
                  Security
                </p>
                <p className="text-sm text-muted-foreground">
                  Full API key is only shown once at creation. Store it
                  securely and never share it publicly. Masked keys (showing
                  last 8 characters) are returned in list operations.
                </p>
              </div>
            </CardContent>
          </Card>
        </section>

        <Separator className="mb-12" />

        {/* Rate Limiting */}
        <section className="mb-12 space-y-4">
          <h2 className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
            Rate limiting
          </h2>
          <p className="text-sm text-muted-foreground">
            API requests are rate-limited based on subscription tier. Rate
            limit information is included in every response header.
          </p>

          <div className="grid grid-cols-2 gap-px overflow-hidden rounded-md border border-border bg-border">
            <div className="bg-card p-4 space-y-1">
              <p className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
                Free plan
              </p>
              <p className="font-mono text-2xl tabular-nums text-foreground">
                100
              </p>
              <p className="text-xs text-muted-foreground">requests / hour</p>
            </div>
            <div className="bg-card p-4 space-y-1">
              <p className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
                Pro plan
              </p>
              <p className="font-mono text-2xl tabular-nums text-foreground">
                10,000
              </p>
              <p className="text-xs text-muted-foreground">requests / hour</p>
            </div>
          </div>

          <h4 className="text-xs font-normal uppercase tracking-wider text-muted-foreground mt-6">
            Response headers
          </h4>
          <CodeBlock
            code={`X-RateLimit-Limit: 10000
X-RateLimit-Remaining: 9998
X-RateLimit-Reset: 1705315200`}
            language="bash"
            section="rate-limit-headers"
          />

          <div className="rounded-md border border-border bg-card p-4">
            <p className="text-xs font-normal uppercase tracking-wider text-muted-foreground mb-1">
              Rate limit exceeded
            </p>
            <p className="text-sm text-muted-foreground">
              When you exceed rate limits, the API returns HTTP 429. Wait
              until the reset time before making new requests.
            </p>
          </div>
        </section>

        <Separator className="mb-12" />

        {/* Webhooks */}
        <section className="mb-12 space-y-4">
          <h2 className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
            Webhooks
          </h2>
          <p className="text-sm text-muted-foreground">
            Batch processing results are delivered via webhooks. Configure
            your webhook URL in the <code className="font-mono text-xs">/batch</code>{" "}
            request.
          </p>

          <Link href="/docs/webhooks">
            <Button variant="outline" className="gap-2">
              Webhook documentation
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </section>

        <Separator className="mb-12" />

        {/* Correction Files */}
        <section className="mb-12 space-y-4">
          <h2 className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
            Correction files
          </h2>
          <p className="text-sm text-muted-foreground">
            Export payroll correction CSVs formatted for Gusto, Rippling, ADP,
            QuickBooks, or a universal Generic format. Includes earning code
            mappings, upload guides, and batch export options.
          </p>

          <Link href="/docs/corrections">
            <Button variant="outline" className="gap-2">
              Correction files documentation
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </section>

        <Separator className="mb-12" />

        {/* Error Handling */}
        <section className="mb-12 space-y-4">
          <h2 className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
            Error handling
          </h2>
          <p className="text-sm text-muted-foreground">
            The API uses standard HTTP status codes. Error responses include
            details to help debug issues.
          </p>

          <div className="grid grid-cols-2 gap-px overflow-hidden rounded-md border border-border bg-border sm:grid-cols-4">
            {[
              { code: "200", label: "Success" },
              { code: "400", label: "Bad request" },
              { code: "401", label: "Unauthorized" },
              { code: "429", label: "Rate limited" },
            ].map((item) => (
              <div key={item.code} className="bg-card p-4 space-y-1">
                <p className="font-mono text-lg tabular-nums text-foreground">
                  {item.code}
                </p>
                <p className="text-xs text-muted-foreground">{item.label}</p>
              </div>
            ))}
          </div>

          <h4 className="text-xs font-normal uppercase tracking-wider text-muted-foreground mt-6">
            Error response format
          </h4>
          <CodeBlock
            code={`{
  "error": {
    "code": "INVALID_STATE",
    "message": "State 'XX' is not supported",
    "details": { "field": "state", "value": "XX" }
  }
}`}
            language="json"
            section="error-response"
          />
        </section>

        <Separator className="mb-12" />

        {/* Best Practices */}
        <section className="mb-12 space-y-4">
          <h2 className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
            Best practices
          </h2>

          <div className="space-y-px overflow-hidden rounded-md border border-border bg-border">
            {[
              {
                title: "Use batch processing for scale",
                body: "For processing multiple employees, use the async /batch endpoint with webhooks instead of multiple /analyze calls. This is more efficient and respects rate limits better.",
              },
              {
                title: "Implement exponential backoff",
                body: "When receiving rate limit (429) or temporary errors (5xx), implement exponential backoff before retrying.",
              },
              {
                title: "Verify webhook signatures",
                body: "Always verify webhook signatures using the X-Nozel-Signature header and your API key. Use HMAC-SHA256 for verification.",
              },
              {
                title: "Cache results appropriately",
                body: "Compliance rules change periodically. Consider a cache TTL of 1–7 days for employee compliance data.",
              },
              {
                title: "Monitor API usage",
                body: "Check rate limit headers in responses to monitor your usage and plan for scaling or upgrades.",
              },
            ].map((item) => (
              <Card
                key={item.title}
                className="border-0 rounded-none bg-card"
              >
                <CardHeader className="pb-2">
                  <CardTitle className="text-base font-medium">
                    {item.title}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground">{item.body}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        <Separator className="mb-12" />

        {/* Support */}
        <section className="mb-12 space-y-4">
          <h2 className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
            Need help?
          </h2>
          <p className="text-sm text-muted-foreground">
            For technical support, API questions, or integration assistance,
            reach out to our team.
          </p>

          <Link href="/contact">
            <Button className="gap-2">
              Contact support
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </section>

        <div className="py-8">
          <p className="text-xs text-muted-foreground text-center">
            Last updated · January 2025 · API version 1.0.0
          </p>
        </div>
      </div>
    </main>
  );
}