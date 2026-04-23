# Signing Workflow — AuthentiSign

This document explains the complete lifecycle of a document from template creation to signed PDF download. It covers every step, every status transition, and the internal services involved.

---

## Overview

```
Template (DRAFT)
    ↓ publish
Template (PUBLISHED)
    ↓ create envelope
Envelope (DRAFT)
    ↓ attach documents + recipients
Envelope (DRAFT) — configured
    ↓ send
Envelope (SENT)
    ↓ [recipient receives email]
    ↓ [recipient opens link]
    ↓ [recipient signs fields]
EnvelopeRecipient (COMPLETED)  ← per recipient
    ↓ [all required recipients done]
Envelope (COMPLETED)
    ↓ download
PDF with embedded signature images
```

---

## Phase 1 — Template Creation

### 1.1 Create a Template

**Who:** Authenticated user with `templates.create` permission.

**API:** `POST /api/v1/templates`

The template is created with status `DRAFT`. At this stage it is not available for sending.

**What happens:**

- A `Template` record is created (status: `DRAFT`)
- Optionally linked to a `DocumentAsset` (an uploaded PDF)

### 1.2 Upload a Base Document

**API:** `POST /api/v1/document-assets/upload`

- PDF is stored to `{tenantId}/documents/{uuid}.pdf` via `StorageService`
- Page count is extracted using `pdf-lib`
- A `DocumentAsset` record is saved with `sizeBytes` and `pageCount`

### 1.3 Place Fields

**API:** `POST /api/v1/templates/:id/fields`

Each field has:

- A type (`SIGNATURE`, `TEXT`, `DATE_SIGNED`, `CHECKBOX`, etc.)
- A page number and position (`x`, `y`, `width`, `height` — all in % of page dimensions)
- A `recipientLabel` that maps to a signer slot
- A `required` flag

### 1.4 Publish the Template

**API:** `POST /api/v1/templates/:id/publish`

**What happens:**

- Template status changes: `DRAFT` → `PUBLISHED`
- A `TemplateVersion` record is created (with `versionNumber`, `publishedAt`)
- The Template's `currentVersionId` is set to the new version

The template can now be used to create envelopes.

---

## Phase 2 — Envelope Creation & Configuration

### 2.1 Create an Envelope

**API:** `POST /api/v1/envelopes`

**What happens:**

- An `Envelope` record is created (status: `DRAFT`)
- If a `templateId` is provided:
  - The template's `currentVersionId` is snapshotted into `templateVersionId`
  - Template fields are copied into the envelope context
- If no template: the envelope starts empty; documents and fields must be added manually

### 2.2 Attach a Document

**API:** `POST /api/v1/envelopes/:id/documents` (or via template)

- Creates an `EnvelopeDocument` record linking `EnvelopeId` → `DocumentAssetId`
- Multiple documents can be attached; the `order` field controls display sequence

### 2.3 Add Recipients

**API:** `POST /api/v1/recipients/envelope/:envelopeId`

Each recipient has:

- `name` and `email`
- A `role`: `SIGNER`, `APPROVER`, `CC`, or `VIEWER`
- A `routingOrder`: determines signing sequence (lower = earlier)

Recipients with the same `routingOrder` sign in parallel. Recipients with a higher `routingOrder` only receive their invitation after all lower-order signers complete.

---

## Phase 3 — Sending

### 3.1 Send the Envelope

**API:** `POST /api/v1/envelopes/:id/send`

**Validation checks:**

- Envelope must be in `DRAFT` status
- At least one `EnvelopeDocument` must be attached
- At least one `EnvelopeRecipient` must exist
- All required fields must have a recipient assigned

**What happens (in order):**

1. **Status update:** `Envelope.status` → `SENT`, `sentAt` = now
2. **Token generation** (for each SIGNER/APPROVER recipient):
   - A signed JWT is created: `{ recipientId, envelopeId, tenantId }`, signed with `SIGNER_TOKEN_SECRET`, expires after `SIGNER_TOKEN_EXPIRATION` (default 72h)
   - `EnvelopeRecipient.signingToken` is stored
   - `EnvelopeRecipient.tokenExpiresAt` is set
   - `EnvelopeRecipient.status` → `SENT`
3. **Email dispatch** (for routingOrder = 1 recipients):
   - `NotificationsService.sendSigningInvitation()` is called
   - Email contains a deep link: `{APP_WEB_URL}/sign/{signingToken}`
   - A `NotificationLog` record is written
