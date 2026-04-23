# API Getting Started Guide — Step-by-Step Workflow

This guide walks you through the complete AuthentiSign API workflow from user registration to document signing. Follow these steps in sequence to create your first signed document.

**Base URL:** `http://localhost:3001/api/v1` (development)  
**Live API Docs:** `http://localhost:3001/docs` (Swagger UI)

---

## Prerequisites

- Backend server running on `http://localhost:3001`
- Valid email address for registration
- PDF file ready for upload (optional for testing)

---

## Table of Contents

1. [User Registration](#step-1-user-registration)
2. [User Login](#step-2-user-login)
3. [Upload Document Asset](#step-3-upload-document-asset)
4. [Create Template](#step-4-create-template)
5. [Add Fields to Template](#step-5-add-fields-to-template)
6. [Publish Template](#step-6-publish-template)
7. [Create Envelope](#step-7-create-envelope)
8. [Add Recipients](#step-8-add-recipients)
9. [Send Envelope](#step-9-send-envelope)
10. [Access Signing Session](#step-10-access-signing-session)
11. [Complete Signing](#step-11-complete-signing)
12. [Download Signed Document](#step-12-download-signed-document)

---

## Step 1: User Registration

**Description:** Register a new user and create a tenant organization. This is your first step if you don't have an account yet.

### Request

**Method:** `POST`  
**Endpoint:** `/api/v1/auth/register`  
**Authentication:** None (public endpoint)

**Headers:**

```json
{
  "Content-Type": "application/json"
}
```

**Payload:**

```json
{
  "email": "admin@example.com",
  "password": "SecurePass123!",
  "firstName": "John",
  "lastName": "Doe",
  "organizationName": "Acme Corporation"
}
```

**Field Descriptions:**

- `email` (string, required): Valid email address, must be unique
- `password` (string, required): Minimum 8 characters, must include uppercase, lowercase, number, and special character
- `firstName` (string, required): User's first name
- `lastName` (string, required): User's last name
- `organizationName` (string, required): Your company/organization name (creates a new tenant)

### Response

**Status:** `201 Created`

```json
{
  "user": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "email": "admin@example.com",
    "firstName": "John",
    "lastName": "Doe",
    "status": "ACTIVE",
    "tenantId": "660e8400-e29b-41d4-a716-446655440001",
    "roleId": "770e8400-e29b-41d4-a716-446655440002",
    "createdAt": "2026-04-06T10:00:00.000Z"
  },
  "tenant": {
    "id": "660e8400-e29b-41d4-a716-446655440001",
    "name": "Acme Corporation",
    "slug": "acme-corporation",
    "status": "ACTIVE"
  },
  "tokens": {
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```

**What Happens:**

1. New user account created
2. New tenant (organization) created
3. Default roles created (Admin, User, Viewer)
4. User assigned Admin role automatically
5. JWT access token and refresh token returned
6. Audit event logged

**Save for next steps:**

- `accessToken` → Use in Authorization header for all authenticated requests
- `refreshToken` → Use to get new access token when expired
- `tenantId` → Your organization identifier
- `userId` → Your user identifier

---

## Step 2: User Login

**Description:** If you already have an account, log in to get fresh access tokens.

### Request

**Method:** `POST`  
**Endpoint:** `/api/v1/auth/login`  
**Authentication:** None (public endpoint)

**Headers:**

```json
{
  "Content-Type": "application/json"
}
```

**Payload:**

```json
{
  "email": "admin@example.com",
  "password": "SecurePass123!"
}
```

### Response

**Status:** `200 OK`

```json
{
  "user": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "email": "admin@example.com",
    "firstName": "John",
    "lastName": "Doe",
    "tenantId": "660e8400-e29b-41d4-a716-446655440001"
  },
  "tokens": {
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```

**Error Responses:**

- `401 Unauthorized` - Invalid credentials
- `429 Too Many Requests` - Account locked due to too many failed attempts

**Save for next steps:**

- `accessToken` → Use in `Authorization: Bearer <token>` header

---

## Step 3: Upload Document Asset

**Description:** Upload a PDF document that will be used as the base template or envelope document.

### Request

**Method:** `POST`  
**Endpoint:** `/api/v1/document-assets/upload`  
**Authentication:** Required

**Headers:**

```json
{
  "Authorization": "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "Content-Type": "multipart/form-data"
}
```

**Payload:** (multipart/form-data)

```
file: <binary PDF file>
```

**cURL Example:**

```bash
curl -X POST http://localhost:3001/api/v1/document-assets/upload \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN" \
  -F "file=@/path/to/document.pdf"
```

### Response

**Status:** `201 Created`

```json
{
  "id": "880e8400-e29b-41d4-a716-446655440003",
  "fileName": "contract.pdf",
  "mimeType": "application/pdf",
  "sizeBytes": 245760,
  "storagePath": "660e8400-e29b-41d4-a716-446655440001/documents/880e8400-e29b-41d4-a716-446655440003.pdf",
  "pageCount": 5,
  "tenantId": "660e8400-e29b-41d4-a716-446655440001",
  "uploadedById": "550e8400-e29b-41d4-a716-446655440000",
  "createdAt": "2026-04-06T10:05:00.000Z"
}
```

**What Happens:**

1. PDF file validated (mime type, size)
2. File stored in local storage or S3
3. PDF analyzed for page count using pdf-lib
4. DocumentAsset record created in database
5. Audit event logged

**Save for next steps:**

- `id` (documentAssetId) → Use when creating templates

---

## Step 4: Create Template

**Description:** Create a template that defines the structure of documents you'll send for signing.

### Request

**Method:** `POST`  
**Endpoint:** `/api/v1/templates`  
**Authentication:** Required

**Headers:**

```json
{
  "Authorization": "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "Content-Type": "application/json"
}
```

**Payload:**

```json
{
  "name": "Employment Contract Template",
  "description": "Standard employment contract for new hires",
  "documentAssetId": "880e8400-e29b-41d4-a716-446655440003",
  "tags": ["employment", "hr", "contracts"]
}
```

**Field Descriptions:**

- `name` (string, required): Template name (max 255 chars)
- `description` (string, optional): Template description
- `documentAssetId` (string, optional): ID of uploaded PDF to use as base
- `tags` (array, optional): Tags for categorization and search

### Response

**Status:** `201 Created`

```json
{
  "id": "990e8400-e29b-41d4-a716-446655440004",
  "name": "Employment Contract Template",
  "description": "Standard employment contract for new hires",
  "status": "DRAFT",
  "documentAssetId": "880e8400-e29b-41d4-a716-446655440003",
  "tags": ["employment", "hr", "contracts"],
  "currentVersionId": null,
  "tenantId": "660e8400-e29b-41d4-a716-446655440001",
  "createdById": "550e8400-e29b-41d4-a716-446655440000",
  "createdAt": "2026-04-06T10:10:00.000Z",
  "updatedAt": "2026-04-06T10:10:00.000Z"
}
```

**What Happens:**

1. Template record created with status `DRAFT`
2. Template linked to document asset (if provided)
3. Audit event logged
4. Template not yet available for sending (must publish first)

**Save for next steps:**

- `id` (templateId) → Use when adding fields and publishing

---

## Step 5: Add Fields to Template

**Description:** Define fillable and signable fields on your template. Fields can be signatures, text inputs, dates, checkboxes, etc.

### Request

**Method:** `POST`  
**Endpoint:** `/api/v1/templates/:templateId/fields`  
**Authentication:** Required

**Headers:**

```json
{
  "Authorization": "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "Content-Type": "application/json"
}
```

**Payload:** (Add signature field)

```json
{
  "type": "SIGNATURE",
  "label": "Employee Signature",
  "recipientLabel": "Employee",
  "page": 5,
  "x": 10,
  "y": 70,
  "width": 30,
  "height": 8,
  "required": true,
  "placeholder": "Sign here"
}
```

**Field Descriptions:**

- `type` (enum, required): Field type
  - `SIGNATURE` - Signature pad
  - `TEXT` - Text input
  - `DATE_SIGNED` - Auto-filled signing date
  - `CHECKBOX` - Checkbox
  - `INITIAL` - Initial field
  - `FULL_NAME` - Text input for full name
  - `EMAIL` - Email input
  - `COMPANY` - Company name
  - `TITLE` - Job title
  - `VARIABLE` - API-prefilled variable field (read-only for signers, value set via envelope `variables`)
- `label` (string, required): Field label shown to signer
- `recipientLabel` (string, required): Which recipient should fill this (e.g., "Employee", "Manager", "HR")
- `page` (number, required): Page number (1-indexed)
- `x` (number, required): Horizontal position as % of page width (0-100)
- `y` (number, required): Vertical position as % of page height (0-100)
- `width` (number, required): Width as % of page width (0-100)
- `height` (number, required): Height as % of page height (0-100)
- `required` (boolean, required): Whether field must be filled
- `placeholder` (string, optional): Placeholder text
- `defaultValue` (string, optional): Pre-filled value
- `variableKey` (string, optional): Required for VARIABLE fields. Snake_case key (e.g., `employee_name`) used to match prefill data at envelope creation. Max 50 chars, must be unique per template. Max 10 variable fields per template.

### Response

**Status:** `201 Created`

```json
{
  "id": "aa0e8400-e29b-41d4-a716-446655440005",
  "templateId": "990e8400-e29b-41d4-a716-446655440004",
  "type": "SIGNATURE",
  "label": "Employee Signature",
  "recipientLabel": "Employee",
  "page": 5,
  "x": 10,
  "y": 70,
  "width": 30,
  "height": 8,
  "required": true,
  "placeholder": "Sign here",
  "order": 1,
  "createdAt": "2026-04-06T10:15:00.000Z"
}
```

**Add more fields:** Repeat this step to add additional fields (text fields, checkboxes, date fields, etc.)

**Example: Add text field**

```json
{
  "type": "TEXT",
  "label": "Employee Name",
  "recipientLabel": "Employee",
  "page": 1,
  "x": 20,
  "y": 15,
  "width": 40,
  "height": 5,
  "required": true,
  "placeholder": "Enter full name"
}
```

**Example: Add date field**

```json
{
  "type": "DATE_SIGNED",
  "label": "Date Signed",
  "recipientLabel": "Employee",
  "page": 5,
  "x": 50,
  "y": 70,
  "width": 20,
  "height": 5,
  "required": true
}
```

**Example: Add variable field (API-prefilled, read-only for signer)**

```json
{
  "type": "VARIABLE",
  "label": "Employee Name",
  "recipientLabel": "Employee",
  "variableKey": "employee_name",
  "page": 1,
  "x": 20,
  "y": 10,
  "width": 40,
  "height": 5,
  "required": false,
  "placeholder": "Employee name will be pre-filled"
}
```

> **Note:** Variable fields are pre-filled by the envelope sender via the `variables` parameter when creating an envelope (see Step 7). Signers see the value as read-only. Max 10 variable fields per template. The `variableKey` must be unique within the template and use snake_case format.

---

## Step 6: Publish Template

**Description:** Publish the template to make it available for creating envelopes. This creates a version snapshot.

### Request

**Method:** `POST`  
**Endpoint:** `/api/v1/templates/:templateId/publish`  
**Authentication:** Required

**Headers:**

```json
{
  "Authorization": "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "Content-Type": "application/json"
}
```

**Payload:**

```json
{
  "versionNotes": "Initial version with employee signature and basic info fields"
}
```

### Response

**Status:** `200 OK`

```json
{
  "id": "990e8400-e29b-41d4-a716-446655440004",
  "name": "Employment Contract Template",
  "status": "PUBLISHED",
  "currentVersionId": "bb0e8400-e29b-41d4-a716-446655440006",
  "version": {
    "id": "bb0e8400-e29b-41d4-a716-446655440006",
    "templateId": "990e8400-e29b-41d4-a716-446655440004",
    "versionNumber": 1,
    "versionNotes": "Initial version with employee signature and basic info fields",
    "publishedAt": "2026-04-06T10:20:00.000Z",
    "publishedById": "550e8400-e29b-41d4-a716-446655440000"
  }
}
```

**What Happens:**

1. Template status changes from `DRAFT` to `PUBLISHED`
2. New TemplateVersion record created
3. All current fields snapshotted in version
4. Template now available for envelope creation
5. Audit event logged

---

## Step 7: Create Envelope

**Description:** Create an envelope from a published template. An envelope represents a specific document sending instance.

### Request

**Method:** `POST`  
**Endpoint:** `/api/v1/envelopes`  
**Authentication:** Required

**Headers:**

```json
{
  "Authorization": "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "Content-Type": "application/json"
}
```

**Payload:**

```json
{
  "templateId": "990e8400-e29b-41d4-a716-446655440004",
  "subject": "Employment Contract - John Smith",
  "message": "Please review and sign the attached employment contract.",
  "expiresAt": "2026-05-06T23:59:59.000Z",
  "variables": {
    "employee_name": "John Smith",
    "employee_id": "EMP-2026-0042",
    "start_date": "2026-05-15"
  }
}
```

**Field Descriptions:**

- `templateId` (string, required): ID of published template to use
- `subject` (string, required): Email subject line for recipients
- `message` (string, optional): Custom message to recipients
- `expiresAt` (string, optional): ISO date when envelope expires (auto-void)
- `variables` (object, optional): Key-value pairs to prefill VARIABLE fields. Keys must match `variableKey` values defined on template fields. Values are strings. When the envelope is sent, variable fields are resolved and pre-filled as read-only for signers.

**Alternative: Create without template**

```json
{
  "subject": "Please sign this document",
  "message": "Review attached PDF and provide your signature.",
  "documentAssetIds": ["880e8400-e29b-41d4-a716-446655440003"]
}
```

### Response

**Status:** `201 Created`

```json
{
  "id": "cc0e8400-e29b-41d4-a716-446655440007",
  "subject": "Employment Contract - John Smith",
  "message": "Please review and sign the attached employment contract.",
  "status": "DRAFT",
  "templateId": "990e8400-e29b-41d4-a716-446655440004",
  "templateVersionId": "bb0e8400-e29b-41d4-a716-446655440006",
  "expiresAt": "2026-05-06T23:59:59.000Z",
  "tenantId": "660e8400-e29b-41d4-a716-446655440001",
  "createdById": "550e8400-e29b-41d4-a716-446655440000",
  "createdAt": "2026-04-06T10:25:00.000Z"
}
```

**What Happens:**

1. Envelope created with status `DRAFT`
2. Template version snapshotted (fields copied)
3. If template has document, it's linked to envelope
4. Envelope ready for recipient assignment

**Save for next steps:**

- `id` (envelopeId) → Use when adding recipients and sending

---

## Step 8: Add Recipients

**Description:** Add recipients who will receive, review, and sign the envelope.

### Request

**Method:** `POST`  
**Endpoint:** `/api/v1/recipients/envelope/:envelopeId`  
**Authentication:** Required

**Headers:**

```json
{
  "Authorization": "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "Content-Type": "application/json"
}
```

**Payload:** (Add signer)

```json
{
  "name": "Jane Employee",
  "email": "jane.employee@example.com",
  "role": "SIGNER",
  "recipientLabel": "Employee",
  "routingOrder": 1
}
```

**Field Descriptions:**

- `name` (string, required): Recipient's full name
- `email` (string, required): Valid email address
- `role` (enum, required): Recipient role
  - `SIGNER` - Must sign/fill fields
  - `APPROVER` - Must approve before others can sign
  - `CC` - Receives copy only (no action required)
  - `VIEWER` - Can view but not sign
- `recipientLabel` (string, required for SIGNER/APPROVER): Must match template field labels (e.g., "Employee", "Manager")
- `routingOrder` (number, required): Signing sequence (1 = first, 2 = second, etc.)
  - Recipients with same order sign in parallel
  - Higher order recipients wait for lower order completion

### Response

**Status:** `201 Created`

```json
{
  "id": "dd0e8400-e29b-41d4-a716-446655440008",
  "envelopeId": "cc0e8400-e29b-41d4-a716-446655440007",
  "name": "Jane Employee",
  "email": "jane.employee@example.com",
  "role": "SIGNER",
  "recipientLabel": "Employee",
  "routingOrder": 1,
  "status": "PENDING",
  "createdAt": "2026-04-06T10:30:00.000Z"
}
```

**Add more recipients:** Repeat for additional signers/approvers

**Example: Add approver**

```json
{
  "name": "Bob Manager",
  "email": "bob.manager@example.com",
  "role": "APPROVER",
  "recipientLabel": "Manager",
  "routingOrder": 2
}
```

**Example: Add CC recipient**

```json
{
  "name": "HR Department",
  "email": "hr@example.com",
  "role": "CC",
  "routingOrder": 3
}
```

**Save for next steps:**

- `id` (recipientId) → Recipient identifier

---

## Step 9: Send Envelope

**Description:** Send the envelope to recipients. This triggers email notifications and starts the signing workflow.

### Request

**Method:** `POST`  
**Endpoint:** `/api/v1/envelopes/:envelopeId/send`  
**Authentication:** Required

**Headers:**

```json
{
  "Authorization": "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "Content-Type": "application/json"
}
```

**Payload:**

```json
{
  "sendNow": true
}
```

### Response

**Status:** `200 OK`

```json
{
  "id": "cc0e8400-e29b-41d4-a716-446655440007",
  "status": "SENT",
  "sentAt": "2026-04-06T10:35:00.000Z",
  "recipientCount": 2,
  "message": "Envelope sent successfully to 2 recipients"
}
```

**What Happens:**

1. **Validation:**
   - Envelope must be DRAFT
   - Must have at least one document
   - Must have at least one recipient
   - All required fields must have assigned recipients

2. **Status Updates:**
   - Envelope status: `DRAFT` → `SENT`
   - Recipients with routingOrder=1: `PENDING` → `SENT`

3. **Token Generation:**
   - Unique signing token created for each SIGNER/APPROVER
   - Token valid for 72 hours (configurable)
   - Token stored in database

4. **Email Notifications:**
   - Email sent to all routingOrder=1 recipients
   - Email contains signing link: `{webUrl}/sign/{signingToken}`
   - NotificationLog records created

5. **Audit & Webhooks:**
   - ENVELOPE_SENT audit event logged
   - `envelope.sent` webhook fired

**Error Responses:**

- `400 Bad Request` - Missing documents or recipients
- `403 Forbidden` - Not authorized to send
- `409 Conflict` - Envelope not in DRAFT status

---

## Step 10: Access Signing Session

**Description:** Recipient accesses the signing session using the unique token from their email.

### Request

**Method:** `GET`  
**Endpoint:** `/api/v1/signing/session/:token`  
**Authentication:** None (token-based, public endpoint)

**URL Parameters:**

- `token` - Signing token from email (JWT)

**Example URL:**

```
http://localhost:3001/api/v1/signing/session/eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

### Response

**Status:** `200 OK`

```json
{
  "session": {
    "envelopeId": "cc0e8400-e29b-41d4-a716-446655440007",
    "recipientId": "dd0e8400-e29b-41d4-a716-446655440008",
    "recipientName": "Jane Employee",
    "recipientEmail": "jane.employee@example.com",
    "recipientRole": "SIGNER",
    "tokenExpiresAt": "2026-04-09T10:35:00.000Z"
  },
  "envelope": {
    "id": "cc0e8400-e29b-41d4-a716-446655440007",
    "subject": "Employment Contract - John Smith",
    "message": "Please review and sign the attached employment contract.",
    "status": "SENT"
  },
  "documents": [
    {
      "id": "880e8400-e29b-41d4-a716-446655440003",
      "fileName": "contract.pdf",
      "pageCount": 5,
      "downloadUrl": "/api/v1/signing/session/{token}/document/880e8400-e29b-41d4-a716-446655440003"
    }
  ],
  "fields": [
    {
      "id": "aa0e8400-e29b-41d4-a716-446655440005",
      "type": "SIGNATURE",
      "label": "Employee Signature",
      "page": 5,
      "x": 10,
      "y": 70,
      "width": 30,
      "height": 8,
      "required": true,
      "value": null
    },
    {
      "id": "ee0e8400-e29b-41d4-a716-446655440009",
      "type": "TEXT",
      "label": "Employee Name",
      "page": 1,
      "x": 20,
      "y": 15,
      "width": 40,
      "height": 5,
      "required": true,
      "value": null
    }
  ]
}
```

**What Happens:**

1. Token validated (signature, expiration)
2. Recipient and envelope loaded
3. Documents and fields for this recipient returned
4. Only fields assigned to this recipient's label returned

---

## Step 11: Complete Signing

**Description:** Submit field values (signatures, text inputs, etc.) to complete the signing process.

### Request

**Method:** `POST`  
**Endpoint:** `/api/v1/signing/session/:token/complete`  
**Authentication:** None (token-based)

**Headers:**

```json
{
  "Content-Type": "application/json"
}
```

**Payload:**

```json
{
  "fields": [
    {
      "id": "aa0e8400-e29b-41d4-a716-446655440005",
      "value": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAA..."
    },
    {
      "id": "ee0e8400-e29b-41d4-a716-446655440009",
      "value": "Jane Employee"
    }
  ]
}
```

**Field Descriptions:**

- `fields` (array, required): Array of field values
  - `id` (string): Field ID
  - `value` (string): Field value
    - For SIGNATURE/INITIAL: base64-encoded PNG image (`data:image/png;base64,...`)
    - For TEXT/EMAIL/etc: Plain text value
    - For CHECKBOX: `"true"` or `"false"`
    - For DATE_SIGNED: Auto-filled by system

### Response

**Status:** `200 OK`

```json
{
  "success": true,
  "recipient": {
    "id": "dd0e8400-e29b-41d4-a716-446655440008",
    "status": "COMPLETED",
    "completedAt": "2026-04-06T10:45:00.000Z"
  },
  "envelope": {
    "id": "cc0e8400-e29b-41d4-a716-446655440007",
    "status": "IN_PROGRESS"
  },
  "message": "Document signed successfully"
}
```

**What Happens:**

1. **Field Validation:**
   - All required fields must have values
   - Signature fields validated (valid base64 PNG)
   - Field types validated

2. **Field Values Saved:**
   - FieldValue records created/updated
   - Signature images stored

3. **Recipient Status Update:**
   - Recipient status: `SENT` → `COMPLETED`
   - `completedAt` timestamp set
   - Signing token invalidated

4. **Next Recipients Notified:**
   - If all routingOrder=1 recipients done, routingOrder=2 recipients notified
   - Their status: `PENDING` → `SENT`
   - Signing tokens generated and emails sent

5. **Envelope Completion Check:**
   - If all required recipients completed: Envelope status → `COMPLETED`
   - Completion email sent to sender
   - `envelope.completed` webhook fired

6. **Audit Events:**
   - ENVELOPE_RECIPIENT_COMPLETED
   - ENVELOPE_COMPLETED (if all done)

---

## Step 12: Download Signed Document

**Description:** Download the completed envelope with all signatures embedded.

### Request (Owner Download)

**Method:** `GET`  
**Endpoint:** `/api/v1/envelopes/:envelopeId/download`  
**Authentication:** Required

**Headers:**

```json
{
  "Authorization": "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

### Response

**Status:** `200 OK`  
**Content-Type:** `application/pdf`

Binary PDF file with:

- All signed field values embedded
- Signature images placed at field positions
- Certificate of completion (optional)
- Audit trail (optional)

---

## Additional Common Operations

### Refresh Access Token

When your access token expires (typical lifetime: 15-60 minutes):

**Method:** `POST`  
**Endpoint:** `/api/v1/auth/refresh`

**Payload:**

```json
{
  "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

**Response:**

```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

---

### Void an Envelope

Cancel an envelope that was sent but not yet completed:

**Method:** `POST`  
**Endpoint:** `/api/v1/envelopes/:envelopeId/void`

**Payload:**

```json
{
  "reason": "Contract terms changed, new version will be sent"
}
```

**Response:**

```json
{
  "id": "cc0e8400-e29b-41d4-a716-446655440007",
  "status": "VOIDED",
  "voidedAt": "2026-04-06T11:00:00.000Z",
  "voidReason": "Contract terms changed, new version will be sent"
}
```

---

### Send Reminder

Send reminder email to recipients who haven't signed yet:

**Method:** `POST`  
**Endpoint:** `/api/v1/envelopes/:envelopeId/remind`

**Payload:**

```json
{
  "message": "Gentle reminder to review and sign the employment contract."
}
```

---

### List Templates

Get all available templates:

**Method:** `GET`  
**Endpoint:** `/api/v1/templates?status=PUBLISHED&page=1&limit=20`

**Response:**

```json
{
  "data": [
    {
      "id": "990e8400-e29b-41d4-a716-446655440004",
      "name": "Employment Contract Template",
      "status": "PUBLISHED",
      "createdAt": "2026-04-06T10:10:00.000Z"
    }
  ],
  "meta": {
    "total": 1,
    "page": 1,
    "limit": 20,
    "totalPages": 1
  }
}
```

---

### List Envelopes

Get all your envelopes:

**Method:** `GET`  
**Endpoint:** `/api/v1/envelopes?status=SENT&page=1&limit=20&sortBy=createdAt&sortOrder=desc`

**Query Parameters:**

- `status` - Filter by status (DRAFT, SENT, IN_PROGRESS, COMPLETED, VOIDED)
- `page` - Page number (default: 1)
- `limit` - Items per page (default: 20)
- `sortBy` - Sort field (createdAt, updatedAt, sentAt)
- `sortOrder` - asc or desc

---

### Get Envelope Timeline

View complete activity history for an envelope:

**Method:** `GET`  
**Endpoint:** `/api/v1/envelopes/:envelopeId/timeline`

**Response:**

```json
{
  "events": [
    {
      "type": "ENVELOPE_CREATED",
      "timestamp": "2026-04-06T10:25:00.000Z",
      "actor": "John Doe",
      "details": "Envelope created from template"
    },
    {
      "type": "ENVELOPE_SENT",
      "timestamp": "2026-04-06T10:35:00.000Z",
      "actor": "John Doe",
      "details": "Sent to 2 recipients"
    },
    {
      "type": "RECIPIENT_VIEWED",
      "timestamp": "2026-04-06T10:40:00.000Z",
      "actor": "Jane Employee",
      "details": "Opened signing session"
    },
    {
      "type": "RECIPIENT_COMPLETED",
      "timestamp": "2026-04-06T10:45:00.000Z",
      "actor": "Jane Employee",
      "details": "Completed signing"
    }
  ]
}
```

---

## Error Handling

All errors follow this format:

```json
{
  "statusCode": 400,
  "message": "Validation failed",
  "error": "Bad Request",
  "correlationId": "abc-123-def",
  "details": [
    {
      "field": "email",
      "message": "email must be a valid email address"
    }
  ]
}
```

**Common HTTP Status Codes:**

- `200 OK` - Success
- `201 Created` - Resource created successfully
- `400 Bad Request` - Validation error
- `401 Unauthorized` - Authentication required or invalid
- `403 Forbidden` - Insufficient permissions
- `404 Not Found` - Resource not found
- `409 Conflict` - Resource conflict (e.g., email already exists)
- `422 Unprocessable Entity` - Business logic validation failed
- `429 Too Many Requests` - Rate limit exceeded
- `500 Internal Server Error` - Server error

---

## Testing Tools

### Postman Collection

Import the provided Postman collection for easy testing:

**File:** `docs/postman/authentisign-e2e.postman_collection.json`

**Environment:** `docs/postman/authentisign-local.postman_environment.json`

The collection includes:

- All API endpoints with example payloads
- Test scripts that auto-save tokens and IDs
- Sequential workflow from registration to signing

### Swagger UI

Open `http://localhost:3001/docs` in your browser for interactive API documentation:

- Try out endpoints directly
- See all request/response schemas
- Copy cURL commands
- Test with Bearer token authentication

---

## Best Practices

1. **Token Management:**
   - Store access token securely (httpOnly cookies or secure storage)
   - Refresh token before expiry
   - Never expose tokens in URLs or logs

2. **Field Positioning:**
   - Use percentage-based coordinates (not pixels)
   - Test field positions on different screen sizes
   - Leave adequate spacing for signature/text input

3. **Recipient Management:**
   - Use meaningful recipientLabels that match template fields
   - Set appropriate routing orders for sequential signing
   - Validate email addresses before sending

4. **Error Handling:**
   - Always check `statusCode` in responses
   - Display user-friendly error messages
   - Log `correlationId` for debugging

5. **Envelope Workflow:**
   - Don't send envelopes with missing recipients or documents
   - Preview envelope before sending in production
   - Set reasonable expiration dates

6. **Security:**
   - Use HTTPS in production
   - Validate file types and sizes on upload
   - Sanitize all user inputs
   - Implement rate limiting on client side

---

## Quick Reference

### Authentication Flow

```
1. POST /auth/register or /auth/login
2. Save accessToken + refreshToken
3. Use: Authorization: Bearer {accessToken}
4. When expired: POST /auth/refresh
```

### Document Signing Flow

```
1. POST /document-assets/upload → documentAssetId
2. POST /templates → templateId
3. POST /templates/:id/fields (repeat for each field)
4. POST /templates/:id/publish
5. POST /envelopes → envelopeId
6. POST /recipients/envelope/:id (repeat for each recipient)
7. POST /envelopes/:id/send
8. [Recipient receives email with signing link]
9. GET /signing/session/:token (recipient views)
10. POST /signing/session/:token/complete (recipient signs)
11. GET /envelopes/:id/download (owner downloads)
```

### Field Types Reference

| Type        | Purpose              | Value Format                                                    |
| ----------- | -------------------- | --------------------------------------------------------------- |
| SIGNATURE   | Electronic signature | Base64 PNG image                                                |
| INITIAL     | Initials             | Base64 PNG image                                                |
| TEXT        | General text input   | Plain text string                                               |
| FULL_NAME   | Full name            | Plain text string                                               |
| EMAIL       | Email address        | Valid email string                                              |
| DATE_SIGNED | Auto-filled date     | ISO date (auto)                                                 |
| CHECKBOX    | Boolean selection    | "true" or "false"                                               |
| TITLE       | Job title            | Plain text string                                               |
| COMPANY     | Company name         | Plain text string                                               |
| VARIABLE    | API-prefilled field  | Plain text (read-only for signer, set via envelope `variables`) |

---

## Support

**Documentation:**

- Technical Docs: `docs/technical-documentation.md`
- API Docs: `docs/API_DOCUMENTATION.md`
- Deployment: `docs/DEPLOYMENT_GUIDE.md`

**Live Documentation:**

- Swagger UI: `http://localhost:3001/docs`

**Common Issues:**

- Check `docs/TROUBLESHOOTING.md`
- Review backend logs
- Verify environment variables

---

**Last Updated:** April 6, 2026  
**API Version:** v1  
**Compatible with:** AuthentiSign Platform v1.0+
