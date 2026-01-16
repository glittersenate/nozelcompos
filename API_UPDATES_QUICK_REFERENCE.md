# API Documentation Updates - Quick Reference

## Webhook Security Header Fix

**File**: [app/docs/page.tsx](app/docs/page.tsx#L783)  
**Change**: `X-Webhook-Signature` → `X-Nozel-Signature`  
**Method**: HMAC-SHA256  
**Status**: ✅ Fixed and verified

---

## /api/v1/keys Endpoint - Complete CRUD Documentation

### OpenAPI Specification Updates

**File**: [public/openapi.json](public/openapi.json#L258-L478)

#### GET /api/v1/keys

```
Summary: List API keys (Dashboard only)
Auth: Clerk (session-based, security: [])
Response: 200 { apiKeys: MaskedApiKey[] }
         401 Unauthorized
```

#### POST /api/v1/keys

```
Summary: Create API key
Auth: Clerk (session-based, security: [])
Request: { name: string, webhook_url?: string }
Response: 201 ApiKeyCreatedResponse
         400 Invalid request or limit reached
         401 Unauthorized
Requirements: Pro subscription, max 5 keys/user
```

#### PATCH /api/v1/keys

```
Summary: Update API key webhook or test
Auth: Clerk (session-based, security: [])
Request: { keyId: string, webhook_url?: string|null, test_webhook?: boolean }
Response: 200 { success: boolean, message: string }
         400 Invalid request
         401 Unauthorized
```

#### DELETE /api/v1/keys

```
Summary: Revoke API key
Auth: Clerk (session-based, security: [])
Request: { keyId: string }
Response: 200 { success: boolean, message: string }
         401 Unauthorized or key not owned by user
```

### New Schema Definitions

**File**: [public/openapi.json](public/openapi.json#L691-L764)

#### MaskedApiKey

```json
{
  "id": string,
  "name": string,
  "key": string (masked with last 8 chars visible),
  "webhook_url": string|null,
  "created_at": ISO 8601 timestamp
}
```

#### ApiKeyCreatedResponse

```json
{
  "id": string,
  "name": string,
  "key": string (full key, shown once only),
  "webhook_url": string|null,
  "created_at": ISO 8601 timestamp
}
```

#### ApiKeyUpdateRequest

```json
{
  "keyId": string (required),
  "webhook_url": string|null (optional),
  "test_webhook": boolean (optional)
}
```

#### ApiKeyRequest (Updated)

```json
{
  "name": string (required),
  "webhook_url": string (optional)
}
```

### HTML Documentation Updates

**File**: [app/docs/page.tsx](app/docs/page.tsx#L456-L588)

- ✅ Added visual method indicators (GET=green, POST=blue, PATCH=yellow, DELETE=red)
- ✅ Documented all 4 CRUD operations with examples
- ✅ Clear Pro subscription requirement notice
- ✅ Security warnings about key masking
- ✅ Webhook testing example in PATCH section
- ✅ Key revocation example in DELETE section

---

## Key Distinctions

### Public API vs Dashboard API

| Aspect               | Public API             | Dashboard API           |
| -------------------- | ---------------------- | ----------------------- |
| **Endpoints**        | /analyze, /batch       | /keys                   |
| **Authentication**   | Bearer Token (API key) | Clerk Session           |
| **Access Method**    | Programmatic           | Web Dashboard Only      |
| **OpenAPI Security** | BearerAuth (global)    | security: [] (override) |
| **Subscription**     | Standard               | Pro                     |
| **Rate Limits**      | Per API key            | Per user                |

---

## Implementation Verification

All documentation changes have been validated against:

- ✅ [lib/webhook-sender.ts](lib/webhook-sender.ts) (webhook header implementation)
- ✅ [app/api/v1/keys/route.ts](app/api/v1/keys/route.ts) (endpoint implementation)
- ✅ [app/docs/webhooks/page.tsx](app/docs/webhooks/page.tsx) (existing webhook docs)

---

## Files Modified This Round

1. **public/openapi.json** - OpenAPI specification

   - Added 4 /keys methods (GET, POST, PATCH, DELETE)
   - Created 3 new schemas (MaskedApiKey, ApiKeyCreatedResponse, ApiKeyUpdateRequest)
   - Updated ApiKeyRequest schema
   - Applied security: [] to dashboard endpoint

2. **app/docs/page.tsx** - HTML API documentation
   - Expanded /keys section from 1 method to 4 methods
   - Added examples for all operations
   - Improved visual hierarchy with colored badges
   - Enhanced security documentation

---

## Ready for Integration ✅

The OpenAPI specification is now:

- ✅ Syntactically valid JSON
- ✅ Importable into Postman
- ✅ Completely documented for all CRUD operations
- ✅ Aligned with actual implementation
- ✅ Consistent with HTML documentation
- ✅ Clear about authentication and access restrictions
