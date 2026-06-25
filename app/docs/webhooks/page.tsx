export default function WebhooksDocsPage() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-16 space-y-12">
      <div className="space-y-3 border-b border-border pb-8">
        <p className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
          Docs · Webhooks
        </p>
        <h1 className="text-3xl font-medium text-foreground tracking-tight">
          Webhooks
        </h1>
        <p className="text-muted-foreground max-w-xl">
          Receive notifications when batch jobs complete.
        </p>
      </div>

      <section className="space-y-3">
        <h2 className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
          Events
        </h2>
        <ul className="space-y-2 text-sm text-muted-foreground">
          <li>
            <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground">
              batch.completed
            </code>{" "}
            — Sent when a batch finishes successfully.
          </li>
          <li>
            <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground">
              batch.failed
            </code>{" "}
            — Sent when a batch fails to process.
          </li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
          Payload
        </h2>
        <pre className="rounded-md border border-border bg-muted p-4 overflow-x-auto text-xs font-mono text-foreground">
{`{
  "event": "batch.completed",
  "batch_id": "uuid",
  "timestamp": "2026-01-21T10:30:00Z",
  "data": {
    "total_employees": 150,
    "violations_found": 12,
    "compliance_score": 92,
    "processing_time_seconds": 45.3,
    "status": "completed"
  }
}`}
        </pre>
      </section>

      <section className="space-y-3">
        <h2 className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
          Signature
        </h2>
        <p className="text-sm text-muted-foreground">
          Each request includes <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground">X-Nozel-Signature</code>{" "}
          with HMAC-SHA256 using your API key.
        </p>
        <pre className="rounded-md border border-border bg-muted p-4 overflow-x-auto text-xs font-mono text-foreground">
{`const crypto = require('crypto');
function verifyWebhookSignature(payload, signature, apiKey) {
  const hmac = crypto.createHmac('sha256', apiKey);
  hmac.update(JSON.stringify(payload));
  const expected = hmac.digest('hex');
  return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
}`}
        </pre>
      </section>

      <section className="space-y-3">
        <h2 className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
          Retry policy
        </h2>
        <p className="text-sm text-muted-foreground">
          We retry failed deliveries with the following schedule: immediate
          attempt, then after 5 seconds, then after 25 seconds. Return 2xx
          to acknowledge successful delivery.
        </p>
      </section>
    </main>
  );
}