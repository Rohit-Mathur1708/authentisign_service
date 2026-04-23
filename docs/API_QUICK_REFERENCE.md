# AuthentiSign API Quick Reference

**Base URL:** `http://localhost:3001/api/v1`  
**Live Docs:** `http://localhost:3001/docs`

---

## Authentication

### Register

```bash
POST /auth/register
{
  "email": "user@example.com",
  "password": "SecurePass123!",
  "firstName": "John",
  "lastName": "Doe",
  "organizationName": "Acme Corp"
}
→ Returns: { user, tenant, tokens: { accessToken, refreshToken } }
```

### Login

```bash
POST /auth/login
{
  "email": "user@example.com",
  "password": "SecurePass123!"
}
→ Returns: { user, tokens: { accessToken, refreshToken } }
```

### Refresh Token

```bash
POST /auth/refresh
{
  "refreshToken": "eyJ..."
}
→ Returns: { accessToken, refreshToken }
```

**Use token:** `Authorization: Bearer <accessToken>`

---

## Document Assets

### Upload PDF

```bash
POST /document-assets/upload
Content-Type: multipart/form-data
Authorization: Bearer <token>

file: <binary PDF>

→ Returns: { id, fileName, pageCount, sizeBytes, ... }
```

---

## Templates

### Create Template

```bash
POST /templates
Authorization: Bearer <token>
{
  "name": "Contract Template",
  "description": "Employment contract",
  "documentAssetId": "doc-uuid",
  "tags": ["employment"]
}
→ Returns: { id, name, status: "DRAFT", ... }
```

### Add Field

```bash
POST /templates/:templateId/fields
Authorization: Bearer <token>
{
  "type": "SIGNATURE",           # or TEXT, DATE_SIGNED, CHECKBOX, etc.
  "label": "Employee Signature",
  "recipientLabel": "Employee",  # must match recipient label
  "page": 1,
  "x": 10,     # % of page width
  "y": 70,     # % of page height
  "width": 30,
  "height": 8,
  "required": true
}
→ Returns: { id, type, label, page, x, y, ... }
```

### Publish Template

```bash
POST /templates/:templateId/publish
Authorization: Bearer <token>
{
  "versionNotes": "Initial version"
}
→ Returns: { id, status: "PUBLISHED", version: { ... } }
```

### List Templates

```bash
GET /templates?status=PUBLISHED&page=1&limit=20
Authorization: Bearer <token>

→ Returns: { data: [...], meta: { total, page, limit } }
```

---

## Envelopes

### Create Envelope

```bash
POST /envelopes
Authorization: Bearer <token>
{
  "templateId": "template-uuid",
  "subject": "Please sign this",
  "message": "Review and sign attached document",
  "expiresAt": "2026-05-01T23:59:59Z"
}
→ Returns: { id, status: "DRAFT", templateId, ... }
```

### Add Recipient

```bash
POST /recipients/envelope/:envelopeId
Authorization: Bearer <token>
{
  "name": "Jane Doe",
  "email": "jane@example.com",
  "role": "SIGNER",              # or APPROVER, CC, VIEWER
  "recipientLabel": "Employee",  # maps to template fields
  "routingOrder": 1              # signing sequence
}
→ Returns: { id, name, email, status: "PENDING", ... }
```

### Send Envelope

```bash
POST /envelopes/:envelopeId/send
Authorization: Bearer <token>
{
  "sendNow": true
}
→ Returns: { id, status: "SENT", sentAt, ... }
```

### List Envelopes

```bash
GET /envelopes?status=SENT&page=1&limit=20
Authorization: Bearer <token>

→ Returns: { data: [...], meta: { total, page, limit } }
```

### Get Envelope

```bash
GET /envelopes/:envelopeId
Authorization: Bearer <token>

→ Returns: { id, subject, status, recipients: [...], ... }
```

### Void Envelope

```bash
POST /envelopes/:envelopeId/void
Authorization: Bearer <token>
{
  "reason": "Contract terms changed"
}
→ Returns: { id, status: "VOIDED", voidedAt, voidReason }
```

### Send Reminder

```bash
POST /envelopes/:envelopeId/remind
Authorization: Bearer <token>
{
  "message": "Reminder to sign"
}
→ Returns: { success: true, ... }
```

### Download Signed PDF

```bash
GET /envelopes/:envelopeId/download
Authorization: Bearer <token>

→ Returns: application/pdf (binary)
```

### Get Timeline

```bash
GET /envelopes/:envelopeId/timeline
Authorization: Bearer <token>

→ Returns: { events: [{ type, timestamp, actor, details }, ...] }
```

---

## Signing (Public, Token-Based)

### Access Signing Session

```bash
GET /signing/session/:signingToken

→ Returns: { session, envelope, documents, fields }
```

### Complete Signing

```bash
POST /signing/session/:signingToken/complete
{
  "fields": [
    {
      "id": "field-uuid",
      "value": "data:image/png;base64,..." # for signatures
    },
    {
      "id": "field2-uuid",
      "value": "John Doe"                  # for text
    }
  ]
}
→ Returns: { success: true, recipient: { status: "COMPLETED" }, ... }
```

---

## Users

### List Users

```bash
GET /users?page=1&limit=20
Authorization: Bearer <token>
```

### Invite User