4. **Audit event:** `ENVELOPE_SENT` with metadata
5. **Webhook fire:** `envelope.sent` event dispatched to all active subscriptions

---

## Phase 4 — Signing Experience

### 4.1 Signer Opens the Link

The signing URL is:

```
https://{APP_WEB_URL}/sign/{signingToken}
```

**Frontend page:** `pages/signing/SignerPage.tsx`

**What happens:**

1. The `SignerPage` component calls `GET /api/v1/signing/session/:token`
2. The backend validates the JWT token:
   - Signature check (SIGNER_TOKEN_SECRET)
   - Token expiration check
   - Envelope status must be `SENT` or `IN_PROGRESS`
3. If valid:
   - A `SigningSession` is created (status: `ACTIVE`) if one doesn't exist
   - `EnvelopeRecipient.status` → `VIEWED`
   - Returns: envelope details, fields (with positions), documents, session info

### 4.2 PDF Rendering

The signer's browser renders the PDF using an embedded viewer. Fields are overlaid on top of each page at their exact `(x, y, width, height)` positions (stored as percentages, converted to pixels by the frontend).

**API:** `GET /api/v1/signing/session/:token/document`

Returns the binary PDF file streamed directly from `StorageService`.

### 4.3 Signature Capture

For `SIGNATURE` and `INITIALS` fields, a modal opens (`SignatureModal.tsx`) with three tabs:

| Tab        | Method                                    | Result                    |
| ---------- | ----------------------------------------- | ------------------------- |
| **Type**   | Render text in cursive font on `<canvas>` | `signatureType: TYPED`    |
| **Draw**   | Capture mouse/touch strokes on `<canvas>` | `signatureType: DRAWN`    |
| **Upload** | Accept PNG/JPG file                       | `signatureType: UPLOADED` |

In all cases, the canvas content is exported as a `data:image/png;base64,...` string.

### 4.4 Submitting Fields

**API:** `POST /api/v1/signing/session/:token/fields`

**Body example:**

```json
{
  "fields": [
    {
      "fieldId": "uuid-of-signature-field",
      "signatureData": "data:image/png;base64,...",
      "signatureType": "DRAWN"
    },
    {
      "fieldId": "uuid-of-text-field",
      "value": "John Smith"
    }
  ]
}
```

**What happens for each field:**

**Signature fields:**

1. Strip the `data:image/png;base64,` prefix to get raw base64
2. Generate a random 12-byte IV (`crypto.getRandomValues`)
3. Encrypt using AES-256-GCM:
   - Key: `SIGNATURE_ENCRYPTION_KEY` env var (falls back to `JWT_SECRET`)
   - Input: raw base64 string
   - Output: `{ dataEncrypted, iv, authTag }` — all stored as hex strings
4. Create a `SignatureArtifact` record

**Text/checkbox/other fields:**

1. Create a `FieldValue` record with the plain string value
2. DATE_SIGNED fields auto-fill with the current ISO timestamp

### 4.5 Completing the Signing Session

**API:** `POST /api/v1/signing/session/:token/complete`

**What happens:**

1. Verify all `required` fields have been submitted
2. `SigningSession.status` → `COMPLETED`
3. `EnvelopeRecipient.status` → `COMPLETED`, `completedAt` = now
4. Fire webhook: `recipient.signed`
5. **Check if envelope is complete:**
   - Query all SIGNER/APPROVER recipients
   - If all are `COMPLETED`:
     - `Envelope.status` → `COMPLETED`, `completedAt` = now
     - `NotificationsService.sendEnvelopeCompleted()` to the sender
     - Fire webhook: `envelope.completed`
6. **If routingOrder sequencing is enabled:**
   - Find next `routingOrder` group
   - Generate tokens for that group
   - Send invitation emails to next signers
7. Create audit event: `ENVELOPE_COMPLETED` or `RECIPIENT_SIGNED`

### 4.6 Post-Signing Redirect

If `Envelope.signRedirectUrl` is set, the signer is redirected there after completion. Otherwise they see the built-in completion screen.

---

## Phase 5 — Decline Flow

**API:** `POST /api/v1/signing/session/:token/decline`

**What happens:**

1. `EnvelopeRecipient.status` → `DECLINED`, `declinedAt` = now
2. `Envelope.status` → `DECLINED`
3. Email notification sent to envelope creator
4. Webhook: `recipient.declined`
5. Audit event: `RECIPIENT_DECLINED`

---

## Phase 6 — Downloading the Completed Envelope

### 6.1 Flatten PDF with Signatures

