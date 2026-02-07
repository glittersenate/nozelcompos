"use client";

import Link from "next/link";
import { useState } from "react";
import {
  Copy,
  CheckCircle,
  BookOpen,
  Zap,
  BarChart3,
  Webhook,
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
    language,
    section,
  }: {
    code: string;
    language: string;
    section: string;
  }) => (
    <div className="relative">
      <pre className="bg-gradient-to-br from-slate-900 to-slate-800 rounded-lg p-4 overflow-x-auto text-sm font-mono text-slate-100 border border-purple-500/30">
        <code>{code}</code>
      </pre>
      <button
        onClick={() => copyToClipboard(code, section)}
        className="absolute top-2 right-2 p-2 hover:bg-purple-600/50 rounded transition-colors"
        title="Copy to clipboard"
      >
        {copiedSection === section ? (
          <CheckCircle className="h-4 w-4 text-green-400" />
        ) : (
          <Copy className="h-4 w-4 text-purple-300" />
        )}
      </button>
    </div>
  );

  return (
    <main className="min-h-screen bg-background">
      {/* Navigation Header */}
      <header className="sticky top-0 z-50 border-b border-border bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/60">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4">
          <div className="flex items-center gap-2">
            <BookOpen className="h-5 w-5" />
            <span className="font-semibold">API Docs</span>
          </div>
          <a
            href="/openapi.json"
            target="_blank"
            rel="noopener noreferrer"
            download
          >
            <Button variant="outline" size="sm" className="gap-2">
              <Download className="h-4 w-4" />
              OpenAPI Spec
            </Button>
          </a>
        </div>
      </header>

      <div className="mx-auto max-w-4xl px-4 py-12">
        {/* Hero Section */}
        <section className="mb-16">
          <h1 className="text-4xl font-bold mb-4">Nozel Compliance API</h1>
          <p className="text-lg text-muted-foreground mb-6">
            Automate compliance checks across US states and India with real-time
            AI-powered analysis and rule-based violation detection.
          </p>

          {/* Feature Highlights */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
            <Card>
              <CardContent className="pt-6">
                <Zap className="h-8 w-8 mb-2 text-blue-500" />
                <h3 className="font-semibold mb-1">Real-time Analysis</h3>
                <p className="text-sm text-muted-foreground">
                  Instant compliance checking with AI and rules engine
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <BarChart3 className="h-8 w-8 mb-2 text-green-500" />
                <h3 className="font-semibold mb-1">Async Batch Processing</h3>
                <p className="text-sm text-muted-foreground">
                  Process thousands of employees with webhooks
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <BookOpen className="h-8 w-8 mb-2 text-purple-500" />
                <h3 className="font-semibold mb-1">Multi-State Support</h3>
                <p className="text-sm text-muted-foreground">
                  CA, NY, TX, FL, IL, WA, and India rules
                </p>
              </CardContent>
            </Card>
          </div>
        </section>

        <Separator className="mb-12" />

        {/* Quick Start */}
        <section className="mb-12">
          <h2 className="text-2xl font-bold mb-4">Quick Start</h2>
          <div className="space-y-4">
            <div>
              <h3 className="font-semibold mb-2">1. Get Your API Key</h3>
              <p className="text-muted-foreground mb-3">
                Navigate to{" "}
                <Link
                  href="/dashboard/settings"
                  className="text-blue-500 hover:underline"
                >
                  Settings → API Keys
                </Link>{" "}
                to create a new API key.
              </p>
            </div>
            <div>
              <h3 className="font-semibold mb-2">
                2. Authenticate Your Request
              </h3>
              <p className="text-muted-foreground mb-3">
                Include your API key in the Authorization header as a Bearer
                token.
              </p>
            </div>
            <div>
              <h3 className="font-semibold mb-2">3. Start Analyzing</h3>
              <p className="text-muted-foreground">
                Send employee data to the `/analyze` endpoint to get real-time
                compliance checks.
              </p>
            </div>
          </div>
        </section>

        <Separator className="mb-12" />

        {/* Authentication */}
        <section className="mb-12">
          <h2 className="text-2xl font-bold mb-4">Authentication</h2>
          <p className="text-muted-foreground mb-6">
            All API requests require Bearer token authentication. Include your
            API key in the Authorization header:
          </p>

          <CodeBlock
            code={"Authorization: Bearer api_nozel_xxxxxxxxxxxxx"}
            language="bash"
            section="auth-header"
          />

          <div className="mt-4 p-4 bg-amber-500/10 border border-amber-500/20 rounded-lg">
            <p className="text-sm">
              <strong>Security:</strong> Never expose your API key in
              client-side code. Always keep it server-side or use environment
              variables.
            </p>
          </div>
        </section>

        <Separator className="mb-12" />

        {/* API Endpoints */}
        <section className="mb-12">
          <h2 className="text-2xl font-bold mb-4">API Endpoints</h2>

          {/* POST /analyze */}
          <Card className="mb-8">
            <CardHeader>
              <div className="flex items-center gap-2">
                <Badge className="bg-green-500/20 text-green-400">POST</Badge>
                <code className="text-sm font-mono">/api/v1/analyze</code>
              </div>
              <CardDescription>
                Single employee real-time compliance analysis
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div>
                <h4 className="font-semibold mb-2">Request Body</h4>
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
                <h4 className="font-semibold mb-2">Response (200 OK)</h4>
                <CodeBlock
                  code={`{
  "success": true,
  "employee": {
    "name": "John Doe",
    "location": "CA"
  },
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
                <h4 className="font-semibold mb-2">cURL Example</h4>
                <CodeBlock
                  code={`curl -X POST https://nozel.in/api/v1/analyze \\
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
                <h4 className="font-semibold mb-2">JavaScript Example</h4>
                <CodeBlock
                  code={`const response = await fetch('https://nozel.in/api/v1/analyze', {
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
                <h4 className="font-semibold mb-2">Python Example</h4>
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
    'https://nozel.in/api/v1/analyze',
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
          <Card className="mb-8">
            <CardHeader>
              <div className="flex items-center gap-2">
                <Badge className="bg-blue-500/20 text-blue-400">POST</Badge>
                <code className="text-sm font-mono">/api/v1/batch</code>
              </div>
              <CardDescription>
                Async batch processing for multiple employees
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div>
                <h4 className="font-semibold mb-2">Request Body</h4>
                <CodeBlock
                  code={`{
  "employees": [
    {
      "name": "John Doe",
      "location": "CA",
      "hours_worked": 45,
      "gross_pay": 675,
      "hourly_rate": 15
    },
    {
      "name": "Jane Smith",
      "location": "NY",
      "hours_worked": 40,
      "gross_pay": 720,
      "hourly_rate": 18
    }
  ]
}`}
                  language="json"
                  section="batch-request"
                />
              </div>

              <div>
                <h4 className="font-semibold mb-2">Response (202 Accepted)</h4>
                <CodeBlock
                  code={`{
  "success": true,
  "batch_id": "batch_7c9f8e2d1a5b",
  "status": "processing",
  "total_employees": 2,
  "estimated_completion_seconds": 15,
  "webhook_enabled": false
}`}
                  language="json"
                  section="batch-response"
                />
              </div>

              <div>
                <h4 className="font-semibold mb-2">cURL Example</h4>
                <CodeBlock
                  code={`curl -X POST https://nozel.in/api/v1/batch \\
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
          <Card className="mb-8">
            <CardHeader>
              <div className="flex items-center gap-2">
                <Badge className="bg-purple-500/20 text-purple-400">GET</Badge>
                <code className="text-sm font-mono">
                  /api/v1/batch/{"[id]"}/status
                </code>
              </div>
              <CardDescription>
                Check batch processing status and results
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div>
                <h4 className="font-semibold mb-2">URL Parameters</h4>
                <div className="space-y-2 text-sm">
                  <div>
                    <code className="bg-muted px-2 py-1 rounded">id</code>
                    <p className="text-muted-foreground">
                      The batch ID from the initial request
                    </p>
                  </div>
                </div>
              </div>

              <div>
                <h4 className="font-semibold mb-2">Response (200 OK)</h4>
                <CodeBlock
                  code={`{
  "batch_id": "batch_7c9f8e2d1a5b",
  "status": "completed",
  "total_employees": 2,
  "violations_found": 1,
  "compliance_score": 92,
  "processing_time_seconds": 12.5
}`}
                  language="json"
                  section="batch-status-response"
                />
              </div>

              <div>
                <h4 className="font-semibold mb-2">cURL Example</h4>
                <CodeBlock
                  code={`curl -X GET https://nozel.in/api/v1/batch/batch_7c9f8e2d1a5b/status \\
  -H "Authorization: Bearer api_nozel_xxxxxxxxxxxxx"`}
                  language="bash"
                  section="batch-status-curl"
                />
              </div>
            </CardContent>
          </Card>

          {/* Keys Management - Dashboard only (Clerk-authenticated) */}
          <Card className="mb-8">
            <CardHeader>
              <div className="flex items-center gap-2">
                <Badge className="bg-purple-500/20 text-purple-400">CRUD</Badge>
                <code className="text-sm font-mono">/api/v1/keys</code>
                <Badge variant="outline" className="ml-2">
                  Dashboard Only
                </Badge>
              </div>
              <CardDescription>
                Manage API keys for public API access (Clerk-authenticated,
                dashboard only)
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-8">
              <div className="p-4 bg-blue-500/10 border border-blue-500/20 rounded-lg">
                <p className="text-sm">
                  <strong>Access:</strong> Available only from the dashboard
                  (/dashboard/settings) when logged in with Clerk. This endpoint
                  cannot be called with an API key. Requires Pro subscription to
                  create keys. Limited to 5 keys per user.
                </p>
              </div>

              {/* GET Method */}
              <div className="border-l-4 border-green-500 pl-4">
                <div className="flex items-center gap-2 mb-4">
                  <Badge className="bg-green-500/20 text-green-400">GET</Badge>
                  <code className="text-sm font-mono">/api/v1/keys</code>
                </div>
                <p className="text-sm text-muted-foreground mb-3">
                  List all API keys with masked values
                </p>
                <div>
                  <h5 className="font-semibold mb-2">Response (200 OK)</h5>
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
              </div>

              {/* POST Method */}
              <div className="border-l-4 border-blue-500 pl-4">
                <div className="flex items-center gap-2 mb-4">
                  <Badge className="bg-blue-500/20 text-blue-400">POST</Badge>
                  <code className="text-sm font-mono">/api/v1/keys</code>
                </div>
                <p className="text-sm text-muted-foreground mb-3">
                  Create a new API key
                </p>
                <div className="mb-4">
                  <h5 className="font-semibold mb-2">Request Body</h5>
                  <CodeBlock
                    code={`{
  "name": "Production API Key",
  "webhook_url": "https://your-domain.com/webhooks/compliance"
}`}
                    language="json"
                    section="keys-create-request"
                  />
                </div>
                <div>
                  <h5 className="font-semibold mb-2">Response (201 Created)</h5>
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
              </div>

              {/* PATCH Method */}
              <div className="border-l-4 border-yellow-500 pl-4">
                <div className="flex items-center gap-2 mb-4">
                  <Badge className="bg-yellow-500/20 text-yellow-400">
                    PATCH
                  </Badge>
                  <code className="text-sm font-mono">/api/v1/keys</code>
                </div>
                <p className="text-sm text-muted-foreground mb-3">
                  Update webhook URL or test webhook endpoint
                </p>
                <div className="mb-4">
                  <h5 className="font-semibold mb-2">Update Webhook URL</h5>
                  <CodeBlock
                    code={`{
  "keyId": "key_abc123",
  "webhook_url": "https://your-domain.com/webhooks/new-endpoint"
}`}
                    language="json"
                    section="keys-update-webhook"
                  />
                </div>
                <div>
                  <h5 className="font-semibold mb-2">Test Webhook Endpoint</h5>
                  <CodeBlock
                    code={`{
  "keyId": "key_abc123",
  "test_webhook": true
}`}
                    language="json"
                    section="keys-test-webhook"
                  />
                </div>
              </div>

              {/* DELETE Method */}
              <div className="border-l-4 border-red-500 pl-4">
                <div className="flex items-center gap-2 mb-4">
                  <Badge className="bg-red-500/20 text-red-400">DELETE</Badge>
                  <code className="text-sm font-mono">/api/v1/keys</code>
                </div>
                <p className="text-sm text-muted-foreground mb-3">
                  Revoke (delete) an API key
                </p>
                <div className="mb-4">
                  <h5 className="font-semibold mb-2">Request Body</h5>
                  <CodeBlock
                    code={`{
  "keyId": "key_abc123"
}`}
                    language="json"
                    section="keys-delete-request"
                  />
                </div>
                <div>
                  <h5 className="font-semibold mb-2">Response (200 OK)</h5>
                  <CodeBlock
                    code={`{
  "success": true,
  "message": "API key revoked successfully"
}`}
                    language="json"
                    section="keys-delete-response"
                  />
                </div>
              </div>

              <div className="p-4 bg-amber-500/10 border border-amber-500/20 rounded-lg">
                <p className="text-sm">
                  <strong>Security:</strong> Full API key is only shown once at
                  creation. Store it securely and never share it publicly.
                  Masked keys (showing last 8 characters) are returned in list
                  operations.
                </p>
              </div>
            </CardContent>
          </Card>
        </section>

        <Separator className="mb-12" />

        {/* Rate Limiting */}
        <section className="mb-12">
          <h2 className="text-2xl font-bold mb-4">Rate Limiting</h2>
          <p className="text-muted-foreground mb-6">
            API requests are rate-limited based on your subscription tier. Rate
            limit information is included in every response header.
          </p>

          <div className="space-y-4 mb-6">
            <Card>
              <CardContent className="pt-6">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <h4 className="font-semibold mb-1">Free Plan</h4>
                    <p className="text-2xl font-bold">100</p>
                    <p className="text-sm text-muted-foreground">
                      requests/hour
                    </p>
                  </div>
                  <div>
                    <h4 className="font-semibold mb-1">Pro Plan</h4>
                    <p className="text-2xl font-bold">10,000</p>
                    <p className="text-sm text-muted-foreground">
                      requests/hour
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          <h4 className="font-semibold mb-2">Response Headers</h4>
          <CodeBlock
            code={`X-RateLimit-Limit: 10000
X-RateLimit-Remaining: 9998
X-RateLimit-Reset: 1705315200`}
            language="bash"
            section="rate-limit-headers"
          />

          <div className="mt-4 p-4 bg-red-500/10 border border-red-500/20 rounded-lg">
            <p className="text-sm">
              <strong>Rate Limit Exceeded:</strong> When you exceed rate limits,
              the API returns HTTP 429. Wait until the reset time before making
              new requests.
            </p>
          </div>
        </section>

        <Separator className="mb-12" />

        {/* Webhooks */}
        <section className="mb-12">
          <h2 className="text-2xl font-bold mb-4">Webhooks</h2>
          <p className="text-muted-foreground mb-6">
            Batch processing results are delivered via webhooks. Configure your
            webhook URL in the `/batch` request.
          </p>

          <Link href="/docs/webhooks">
            <Button variant="outline" className="gap-2">
              View Webhook Documentation
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </section>

        <Separator className="mb-12" />

        {/* Correction Files */}
        <section className="mb-12">
          <h2 className="text-2xl font-bold mb-4">Correction Files</h2>
          <p className="text-muted-foreground mb-6">
            Export payroll correction CSVs formatted for Gusto, Rippling, ADP,
            QuickBooks, or a universal Generic format. Includes earning code
            mappings, upload guides, and batch export options.
          </p>

          <Link href="/docs/corrections">
            <Button variant="outline" className="gap-2">
              View Correction Files Documentation
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </section>

        <Separator className="mb-12" />

        {/* Error Handling */}
        <section className="mb-12">
          <h2 className="text-2xl font-bold mb-4">Error Handling</h2>
          <p className="text-muted-foreground mb-6">
            The API uses standard HTTP status codes. Error responses include
            details to help debug issues.
          </p>

          <div className="space-y-4">
            <Card>
              <CardContent className="pt-6">
                <div className="grid grid-cols-4 gap-4">
                  <div>
                    <h4 className="font-semibold text-green-500">200</h4>
                    <p className="text-sm text-muted-foreground">Success</p>
                  </div>
                  <div>
                    <h4 className="font-semibold text-yellow-500">400</h4>
                    <p className="text-sm text-muted-foreground">Bad Request</p>
                  </div>
                  <div>
                    <h4 className="font-semibold text-red-500">401</h4>
                    <p className="text-sm text-muted-foreground">
                      Unauthorized
                    </p>
                  </div>
                  <div>
                    <h4 className="font-semibold text-red-500">429</h4>
                    <p className="text-sm text-muted-foreground">
                      Rate Limited
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          <h4 className="font-semibold mt-6 mb-2">Error Response Format</h4>
          <CodeBlock
            code={`{
  "error": {
    "code": "INVALID_STATE",
    "message": "State 'XX' is not supported",
    "details": {
      "field": "state",
      "value": "XX"
    }
  }
}`}
            language="json"
            section="error-response"
          />
        </section>

        <Separator className="mb-12" />

        {/* Best Practices */}
        <section className="mb-12">
          <h2 className="text-2xl font-bold mb-4">Best Practices</h2>

          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">
                  Use Batch Processing for Scale
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">
                  For processing multiple employees, use the async `/batch`
                  endpoint with webhooks instead of multiple `/analyze` calls.
                  This is more efficient and respects rate limits better.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">
                  Implement Exponential Backoff
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">
                  When receiving rate limit (429) or temporary errors (5xx),
                  implement exponential backoff before retrying.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">
                  Verify Webhook Signatures
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">
                  Always verify webhook signatures using the X-Nozel-Signature
                  header and your API key to ensure authenticity. Use
                  HMAC-SHA256 for verification.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">
                  Cache Results Appropriately
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">
                  Compliance rules change periodically. Consider cache TTL of
                  1-7 days for employee compliance data.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Monitor API Usage</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">
                  Check rate limit headers in responses to monitor your usage
                  and plan for scaling or upgrades.
                </p>
              </CardContent>
            </Card>
          </div>
        </section>

        <Separator className="mb-12" />

        {/* Support */}
        <section className="mb-12">
          <h2 className="text-2xl font-bold mb-4">Need Help?</h2>
          <p className="text-muted-foreground mb-6">
            For technical support, API questions, or integration assistance,
            reach out to our team:
          </p>

          <Link href="/contact">
            <Button className="gap-2">
              Contact Support
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </section>

        <div className="py-8">
          <p className="text-xs text-muted-foreground text-center">
            Last updated: January 2025 | API Version: 1.0.0
          </p>
        </div>
      </div>
    </main>
  );
}