```bash
POST /users/invite
Authorization: Bearer <token>
{
  "email": "newuser@example.com",
  "firstName": "New",
  "lastName": "User",
  "roleId": "role-uuid"
}
```

### Update User

```bash
PATCH /users/:userId
Authorization: Bearer <token>
{
  "status": "INACTIVE",
  "roleId": "new-role-uuid"
}
```

---

## Roles

### List Roles

```bash
GET /roles
Authorization: Bearer <token>
```

### Create Role

```bash
POST /roles
Authorization: Bearer <token>
{
  "name": "Reviewer",
  "description": "Can view and approve"
}
```

### Assign Permissions

```bash
POST /roles/:roleId/permissions
Authorization: Bearer <token>
{
  "permissions": [
    "envelopes.create",
    "envelopes.send",
    "templates.view"
  ]
}
```

---

## Tenants

### Get Current Tenant

```bash
GET /tenants/current
Authorization: Bearer <token>
```

### Update Branding

```bash
PATCH /tenants/current/branding
Authorization: Bearer <token>
{
  "logoUrl": "https://example.com/logo.png",
  "primaryColor": "#1A56DB",
  "companyName": "Acme Corp"
}
```

---

## Field Types

| Type          | Description      | Value Format                |
| ------------- | ---------------- | --------------------------- |
| `SIGNATURE`   | Signature pad    | `data:image/png;base64,...` |
| `INITIAL`     | Initials         | `data:image/png;base64,...` |
| `TEXT`        | Text input       | Plain string                |
| `FULL_NAME`   | Full name        | Plain string                |
| `EMAIL`       | Email            | Valid email string          |
| `DATE_SIGNED` | Auto-filled date | ISO date (auto)             |
| `CHECKBOX`    | Checkbox         | `"true"` or `"false"`       |
| `TITLE`       | Job title        | Plain string                |
| `COMPANY`     | Company name     | Plain string                |

---

## Recipient Roles

| Role       | Description                     |
| ---------- | ------------------------------- |
| `SIGNER`   | Must sign/fill fields           |
| `APPROVER` | Must approve before others sign |
| `CC`       | Receives copy only              |
| `VIEWER`   | View-only access                |

---

## Status Values

### Envelope Status

- `DRAFT` - Being configured
- `SENT` - Sent to recipients
- `IN_PROGRESS` - Some recipients completed
- `COMPLETED` - All required recipients done
- `VOIDED` - Cancelled
- `EXPIRED` - Past expiration date

### Recipient Status

- `PENDING` - Added but envelope not sent
- `SENT` - Invitation sent
- `VIEWED` - Opened signing session
- `COMPLETED` - Finished signing
- `DECLINED` - Refused to sign

---

## Common Patterns

### Sequential Signing

```bash
# Recipient 1 - routingOrder: 1
{ "name": "Employee", "routingOrder": 1, ... }

# Recipient 2 - routingOrder: 2 (waits for #1)
{ "name": "Manager", "routingOrder": 2, ... }
```

### Parallel Signing

```bash
# Both sign simultaneously
{ "name": "Employee", "routingOrder": 1, ... }
{ "name": "HR", "routingOrder": 1, ... }
```

---

## Error Format

```json
{
  "statusCode": 400,
  "message": "Validation failed",
  "error": "Bad Request",
  "correlationId": "abc-123",
  "details": [
    {
      "field": "email",
      "message": "email must be valid"
    }
  ]
}
```

---

## Quick cURL Examples

```bash
# Register
curl -X POST http://localhost:3001/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com","password":"Pass123!","firstName":"John","lastName":"Doe","organizationName":"Acme"}'

# Login
curl -X POST http://localhost:3001/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com","password":"Pass123!"}'

# Upload PDF
curl -X POST http://localhost:3001/api/v1/document-assets/upload \
  -H "Authorization: Bearer <token>" \
  -F "file=@contract.pdf"

# Create template
curl -X POST http://localhost:3001/api/v1/templates \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"name":"My Template","documentAssetId":"<doc-id>"}'

# Send envelope
curl -X POST http://localhost:3001/api/v1/envelopes/<envelope-id>/send \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"sendNow":true}'

# Download PDF
curl -X GET http://localhost:3001/api/v1/envelopes/<envelope-id>/download \
  -H "Authorization: Bearer <token>" \
  -o signed.pdf
```

---

## Pagination Parameters

| Parameter   | Default | Description             |
| ----------- | ------- | ----------------------- |
| `page`      | 1       | Page number (1-indexed) |
| `limit`     | 20      | Items per page          |
| `sortBy`    | varies  | Field to sort by        |
| `sortOrder` | `desc`  | `asc` or `desc`         |

**Example:** `/envelopes?page=2&limit=50&sortBy=createdAt&sortOrder=asc`

---

## Rate Limits

- **Default:** 100 requests per 15 minutes per IP
- **Login:** 5 attempts per 15 minutes per email
- **Account lockout:** After 5 failed login attempts (configurable)

---

## Environment URLs

| Environment | URL                                         |
| ----------- | ------------------------------------------- |
| Local Dev   | `http://localhost:3001/api/v1`              |
| Staging     | `https://staging-api.yourdomain.com/api/v1` |
| Production  | `https://api.yourdomain.com/api/v1`         |

---

**Generated:** April 6, 2026  
**Version:** 1.0  
**Last Updated:** April 6, 2026