**API:** `GET /api/v1/envelopes/:id/download`

This is the most complex download operation. The service:

1. **Fetch envelope data:** Load `EnvelopeDocument`, `TemplateField` positions, `SignatureArtifact` records, `FieldValue` records
2. **For each document:**
   a. Load raw PDF bytes from `StorageService`
   b. Parse the PDF using `pdf-lib` (`PDFDocument.load`)
   c. **For each signature field on each page:**
   - Load the `SignatureArtifact` for that field
   - Decrypt: `AES-256-GCM decrypt(dataEncrypted, iv, authTag)` → base64 PNG
   - Convert base64 to `Uint8Array`
   - Embed as PNG: `pdfDoc.embedPng(bytes)`
   - Convert % positions to points: `x = field.x / 100 * pageWidth`, etc.
   - Draw on page: `page.drawImage(embeddedImage, { x, y, width, height })`
     d. **For each text/date field:**
   - Draw text using `page.drawText(value, { x, y, size, font })`
3. Serialize: `pdfDoc.save()` → `Uint8Array`
4. Return as HTTP response with `Content-Type: application/pdf` and `Content-Disposition: attachment`

### 6.2 Audit Certificate

**API:** `GET /api/v1/envelopes/:id/certificate`

Generates a separate PDF document containing:

- Envelope metadata (name, created, sent, completed dates)
- List of recipients with: name, email, IP address, user agent, timestamp
- Document hash (SHA-256 of original PDF)

---

## Voiding an Envelope

**API:** `POST /api/v1/envelopes/:id/void`

Can be done from any active status (`SENT`, `IN_PROGRESS`).

**What happens:**

1. `Envelope.status` → `VOIDED`, `voidedAt` = now, `voidReason` = provided reason
2. All `ACTIVE` signing sessions: `status` → `VOIDED`
3. All `PENDING`/`SENT` recipients: `status` → void-notified (no status change — tokens become unusable because envelope status check fails)
4. Email notifications sent to all recipients
5. Webhook: `envelope.voided`
6. Audit event: `ENVELOPE_VOIDED`

---

## Routing Order (Sequential Signing)

When multiple signers have different `routingOrder` values, signing happens sequentially:

```
routingOrder=1: Legal Team (must sign first)
routingOrder=2: Customer (receives email only after Legal Team completes)
routingOrder=3: CEO (receives email only after Customer completes)
```

Implementation:

- On send: only `routingOrder=1` recipients receive emails
- When all `routingOrder=N` recipients complete: system automatically generates tokens and sends emails to `routingOrder=N+1` recipients
- This is handled in `signing.service.ts` → `checkAndAdvanceRoutingOrder()`

---

## Embed Signing Flow

For signing inside an `<iframe>` (e.g. embedded in a third-party host application):

1. **Host app** calls `POST /api/v1/embed/sessions` → receives `{ embedUrl, token }`
2. **Host app** loads `embedUrl` in an `<iframe>`
3. **Iframe** loads `EmbedSignerPage`, which calls `GET /api/v1/embed/sessions/:token`
4. Normal signing flow proceeds inside the iframe
5. On completion, the iframe fires `window.parent.postMessage({ type: 'signing_complete' }, '*')`
6. **Host app** listens for this message and takes further action

---

## Status Machine Summary

### Envelope Status

```
DRAFT
  → SENT (on send action)
  → VOIDED (from any non-terminal state)

SENT
  → IN_PROGRESS (when first recipient views)
  → COMPLETED (if single recipient completes immediately)
  → DECLINED (when any recipient declines)

IN_PROGRESS
  → COMPLETED (when all required recipients complete)
  → DECLINED (when any recipient declines)

COMPLETED   ← terminal
VOIDED      ← terminal
DECLINED    ← terminal
```

### Recipient Status

```
PENDING
  → SENT (when their invitation email is dispatched)
  → VIEWED (when they open the signing link)
  → COMPLETED (when they submit all required fields)
  → DECLINED (when they click "Decline")
  → BOUNCED (email delivery failure — tracked via NotificationLog)
```

---

## Security Notes

- Signing tokens are short-lived JWTs (default 72 hours). They are bound to a specific `recipientId` and `envelopeId`.
- Signature images are encrypted at rest (AES-256-GCM) — raw PNG data is never stored plaintext.
- IP address and user agent are captured at signing time for the audit certificate.
- Access codes (optional PIN per recipient) are enforced before the signing session is created.
- Token validation always checks: JWT signature, expiry, and that the envelope is in an active state.
