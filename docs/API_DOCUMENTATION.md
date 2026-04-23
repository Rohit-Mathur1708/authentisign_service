# API Documentation — AuthentiSign

All API endpoints live under the base prefix `/api/v1`. The backend runs on port `3001` by default.

**Interactive docs:** `http://localhost:3001/docs` (Swagger UI — start the backend first)

---

## Authentication

The API supports two authentication methods:

### JWT Bearer Token (primary)

Include the access token in the `Authorization` header:

```
Authorization: Bearer <access_token>
```

### API Key (service-to-service)

```
X-API-Key: ask_<your_key>
```

Most endpoints require authentication. Endpoints marked `(public)` do not require any credentials.

---

## Response Format

### Success

```json
{
  "data": { ... },
  "meta": { "total": 100, "page": 1, "limit": 20, "totalPages": 5 }
}
```

(Paginated list responses wrap results in `data` + `meta`.)

### Error

```json
{
  "statusCode": 400,
  "message": "email must be a valid email",
  "error": "Bad Request",
  "correlationId": "x-correlation-id-header-value"
}
```

---

## Pagination Parameters

Append to any list endpoint:

| Parameter   | Default           | Description             |
| ----------- | ----------------- | ----------------------- |
| `page`      | `1`               | Page number (1-indexed) |
| `limit`     | `20`              | Items per page          |
| `sortBy`    | endpoint-specific | Field to sort by        |
| `sortOrder` | `desc`            | `asc` or `desc`         |

---

## Health

### `GET /api/v1/health` (public)

Returns API liveness.

```json
{ "status": "ok", "timestamp": "2025-01-01T00:00:00.000Z" }
```

### `GET /api/v1/health/ready` (public)

Returns readiness (DB connectivity check).

```json
{ "status": "ready", "db": "connected" }
```

---

## Auth

### `POST /api/v1/auth/register` (public)

Register a new user and tenant.

**Body:**

```json
{
  "email": "user@example.com",
  "password": "SecurePass1!",
  "firstName": "Jane",
  "lastName": "Doe",
  "organizationName": "Acme Corp"
}
```

**Response:** `201`

```json
{
  "user": { "id": "...", "email": "user@example.com", "firstName": "Jane", ... },
  "tenant": { "id": "...", "name": "Acme Corp", ... },
  "accessToken": "eyJ...",
  "refreshToken": "eyJ..."
}
```

---

### `POST /api/v1/auth/login` (public)

Log in with email + password.

**Body:**

```json
{ "email": "admin@demo.com", "password": "Admin123!" }
```

**Response:** `200`

```json
{
  "accessToken": "eyJ...",
  "refreshToken": "eyJ...",
  "user": { ... },
  "tenant": { ... }
}
```

**Error codes:** `401 Unauthorized` (wrong credentials), `429 Too Many Requests` (account locked).

---

### `POST /api/v1/auth/refresh` (public)

Exchange a refresh token for a new access token.

**Body:**

```json
{ "refreshToken": "eyJ..." }
```

**Response:** `200`

```json
{ "accessToken": "eyJ...", "refreshToken": "eyJ..." }
```

---

### `POST /api/v1/auth/forgot-password` (public)

Request a password reset email.

**Body:** `{ "email": "user@example.com" }`

**Response:** `200` (always — does not reveal whether email exists)

---

### `POST /api/v1/auth/reset-password` (public)

Reset password using token from email.

**Body:**

```json
{ "token": "<reset-token>", "newPassword": "NewPassword1!" }
```

**Response:** `200` on success.

---

### `POST /api/v1/auth/accept-invite`

Accept a team invitation.

**Body:**

```json
{
  "token": "<invite-token>",
  "password": "NewPassword1!",
  "firstName": "John",
  "lastName": "Smith"
}
```

---

### `POST /api/v1/auth/send-code`

Send an MFA code via email or SMS.

**Body:** `{ "method": "email" }` or `{ "method": "sms" }`

