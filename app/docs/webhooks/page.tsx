export default function WebhooksDocsPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-2xl font-bold mb-4">Webhooks</h1>
      <p className="text-sm text-muted-foreground mb-6">
        Integrate webhook notifications to receive updates when batch jobs
        complete.
      </p>

      <section className="space-y-2 mb-8">
        <h2 className="text-xl font-semibold">Events</h2>
        <ul className="list-disc pl-6 text-sm">
          <li>
            <strong>batch.completed</strong> — Sent when a batch finishes
            successfully.
          </li>
          <li>
            <strong>batch.failed</strong> — Sent when a batch fails to process.
          </li>
        </ul>
      </section>

      <section className="space-y-2 mb-8">
        <h2 className="text-xl font-semibold">Payload</h2>
        <pre className="bg-muted p-4 rounded text-xs overflow-x-auto">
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

      <section className="space-y-2 mb-8">
        <h2 className="text-xl font-semibold">Signature</h2>
        <p className="text-sm">
          Each request includes <code>X-Nozel-Signature</code> with HMAC-SHA256
          using your API key.
        </p>
        <pre className="bg-muted p-4 rounded text-xs overflow-x-auto">
          {`const crypto = require('crypto');
function verifyWebhookSignature(payload, signature, apiKey) {
  const hmac = crypto.createHmac('sha256', apiKey);
  hmac.update(JSON.stringify(payload));
  const expected = hmac.digest('hex');
  return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
}`}
        </pre>
      </section>

      <section className="space-y-2">
        <h2 className="text-xl font-semibold">Retry Policy</h2>
        <p className="text-sm">
          We retry failed deliveries with the following schedule: immediate
          attempt, then after 5 seconds, then after 25 seconds. Return 2xx to
          acknowledge successful delivery.
        </p>
      </section>
    </main>
  );
}
