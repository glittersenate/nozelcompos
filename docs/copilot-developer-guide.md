# Compliance Copilot Developer Guide

## Architecture Overview

### System Components

```
User Chat (Frontend)
    ↓
Chat API /api/chat
    ↓
[Feature Flag Check] → Intent Parser → [Is it a copilot command?]
    ├─ YES → Copilot Preview API /api/copilot/preview
    │         ↓
    │         Violation Query (with cache)
    │         ↓
    │         Correction Workflow
    │         ↓
    │         [Track analytics]
    │         ↓
    │         Return preview data
    │
    └─ NO → GPT API → Return general response
```

## Core Components

### Feature Flags (`lib/feature-flags.ts`)

Control copilot availability per user and environment.

```typescript
import { isCopilotEnabledForUser } from "@/lib/feature-flags";

// Check if copilot is enabled for current user
const enabled = await isCopilotEnabledForUser(userId);
```

**Environment Variables:**

- `COPILOT_ENABLED` - Global enable/disable (true/false)
- `COPILOT_BETA_USERS` - Comma-separated user IDs for beta access

### Intent Parser (`lib/copilot/intent-parser.ts`)

Analyzes user messages to extract intent (fix vs query) and parameters.

```typescript
import { parseIntent } from "@/lib/copilot/intent-parser";

const intent = await parseIntent("Fix CA overtime violations");
// Returns: { type: "fix", state: "CA", violationType: "overtime", command: "Fix CA overtime violations" }
```

**Cached automatically:**

- LRU cache with 100-entry limit
- Cache stats available via `getCacheStats("intent_parser")`

### Violation Query (`lib/copilot/violation-query.ts`)

Queries and filters violations with intelligent caching.

```typescript
import { queryViolations } from "@/lib/copilot/violation-query";

const result = await queryViolations({
  analysisId: "check-123",
  state: "CA",
  violationType: "overtime",
});
// Returns: { violations: [...], summary: {...} }
```

**Caching:**

- 5-minute TTL per query
- Cache key: `{analysisId}-{state}-{violationType}-{severity}`
- Invalidate with: `invalidateViolationCache()`

### Correction Workflow (`lib/copilot/correction-workflow.ts`)

Generates corrections and workflow metadata.

```typescript
import { createCorrectionWorkflow } from "@/lib/copilot/correction-workflow";

const workflow = await createCorrectionWorkflow(
  {
    analysisId: "check-123",
    violations: [...],
    state: "CA",
    violationType: "overtime",
  },
  userId
);

// workflow.preview - Frontend preview data
// workflow.actionId - Store for next step
```

### Analytics (`lib/analytics.ts`)

Tracks all copilot interactions for monitoring.

```typescript
import {
  trackCommandSent,
  trackPreviewShown,
  trackFileGenerated,
} from "@/lib/analytics";

// Track when user sends command
await trackCommandSent(userId, analysisId, intent, command);

// Track when preview is shown
await trackPreviewShown(userId, actionId, preview, analysisId);

// Track when files are generated
await trackFileGenerated(userId, actionId, outputType, metadata, analysisId);
```

**Analytics Table:**

```sql
copilot_analytics (
  id UUID,
  user_id VARCHAR,
  analysis_id VARCHAR,
  event_type VARCHAR, -- "command_sent", "preview_shown", "csv_generated", "emails_generated", "error"
  metadata JSONB,
  created_at TIMESTAMPTZ
)
```

### Performance Monitoring (`lib/monitoring/copilot-metrics.ts`)

Tracks response times and cache statistics.

```typescript
import { recordResponseTime } from "@/lib/monitoring/copilot-metrics";

const startTime = Date.now();
// ... do work ...
recordResponseTime("copilot_preview", Date.now() - startTime);
```

**Available Metrics:**

- `copilot_usage_count` - Total copilot requests
- `copilot_error_count` - Total errors
- `copilot_response_time_ms` - Response time histogram

## API Endpoints

### POST /api/copilot/preview

Generate correction preview without files.

**Request:**

```javascript
{
  analysisId: "check-123",      // Required: analysis ID
  state: "CA",                  // Optional: state filter
  violationType: "overtime"     // Optional: violation type filter
}
```