---

### `POST /api/v1/auth/verify-code`

Verify a 6-digit MFA code.

**Body:** `{ "code": "123456" }`

---

### `POST /api/v1/auth/verify-mfa`

Complete MFA login with a TOTP code.

**Body:** `{ "code": "654321", "sessionToken": "..." }`

---

## Tenants

### `GET /api/v1/tenants/current`

Get the current tenant's profile and branding.

**Response:** `200`

```json
{
  "id": "...",
  "name": "Acme Corp",
  "slug": "acme-corp",
  "status": "ACTIVE",
  "branding": { "logoUrl": null, "primaryColor": "#2563EB" },
  "securityPolicy": { "mfaRequired": false, "maxLoginAttempts": 5 }
}
```

---

### `PATCH /api/v1/tenants/current`

Update tenant settings.

**Body:** `{ "name": "New Name" }`

---

### `PATCH /api/v1/tenants/current/branding`

Update branding settings.

**Body:**

```json
{
  "logoUrl": "https://example.com/logo.png",
  "primaryColor": "#1A56DB",
  "companyName": "Acme Corp",
  "emailFooter": "© 2025 Acme Corp"
}
```

---

### `PATCH /api/v1/tenants/current/security-policy`

Update login and password security settings.

**Body:**

```json
{
  "maxLoginAttempts": 3,
  "lockoutDurationMinutes": 60,
  "mfaRequired": true,
  "minPasswordLength": 12
}
```

---

## Users

### `GET /api/v1/users`

List users in the current tenant. Supports pagination.

**Response:** Paginated list of users.

---

### `POST /api/v1/users/invite`

Invite a new user to the tenant via email.

**Body:**

```json
{
  "email": "new@example.com",
  "firstName": "Sam",
  "lastName": "Jones",
  "roleId": "uuid-of-role"
}
```

**Response:** `201`

---

### `GET /api/v1/users/:id`

Get a specific user's details.

---

### `PATCH /api/v1/users/:id`

Update a user's name, status, or role.

**Body:** `{ "status": "INACTIVE" }` or `{ "roleId": "..." }`

---

### `DELETE /api/v1/users/:id`

Remove a user from the tenant (sets status to INACTIVE).

---

## Roles & Permissions

### `GET /api/v1/roles`

List all roles for the tenant.

---

### `POST /api/v1/roles`

Create a new role.

**Body:**

```json
{ "name": "Reviewer", "description": "Can view and approve documents" }
```

---

### `PATCH /api/v1/roles/:id`

Update a role's name or description.

---

### `DELETE /api/v1/roles/:id`

Delete a non-system role.

---

### `POST /api/v1/roles/:id/permissions`

Assign permission codes to a role.

**Body:**

```json
{
  "permissions": ["envelopes.create", "envelopes.send", "templates.view"]
}
```

---

### `GET /api/v1/roles/:id/permissions`

List permissions assigned to a role.

---

## Templates

### `GET /api/v1/templates`

List templates. Supports pagination + `?status=PUBLISHED` filter.

---

### `POST /api/v1/templates`

Create a new template.

**Body:**

```json
{
  "name": "NDA Agreement",
  "description": "Standard NDA",
  "documentAssetId": "uuid-of-uploaded-pdf",
  "category": "Legal"
}
```

**Response:** `201` with template object.

---

### `GET /api/v1/templates/:id`

Get full template details including fields and versions.

---

### `PATCH /api/v1/templates/:id`

Update template metadata.

---

### `DELETE /api/v1/templates/:id`

Delete a draft template.

---

### `POST /api/v1/templates/:id/publish`

Publish a template (makes it available for sending). Creates a new `TemplateVersion`.

---

### `POST /api/v1/templates/:id/archive`

Archive a published template.

---

### `POST /api/v1/templates/:id/clone`

Clone a template into a new DRAFT copy.

---

### `GET /api/v1/templates/:id/versions`

