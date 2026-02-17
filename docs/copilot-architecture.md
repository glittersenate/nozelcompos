# Compliance Copilot Architecture

## System Diagram

```mermaid
sequenceDiagram
  participant User
  participant Chat
  participant FeatureFlags
  participant Copilot
  participant Cache
  participant DB

  User->>Chat: Fix CA overtime violations
  Chat->>FeatureFlags: isCopilotEnabledForUser
  FeatureFlags-->>Chat: enabled
  Chat->>Copilot: parseIntent + queryViolations
  Copilot->>Cache: check cache
  Cache-->>Copilot: hit/miss
  Copilot->>DB: fetch violations
  Copilot-->>Chat: preview + actionId
  Chat->>User: preview card
  User->>Chat: generate files
  Chat->>Copilot: generate CSV + emails
  Copilot-->>Chat: downloads
```

## Components

- Intent Parser: `lib/copilot/intent-parser.ts`
- Violation Query Engine: `lib/copilot/violation-query.ts`
- Correction Workflow: `lib/copilot/correction-workflow.ts`
- Email Templates: `lib/copilot/email-templates.ts`
- Feature Flags: `lib/feature-flags.ts`
- Analytics: `lib/analytics.ts`

## Database Schema

- `copilot_actions` tracks actions and previews
- `copilot_analytics` tracks usage events

## API Contracts

- `POST /api/copilot/preview`
- `POST /api/copilot/generate`
- `POST /api/chat` with copilot routing

## Performance Considerations

- In-memory caching for violation queries
- LRU memoization for intent parsing
- Timeout guards for preview/generate

## Security

- Clerk authentication enforced
- Feature flags limit rollout
- Monitoring endpoint gated by API key

## Roadmap

- Additional state support
- New payroll adapters
- Enhanced analytics dashboard