**Response (200 OK):**

```javascript
{
  success: true,
  preview: {
    violations: 5,
    employees: 3,
    severity: "high",
    totalAdjustment: 2450.00,
    breakdown: {
      overtime: { violations: 5, employees: 3 }
    }
  },
  actionId: "action-123"
}
```

**Error Responses:**

- `401` - Unauthorized (no auth token)
- `403` - Forbidden (feature flag disabled or not beta)
- `400` - Bad request (missing analysisId, no violations found)
- `404` - Analysis not found
- `429` - Rate limit exceeded
- `504` - Request timeout (>30 seconds)

### POST /api/copilot/generate

Generate downloadable CSV and/or email files.

**Request:**

```javascript
{
  actionId: "action-123",           // Required: from preview step
  outputType: "csv_only" | "both",  // Default: "csv_only"
  payrollSystem: "Gusto"            // Required: payroll system name
}
```

**Response (200 OK):**

```javascript
{
  success: true,
  downloads: {
    csv: {
      content: "base64...",
      filename: "nozel-corrections-CA-overtime-2026-02-17.csv",
      mimeType: "text/csv"
    },
    emails: {  // Only if outputType === "both"
      content: "base64...",
      filename: "employee-notifications-2026-02-17.zip",
      mimeType: "application/zip"
    }
  }
}
```

**Error Responses:**

- `400` - Invalid payload (bad outputType, invalid payroll system)
- `403` - Forbidden (feature flag disabled)
- `404` - Action not found
- `429` - Rate limit exceeded
- `504` - Request timeout (>60 seconds)

### GET /api/monitoring/copilot-health

Health check endpoint for monitoring infrastructure.

**Response (200 OK):**

```javascript
{
  status: "healthy",
  timestamp: "2026-02-17T10:30:45Z",
  database: { connected: true, latency_ms: 15 },
  metrics: {
    copilot_usage_count: 1250,
    copilot_error_count: 3,
    copilot_response_time_ms: {
      mean: 850,
      max: 2100,
      p95: 1500
    }
  }
}
```

## Database Schema

### copilot_actions Table

Stores copilot action history for each preview/generate session.

```sql
CREATE TABLE copilot_actions (
  id VARCHAR PRIMARY KEY,
  user_id VARCHAR NOT NULL,
  analysis_id VARCHAR NOT NULL,
  parsed_intent JSONB,           -- { state, violationType, intent_type }
  preview JSONB,                 -- Correction preview data
  action_taken VARCHAR,          -- "csv_only" or "both"
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_copilot_actions_user ON copilot_actions(user_id);
CREATE INDEX idx_copilot_actions_analysis ON copilot_actions(analysis_id);
```

### copilot_analytics Table

Tracks all copilot events for analytics and monitoring.

```sql
CREATE TABLE copilot_analytics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id VARCHAR NOT NULL,
  analysis_id VARCHAR,
  event_type VARCHAR NOT NULL,   -- "command_sent", "preview_shown", etc.
  metadata JSONB,                -- Event-specific data
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_copilot_analytics_user ON copilot_analytics(user_id);
CREATE INDEX idx_copilot_analytics_event ON copilot_analytics(event_type);
CREATE INDEX idx_copilot_analytics_created ON copilot_analytics(created_at DESC);
```

## Request Flow - Complete Example

### Step 1: User sends chat message

```
POST /api/chat
Body: { content: "Fix CA overtime violations", analysisId: "check-123" }
```

### Step 2: Chat endpoint checks feature flag

```typescript
const isCopilotEnabled = await isCopilotEnabledForUser(userId);
if (!isCopilotEnabled) {
  // Fall back to GPT
  return gptResponse;
}
```

### Step 3: Intent parsing

```typescript
const intent = await parseIntent("Fix CA overtime violations");
// intent: { type: "fix", state: "CA", violationType: "overtime" }
```

### Step 4: Route to copilot preview

```
POST /api/copilot/preview
Body: { analysisId: "check-123", state: "CA", violationType: "overtime" }
```

### Step 5: Query violations with cache

```typescript
const result = await queryViolations({
  analysisId: "check-123",
  state: "CA",
  violationType: "overtime",
});
// Cached if same query in last 5 minutes
```