List version history for a template.

---

### `GET /api/v1/templates/:id/fields`

List all fields on the template (for the current version).

---

### `POST /api/v1/templates/:id/fields`

Add a field to the template.

**Body:**

```json
{
  "fieldType": "SIGNATURE",
  "pageNumber": 1,
  "x": 10.5,
  "y": 75.0,
  "width": 25.0,
  "height": 5.0,
  "recipientLabel": "signer1",
  "required": true
}
```

**VARIABLE field example:**

```json
{
  "fieldType": "VARIABLE",
  "pageNumber": 1,
  "normalizedX": 0.15,
  "normalizedY": 0.8,
  "normalizedWidth": 0.2,
  "normalizedHeight": 0.035,
  "label": "Employee Name",
  "recipientRole": "signer_1",
  "variableKey": "employee_name",
  "required": false
}
```

> **Note:** VARIABLE fields are read-only for signers. Values are set via the `variables` parameter on envelope creation. Max 10 VARIABLE fields per template. The `variableKey` must be unique snake_case (e.g. `employee_name`).

---

### `PATCH /api/v1/templates/:id/fields/:fieldId`

Update a field's position or settings.

---

### `DELETE /api/v1/templates/:id/fields/:fieldId`

Remove a field.

---

## Document Assets

### `POST /api/v1/document-assets/upload`

Upload a PDF file.

**Content-Type:** `multipart/form-data`  
**Field:** `file` (PDF)

**Response:** `201`

```json
{
  "id": "uuid",
  "filename": "contract.pdf",
  "pageCount": 3,
  "sizeBytes": 245760,
  "storagePath": "db7c2f12.../documents/uuid.pdf"
}
```

---

### `GET /api/v1/document-assets`

List uploaded documents for the tenant.

---

### `GET /api/v1/document-assets/:id`

Get metadata for a specific document.

---

### `GET /api/v1/document-assets/:id/download`

Download the raw PDF file.

**Response:** Binary PDF stream (`Content-Type: application/pdf`)

---

## Envelopes

### `GET /api/v1/envelopes`

List envelopes. Supports pagination + `?status=SENT` filter.

---

### `POST /api/v1/envelopes`

Create a new envelope.

**Body:**

```json
{
  "name": "Contractor NDA - John Smith",
  "templateId": "uuid",
  "message": "Please review and sign at your earliest convenience.",
  "variables": {
    "employee_name": "Jane Smith",
    "employee_id": "EMP-1234"
  }
}
```

| Field       | Type     | Description                                                                                                                                                                                             |
| ----------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `variables` | `object` | Optional. Key-value pairs for VARIABLE fields defined in the template. Keys must match the `variableKey` set on template fields. Values are prefilled into the document and shown read-only to signers. |

**Response:** `201` — Envelope in `DRAFT` status.

---

### `GET /api/v1/envelopes/:id`

Get full envelope details including documents, recipients, field values.

---

### `PATCH /api/v1/envelopes/:id`

Update envelope metadata while in DRAFT.

---

### `POST /api/v1/envelopes/:id/send`

Send the envelope. Validates recipients and documents, then:

1. Changes status to `SENT`
2. Generates signing tokens for each recipient
3. Sends notification emails
4. Creates audit event

**Body:** (optional overrides)

```json
{ "message": "Custom message for this send" }
```

---

### `POST /api/v1/envelopes/:id/void`

Cancel an envelope.

**Body:** `{ "reason": "Sent to wrong person" }`

---

### `POST /api/v1/envelopes/:id/remind`

Send reminder emails to pending recipients.

---

### `POST /api/v1/envelopes/:id/complete`

Manually mark an envelope as complete (admin action).

---

### `GET /api/v1/envelopes/:id/download`

Download the completed envelope as a flat PDF with signature images embedded.

**Response:** Binary PDF (`application/pdf`)

---

### `GET /api/v1/envelopes/:id/certificate`

Download the audit certificate PDF showing signer details, timestamps, IP addresses.

**Response:** Binary PDF (`application/pdf`)

---

### `GET /api/v1/envelopes/:id/timeline`

Get the event timeline for an envelope (list of AuditEvents scoped to this envelope).

---

## Recipients

### `GET /api/v1/recipients/envelope/:envelopeId`

List all recipients for an envelope.

---

### `POST /api/v1/recipients/envelope/:envelopeId`

Add a recipient to a draft envelope.

**Body:**

```json
{
  "name": "John Smith",
  "email": "john@example.com",
  "role": "SIGNER",
  "routingOrder": 1
}
```

---

### `GET /api/v1/recipients/:id`

Get a single recipient's details and current status.

---

### `DELETE /api/v1/recipients/:id`

Remove a recipient from a draft envelope.

---

## Signing (Public — no auth required)

These endpoints serve the public signing experience. Authentication is via a signed `signingToken` embedded in the URL.

### `GET /api/v1/signing/session/:token` (public)

Initialize or resume a signing session. Returns envelope details, fields, and signer info.

**Response:**

```json
{
  "envelope": { "id": "...", "name": "NDA Agreement", "status": "SENT" },
  "recipient": { "name": "John Smith", "email": "john@example.com" },
  "documents": [{ "id": "...", "filename": "nda.pdf" }],
  "fields": [
    { "id": "...", "fieldType": "SIGNATURE", "pageNumber": 1, "readOnly": false, ... },
    { "id": "...", "fieldType": "VARIABLE", "pageNumber": 1, "readOnly": true, "defaultValue": "Jane Smith", ... }
  ],
  "session": { "id": "...", "status": "ACTIVE" }
}
```

---

### `GET /api/v1/signing/session/:token/document` (public)

Download the PDF document for viewing in the signer page.

**Response:** Binary PDF stream.

---

### `POST /api/v1/signing/session/:token/fields` (public)

Submit field values (signatures and text inputs).

**Body:**

```json
{
  "fields": [
    {
      "fieldId": "uuid",
      "value": "John Smith",
      "signatureData": "data:image/png;base64,...",
      "signatureType": "TYPED"
    }
  ]
}
```

The `signatureData` is encrypted server-side using AES-256-GCM before storage.

---

### `POST /api/v1/signing/session/:token/complete` (public)

Mark signing as complete. Triggers:

- `SigningSession.status` → `COMPLETED`
- `EnvelopeRecipient.status` → `COMPLETED`
- Check if all recipients are done → if yes, mark `Envelope.status` → `COMPLETED`
- Fire webhooks, send completion notification

---

### `POST /api/v1/signing/session/:token/decline` (public)

Decline to sign.

**Body:** `{ "reason": "I disagree with the terms" }` (optional)

---

## Embed

### `POST /api/v1/embed/sessions`

Create an embed session for rendering the signing experience in an iframe.

**Body:**

```json
{
  "envelopeId": "uuid",
  "recipientEmail": "john@example.com",
  "returnUrl": "https://yourapp.com/signed"
}
```

**Response:** `201`

```json
{
  "token": "embed_xxx",
  "embedUrl": "http://localhost:5173/embed/sign/embed_xxx",
  "expiresAt": "2025-01-01T12:00:00.000Z"
}
```

---

### `GET /api/v1/embed/sessions/:token` (public)

Validate and retrieve an embed session. Used by the iframe client on load.

---

### `POST /api/v1/embed/sessions/:token/events` (public)

Post-message events from the iframe (e.g. `signing_complete`, `signing_declined`).

---

## Audit

### `GET /api/v1/audit`

List audit events. Supports pagination + `?envelopeId=uuid` filter.

**Response:** Paginated list of `AuditEvent` records.

---

## Webhooks

### `GET /api/v1/webhooks`

List registered webhook subscriptions for the tenant.

---

### `POST /api/v1/webhooks`