### Step 6: Create correction workflow

```typescript
const workflow = await createCorrectionWorkflow(
  {
    analysisId: "check-123",
    violations: result.violations,
    state: "CA",
    violationType: "overtime",
  },
  userId,
);
```

### Step 7: Track analytics

```typescript
await trackPreviewShown(
  userId,
  workflow.actionId,
  workflow.preview,
  "check-123",
);
recordResponseTime("copilot_preview", elapsed);
```

### Step 8: Return to chat

```
Chat message with inline correction preview card
actionId stored for next generate step
```

### Step 9: User generates files

```
POST /api/copilot/generate
Body: { actionId: "action-123", outputType: "both", payrollSystem: "Gusto" }
```

### Step 10: Generate and download

```typescript
const csv = await workflow.generateCSV("Gusto");
const emails = await workflow.generateEmails();
const zipBuffer = await generateEmailZip(emails);

// Base64 encode and return
return { downloads: { csv: {...}, emails: {...} } };
```

## Performance Considerations

### Query Caching

- **Violation queries** are cached for 5 minutes
- Cache key includes state, violationType, severity filters
- Invalidate with `invalidateViolationCache()` if violations updated

### Intent Parsing

- **LRU cache** with 100-entry limit
- Same message cached indefinitely until eviction
- Empty cache when deploying with new intent parser logic

### Email Generation

- **ZIP compression** at level 6 (balanced speed/size)
- **25 MB size limit** with error if exceeded
- Streamed compression to avoid memory issues

### Request Timeouts

- **Preview endpoint**: 30 second timeout
- **Generate endpoint**: 60 second timeout
- Returns `504 Service Unavailable` on timeout

## Testing

### Unit Tests

```bash
npm test -- lib/copilot
```

### E2E Tests

```bash
# Requires TEST_ANALYSIS_ID, TEST_USER_EMAIL, TEST_USER_PASSWORD
npm run test:e2e

# Run with UI
npm run test:e2e:ui

# Run in headed mode
npm run test:e2e:headed
```

### Manual Testing Checklist

- [ ] Fix command returns preview
- [ ] Query command skips preview
- [ ] GPT fallback works for non-copilot questions
- [ ] CSV contains correct data
- [ ] Email ZIP contains HTML/TXT files
- [ ] Feature flag disables copilot
- [ ] Analytics events recorded
- [ ] Cache stats accumulate
- [ ] Timeouts return 504 after 30/60 seconds

## Deployment

### Pre-Deploy Checks

1. Run E2E test suite: `npm run test:e2e`
2. Check error rate in staging
3. Verify analytics table exists: `\dt copilot_analytics`
4. Test feature flag behavior
5. Establish response time baselines

### Feature Flag Rollout

1. **Phase 1**: Deploy with `COPILOT_ENABLED=false`
2. **Phase 2**: Enable for beta users: `COPILOT_BETA_USERS=user1,user2,user3`
3. **Phase 3**: Gradually increase beta users
4. **Phase 4**: Enable globally: `COPILOT_ENABLED=true`

### Monitoring Post-Deploy

- Watch error rate in `/api/monitoring/copilot-health`
- Monitor response times (target <2s for preview, <3s for generate)
- Check cache hit rates: `getCacheStats("copilot_violation_query")`
- Review analytics events for usage patterns

## Troubleshooting

### High Error Rate

Check:

1. Feature flag status: `COPILOT_ENABLED`
2. Analytics table exists: `SELECT COUNT(*) FROM copilot_analytics`
3. Recent error events: `SELECT * FROM copilot_analytics WHERE event_type = 'error' LIMIT 10`
4. Database connectivity and latency

### Slow Response Times

Check:

1. Cache stats: `getCacheStats("violation_query")` - aim for >50% hit rate
2. Database query performance: Check query logs
3. GPT API latency: May indicate external service issue
4. Response time histogram: `getCopilotMetrics().copilot_response_time_ms`

### Missing Analytics Events

Check:

1. Table exists and migrations applied
2. Supabase admin credentials correct
3. Network error logs in generate/preview endpoints
4. User has correct permissions

---

For questions or issues, check the user guide, deployment checklist, or contact the platform team.