Create a webhook subscription.

**Body:**

```json
{
  "url": "https://your-system.com/webhooks/signdoc",
  "events": ["envelope.completed", "recipient.signed"],
  "secret": "your-hmac-secret",
  "description": "Production webhook"
}
```

**Response:** `201`

---

### `PATCH /api/v1/webhooks/:id`

Update URL, events, or active state.

---

### `DELETE /api/v1/webhooks/:id`

Remove a webhook subscription.

---

### `GET /api/v1/webhooks/:id/deliveries`

List delivery history for a webhook.

---

### `POST /api/v1/webhooks/:id/deliveries/:deliveryId/retry`

Manually retry a failed webhook delivery.

---

## API Keys

### `GET /api/v1/api-keys`

List active API keys for the tenant (hashed — raw key only shown at creation).

---

### `POST /api/v1/api-keys`

Create a new API key.

**Body:**

```json
{
  "name": "CI/CD Pipeline Key",
  "scopes": ["envelopes.create", "envelopes.send"],
  "expiresAt": "2026-12-31T00:00:00.000Z"
}
```

**Response:** `201`

```json
{
  "id": "uuid",
  "name": "CI/CD Pipeline Key",
  "rawKey": "ask_xxxxxxxxxxxxxxxxxxxx",
  "keyPrefix": "ask_xxxx",
  "scopes": ["envelopes.create", "envelopes.send"]
}
```

> ⚠ `rawKey` is only returned once. Store it securely.

---

### `DELETE /api/v1/api-keys/:id`

Revoke an API key immediately.

---

## Notifications

### `GET /api/v1/notifications/logs`

List email notification logs. Supports pagination.

---

## Reports

### `GET /api/v1/reports/envelope-stats`

Summary counts: total, sent, completed, voided this period.

**Query params:** `?period=30d`

---

### `GET /api/v1/reports/signing-activity`

Daily signing activity (count by day over a time window).

**Query params:** `?days=30`

---

### `GET /api/v1/reports/template-usage`

Template usage counts ranked by envelopes created.

---

## MFA

### `GET /api/v1/mfa/enrollment`

Get current user's MFA enrollment status.

---

### `POST /api/v1/mfa/enroll`

Enroll in MFA.

**Body:** `{ "method": "totp" }` or `{ "method": "email" }` or `{ "method": "sms", "phoneNumber": "+15551234567" }`

**Response for TOTP:** `{ "secret": "BASE32SECRET", "qrCode": "data:image/png;base64,..." }`

---

### `POST /api/v1/mfa/verify-enrollment`

Verify the TOTP setup by providing a valid code.

**Body:** `{ "code": "123456" }`

---

### `DELETE /api/v1/mfa/enrollment`

Remove MFA enrollment.

---

## Super Admin

> These endpoints are only accessible by super-admin users (`isSuperAdmin: true`).

### `GET /api/v1/super-admin/tenants`

List all tenants across the platform.

---

### `PATCH /api/v1/super-admin/tenants/:id`

Update any tenant's settings (including status, plan).

---

### `GET /api/v1/super-admin/users`

List all users across the platform.

---

## Webhook Payload Format

When an event fires, your endpoint receives a `POST` with this body:

```json
{
  "event": "envelope.completed",
  "timestamp": "2025-01-01T12:00:00.000Z",
  "tenantId": "uuid",
  "data": {
    "envelope": { "id": "...", "name": "NDA", "status": "COMPLETED" },
    "completedAt": "2025-01-01T12:00:00.000Z"
  }
}
```

Verify authenticity with the `X-Webhook-Signature` header:

```
X-Webhook-Signature: sha256=<hmac-sha256-hex>
```

Compute: `HMAC-SHA256(secret, rawBody)` and compare.

---

## Rate Limiting

The API enforces rate limiting via `ThrottlerModule`:

- Default: **60 requests per minute** per IP
- Exceeded limit → `429 Too Many Requests`
