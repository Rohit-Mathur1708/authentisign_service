# Database Documentation — AuthentiSign

This document describes every table in the database, their columns, relationships, and the enums used across the schema.

The database is PostgreSQL 16, managed via Prisma ORM. The schema source of truth is `apps/backend/prisma/schema.prisma`.

---

## Entity-Relationship Overview

```
Tenant
  ├── TenantBranding (1:1)
  ├── TenantSecurityPolicy (1:1)
  ├── User (1:N via UserTenantMembership)
  ├── Role (1:N)
  ├── Template (1:N)
  ├── DocumentAsset (1:N)
  ├── Envelope (1:N)
  ├── AuditEvent (1:N)
  ├── WebhookSubscription (1:N)
  ├── ApiKey (1:N)
  └── EmailTemplate (1:N)

User
  ├── UserTenantMembership (N:M with Tenant via Role)
  ├── MfaEnrollment (1:1)
  └── LoginAttempt (1:N)

Template
  ├── TemplateVersion (1:N)
  ├── TemplateField (1:N, per version)
  └── TemplateComponent (1:N)

Envelope
  ├── EnvelopeDocument (1:N)
  ├── EnvelopeRecipient (1:N)
  │   └── SigningSession (1:1)
  │       └── SignatureArtifact (1:N)
  ├── FieldValue (1:N)
  └── AuditEvent (1:N)
```

---

## Enums

### `TenantStatus`

| Value       | Meaning                         |
| ----------- | ------------------------------- |
| `ACTIVE`    | Normal operating state          |
| `SUSPENDED` | Tenant suspended by super-admin |
| `PENDING`   | Awaiting setup completion       |

### `UserStatus`

| Value      | Meaning                                      |
| ---------- | -------------------------------------------- |
| `ACTIVE`   | User can log in                              |
| `INACTIVE` | Disabled by admin                            |
| `INVITED`  | Invitation sent, not accepted                |
| `LOCKED`   | Locked due to too many failed login attempts |

### `TemplateStatus`

| Value       | Meaning                                   |
| ----------- | ----------------------------------------- |
| `DRAFT`     | In development, not available for sending |
| `PUBLISHED` | Available for creating envelopes          |
| `ARCHIVED`  | No longer in active use                   |

### `EnvelopeStatus`

| Value         | Meaning                                        |
| ------------- | ---------------------------------------------- |
| `DRAFT`       | Being configured, recipients not notified      |
| `SENT`        | Notification emails sent to signers            |
| `IN_PROGRESS` | At least one recipient has started signing     |
| `COMPLETED`   | All required recipients have signed            |
| `VOIDED`      | Cancelled by the sender                        |
| `DECLINED`    | A recipient declined to sign                   |
| `EXPIRED`     | Past `expiresAt` date (not auto-processed yet) |
| `ERROR`       | An unexpected system error occurred            |

### `RecipientStatus`

| Value       | Meaning                        |
| ----------- | ------------------------------ |
| `PENDING`   | Awaiting action                |
| `SENT`      | Invitation email sent          |
| `VIEWED`    | Signer opened the signing link |
| `COMPLETED` | Signed all fields              |
| `DECLINED`  | Refused to sign                |
| `BOUNCED`   | Email delivery failed          |

### `SigningSessionStatus`

| Value       | Meaning                                     |
| ----------- | ------------------------------------------- |
| `ACTIVE`    | Session is open and can accept field values |
| `COMPLETED` | All required fields submitted               |
| `EXPIRED`   | Token TTL elapsed                           |
| `VOIDED`    | Envelope was voided mid-signing             |

### `ArtifactType`

| Value       | Meaning                        |
| ----------- | ------------------------------ |
| `SIGNATURE` | Drawn or typed signature image |
| `INITIALS`  | Initials capture               |
| `STAMP`     | Company stamp image            |

### `FieldType`

| Value         | Meaning                         |
| ------------- | ------------------------------- |
| `SIGNATURE`   | Signature capture field         |
| `INITIALS`    | Initials field                  |
| `DATE_SIGNED` | Auto-filled with signing date   |
| `TEXT`        | Free-form text input            |
| `EMAIL`       | Email address field             |
| `CHECKBOX`    | Boolean checkbox                |
| `DROPDOWN`    | Select from options             |
| `RADIO`       | Radio button group              |
| `ATTACHMENT`  | File attachment                 |
| `PAYMENT`     | Payment capture (future)        |
| `NAME`        | Auto-filled with signer name    |
| `TITLE`       | Auto-filled with signer title   |
| `COMPANY`     | Auto-filled with signer company |
| `STAMP`       | Stamp image field               |

### `SignatureType`

| Value      | Meaning                      |
| ---------- | ---------------------------- |
| `DRAWN`    | Canvas-drawn signature       |
| `TYPED`    | Typed text rendered as image |
| `UPLOADED` | PNG/JPG uploaded by signer   |

### `StorageDriver`

| Value   | Meaning                              |
| ------- | ------------------------------------ |
| `local` | Files saved to local filesystem      |
| `s3`    | Files saved to S3-compatible storage |

### `RecipientRole`

| Value      | Meaning                              |
| ---------- | ------------------------------------ |
| `SIGNER`   | Must sign fields assigned to them    |
| `APPROVER` | Reviews and approves without signing |
| `CC`       | Receives a copy only                 |
| `VIEWER`   | Read-only access                     |

### `WebhookEvent`

| Value                | Description                   |
| -------------------- | ----------------------------- |
| `envelope.created`   | New envelope was created      |
| `envelope.sent`      | Envelope sent to recipients   |
| `envelope.completed` | All signers have signed       |
| `envelope.voided`    | Envelope was cancelled        |
| `recipient.signed`   | A recipient completed signing |
| `recipient.declined` | A recipient declined          |

---

## Tables

### `Tenant`

Represents an organization (a customer account). All other data is scoped to a tenant.

| Column         | Type            | Notes                                  |
| -------------- | --------------- | -------------------------------------- |
| `id`           | UUID PK         | Auto-generated                         |
| `name`         | String          | Organization display name              |
| `slug`         | String (unique) | URL-safe identifier                    |
| `status`       | `TenantStatus`  | Default: `ACTIVE`                      |
| `planType`     | String?         | Subscription plan                      |
| `maxUsers`     | Int             | Max allowed users (default: 10)        |
| `maxEnvelopes` | Int             | Max envelopes per month (default: 100) |
| `customDomain` | String?         | Tenant's custom domain                 |
| `isActive`     | Boolean         | Soft-active flag (default: true)       |
| `createdAt`    | DateTime        | Auto-set                               |
| `updatedAt`    | DateTime        | Auto-set                               |

**Relations:** Has one `TenantBranding`, one `TenantSecurityPolicy`, many `User`, `Role`, `Template`, `DocumentAsset`, `Envelope`, `AuditEvent`, `WebhookSubscription`, `ApiKey`, `EmailTemplate`, `NotificationLog`.

---

### `TenantBranding`

Customization settings for white-labeling the signing experience.

| Column           | Type     | Notes                             |
| ---------------- | -------- | --------------------------------- |
| `id`             | UUID PK  |                                   |
| `tenantId`       | UUID FK  | One-to-one with `Tenant`          |
| `logoUrl`        | String?  | URL of company logo               |
| `primaryColor`   | String?  | Hex color (e.g. `#1A56DB`)        |
| `secondaryColor` | String?  | Hex color                         |
| `companyName`    | String?  | Company name for email headers    |
| `emailFooter`    | String?  | Custom footer text in emails      |
| `faviconUrl`     | String?  | Favicon URL                       |
| `customCss`      | String?  | Raw CSS injected into signer page |
| `updatedAt`      | DateTime | Auto-set                          |

---

### `TenantSecurityPolicy`

Per-tenant password and session security rules.

| Column                   | Type     | Notes                                    |
| ------------------------ | -------- | ---------------------------------------- |
| `id`                     | UUID PK  |                                          |
| `tenantId`               | UUID FK  | One-to-one with `Tenant`                 |
| `minPasswordLength`      | Int      | Default: 8                               |
| `requireUppercase`       | Boolean  | Default: false                           |
| `requireNumbers`         | Boolean  | Default: false                           |
| `requireSpecialChars`    | Boolean  | Default: false                           |
| `maxLoginAttempts`       | Int      | Before lockout (default: 5)              |
| `lockoutDurationMinutes` | Int      | Default: 30                              |
| `sessionTimeoutMinutes`  | Int      | Default: 1440 (24h)                      |
| `mfaRequired`            | Boolean  | Force MFA for all users (default: false) |
| `allowedIpRanges`        | String[] | CIDR blocks (empty = all)                |
| `updatedAt`              | DateTime | Auto-set                                 |

---

### `User`

A person who can log in to the platform.

| Column         | Type            | Notes                             |
| -------------- | --------------- | --------------------------------- |
| `id`           | UUID PK         |                                   |
| `email`        | String (unique) | Login identifier                  |
| `passwordHash` | String?         | bcrypt hash                       |
| `firstName`    | String?         |                                   |
| `lastName`     | String?         |                                   |
| `phone`        | String?         |                                   |
| `title`        | String?         | Job title                         |
| `company`      | String?         | Company name                      |
| `status`       | `UserStatus`    | Default: `ACTIVE`                 |
| `avatarUrl`    | String?         |                                   |
| `lastLoginAt`  | DateTime?       | Updated on every successful login |
| `createdAt`    | DateTime        | Auto-set                          |
| `updatedAt`    | DateTime        | Auto-set                          |

**Relations:** Many `UserTenantMembership`, optional `MfaEnrollment`, many `LoginAttempt`, many `PasswordResetToken`, many `Envelope` (as creator), many `AuditEvent` (as actor).

---

### `UserTenantMembership`

Join table connecting a User to a Tenant with a specific Role.

| Column      | Type      | Notes                              |
| ----------- | --------- | ---------------------------------- |
| `id`        | UUID PK   |                                    |
| `userId`    | UUID FK   | → `User`                           |
| `tenantId`  | UUID FK   | → `Tenant`                         |
| `roleId`    | UUID FK   | → `Role`                           |
| `invitedAt` | DateTime? | When invitation was sent           |
| `joinedAt`  | DateTime? | When user accepted the invite      |
| `isOwner`   | Boolean   | Tenant owner flag (default: false) |
| `createdAt` | DateTime  | Auto-set                           |

**Index:** Unique on `(userId, tenantId)` — one membership per tenant per user.

---

### `MfaEnrollment`

Stores a user's registered MFA methods.

| Column        | Type     | Notes                           |
| ------------- | -------- | ------------------------------- |
| `id`          | UUID PK  |                                 |
| `userId`      | UUID FK  | One per user                    |
| `method`      | String   | `totp`, `sms`, or `email`       |
| `secret`      | String?  | TOTP secret (encrypted at rest) |
| `phoneNumber` | String?  | For SMS                         |
| `isVerified`  | Boolean  | Default: false                  |
| `createdAt`   | DateTime | Auto-set                        |
| `updatedAt`   | DateTime | Auto-set                        |

---

### `PasswordResetToken`

Short-lived tokens for password reset emails.

| Column      | Type            | Notes                      |
| ----------- | --------------- | -------------------------- |
| `id`        | UUID PK         |                            |
| `userId`    | UUID FK         | → `User`                   |
| `token`     | String (unique) | Random token sent by email |
| `expiresAt` | DateTime        | TTL enforced in service    |
| `usedAt`    | DateTime?       | Stamped when consumed      |
| `createdAt` | DateTime        |                            |

---

### `LoginAttempt`

Tracks login failures per user for lockout enforcement.

| Column      | Type     | Notes                   |
| ----------- | -------- | ----------------------- |
| `id`        | UUID PK  |                         |
| `userId`    | UUID FK  | → `User`                |
| `tenantId`  | UUID FK  | → `Tenant`              |
| `ipAddress` | String?  | Client IP               |
| `success`   | Boolean  | true = successful login |
| `createdAt` | DateTime | Attempt timestamp       |

---

### `Role`

Named set of permissions within a tenant.

| Column        | Type     | Notes                          |
| ------------- | -------- | ------------------------------ |
| `id`          | UUID PK  |                                |
| `tenantId`    | UUID FK  | → `Tenant`                     |
| `name`        | String   | e.g. "Admin", "Reviewer"       |
| `description` | String?  |                                |
| `isSystem`    | Boolean  | System roles cannot be deleted |
| `createdAt`   | DateTime |                                |
| `updatedAt`   | DateTime |                                |

**Relations:** Many `Permission` via `RolePermission`, many `UserTenantMembership`.

---

### `Permission`

A single permission code that can be granted to roles.

| Column        | Type     | Notes                   |
| ------------- | -------- | ----------------------- |
| `id`          | UUID PK  |                         |
| `tenantId`    | UUID FK  | → `Tenant`              |
| `code`        | String   | e.g. `envelopes.create` |
| `description` | String?  | Human-readable          |
| `createdAt`   | DateTime |                         |

---

### `RolePermission`

Join table: which permissions belong to which roles.

| Column         | Type     | Notes          |
| -------------- | -------- | -------------- |
| `id`           | UUID PK  |                |
| `roleId`       | UUID FK  | → `Role`       |
| `permissionId` | UUID FK  | → `Permission` |
| `createdAt`    | DateTime |                |

**Index:** Unique on `(roleId, permissionId)`.

---

### `ApiKey`

Service-to-service authentication tokens.

| Column       | Type            | Notes                                  |
| ------------ | --------------- | -------------------------------------- |
| `id`         | UUID PK         |                                        |
| `tenantId`   | UUID FK         | → `Tenant`                             |
| `name`       | String          | Human label for the key                |
| `keyHash`    | String (unique) | bcrypt hash of the raw key             |
| `keyPrefix`  | String          | First 8 chars of raw key (for display) |
| `scopes`     | String[]        | Array of permission codes              |
| `expiresAt`  | DateTime?       | Optional expiration                    |
| `lastUsedAt` | DateTime?       | Updated on use                         |
| `revokedAt`  | DateTime?       | Null = active                          |
| `createdAt`  | DateTime        |                                        |

---

### `DocumentAsset`

An uploaded PDF file that can be attached to envelopes or used in templates.

| Column         | Type     | Notes                                                  |
| -------------- | -------- | ------------------------------------------------------ |
| `id`           | UUID PK  |                                                        |
| `tenantId`     | UUID FK  | → `Tenant`                                             |
| `uploadedById` | UUID FK  | → `User`                                               |
| `filename`     | String   | Original file name                                     |
| `storagePath`  | String   | Internal path (e.g. `{tenantId}/documents/{uuid}.pdf`) |
| `mimeType`     | String   | Always `application/pdf`                               |
| `sizeBytes`    | Int      | File size                                              |
| `pageCount`    | Int?     | Number of pages extracted                              |
| `createdAt`    | DateTime |                                                        |

---

### `Template`

Reusable signing document layout.

| Column             | Type             | Notes                                 |
| ------------------ | ---------------- | ------------------------------------- |
| `id`               | UUID PK          |                                       |
| `tenantId`         | UUID FK          | → `Tenant`                            |
| `createdById`      | UUID FK          | → `User`                              |
| `name`             | String           |                                       |
| `description`      | String?          |                                       |
| `status`           | `TemplateStatus` | Default: `DRAFT`                      |
| `category`         | String?          |                                       |
| `tags`             | String[]         |                                       |
| `isPublic`         | Boolean          | Share across tenants (default: false) |
| `documentAssetId`  | UUID? FK         | Base PDF document                     |
| `currentVersionId` | UUID?            | FK to active `TemplateVersion`        |
| `createdAt`        | DateTime         |                                       |
| `updatedAt`        | DateTime         |                                       |

---

### `TemplateVersion`

A snapshot of a template at a point in time. Editing creates a new version.

| Column          | Type      | Notes                        |
| --------------- | --------- | ---------------------------- |
| `id`            | UUID PK   |                              |
| `templateId`    | UUID FK   | → `Template`                 |
| `versionNumber` | Int       | Incremented on each publish  |
| `publishedAt`   | DateTime? | When this version went live  |
| `publishedById` | UUID? FK  | → `User`                     |
| `changeNotes`   | String?   | What changed in this version |
| `createdAt`     | DateTime  |                              |

**Relations:** Has many `TemplateField`.

---

### `TemplateField`

A single form field placed on a template (position + type + assignment).

| Column           | Type        | Notes                                   |
| ---------------- | ----------- | --------------------------------------- |
| `id`             | UUID PK     |                                         |
| `templateId`     | UUID FK     | → `Template`                            |
| `versionId`      | UUID? FK    | → `TemplateVersion`                     |
| `recipientLabel` | String?     | Which signer role this field belongs to |
| `fieldType`      | `FieldType` | See enum above                          |
| `label`          | String?     | Display label                           |
| `placeholder`    | String?     |                                         |
| `required`       | Boolean     | Default: true                           |
| `readOnly`       | Boolean     | Default: false                          |
| `defaultValue`   | String?     |                                         |
| `options`        | String[]    | For DROPDOWN/RADIO                      |
| `pageNumber`     | Int         | PDF page (1-indexed)                    |
| `x`              | Float       | Left position in % of page width        |
| `y`              | Float       | Top position in % of page height        |
| `width`          | Float       | Width in % of page width                |
| `height`         | Float       | Height in % of page height              |
| `order`          | Int?        | Tab order                               |
| `createdAt`      | DateTime    |                                         |

---

### `TemplateComponent`

Pre-built UI blocks for the template builder (header, paragraph, table, etc.).

| Column          | Type     | Notes                                 |
| --------------- | -------- | ------------------------------------- |
| `id`            | UUID PK  |                                       |
| `templateId`    | UUID FK  | → `Template`                          |
| `componentType` | String   | e.g. `header`, `paragraph`, `divider` |
| `content`       | Json     | Component-specific data               |
| `order`         | Int      | Render order                          |
| `createdAt`     | DateTime |                                       |

---

### `TemplateMergeField`

Variables that can be auto-filled using envelope metadata.

| Column         | Type     | Notes                                  |
| -------------- | -------- | -------------------------------------- |
| `id`           | UUID PK  |                                        |
| `templateId`   | UUID FK  | → `Template`                           |
| `key`          | String   | Variable name (e.g. `{{signer_name}}`) |
| `label`        | String   | Human-readable name                    |
| `defaultValue` | String?  | Fallback if not provided               |
| `createdAt`    | DateTime |                                        |

---

### `Envelope`

A document signing package sent to one or more recipients.

| Column              | Type             | Notes                                   |
| ------------------- | ---------------- | --------------------------------------- |
| `id`                | UUID PK          |                                         |
| `tenantId`          | UUID FK          | → `Tenant`                              |
| `createdById`       | UUID FK          | → `User`                                |
| `templateId`        | UUID? FK         | → `Template` (if template-based)        |
| `templateVersionId` | UUID? FK         | Snapshot of template at creation        |
| `name`              | String           | Envelope display name                   |
| `message`           | String?          | Custom message to signers               |
| `status`            | `EnvelopeStatus` | Default: `DRAFT`                        |
| `expiresAt`         | DateTime?        | Optional expiration (not auto-enforced) |
| `completedAt`       | DateTime?        | When last required signer completed     |
| `voidedAt`          | DateTime?        | When voided                             |
| `voidReason`        | String?          | Reason for voiding                      |
| `sentAt`            | DateTime?        | When send was triggered                 |
| `signRedirectUrl`   | String?          | URL to redirect signer after completion |
| `createdAt`         | DateTime         |                                         |
| `updatedAt`         | DateTime         |                                         |

---

### `EnvelopeDocument`

A PDF file attached to an envelope.

| Column            | Type     | Notes                         |
| ----------------- | -------- | ----------------------------- |
| `id`              | UUID PK  |                               |
| `envelopeId`      | UUID FK  | → `Envelope`                  |
| `documentAssetId` | UUID FK  | → `DocumentAsset`             |
| `order`           | Int      | Page ordering within envelope |
| `createdAt`       | DateTime |                               |

---

### `EnvelopeRecipient`

A person who needs to take action on an envelope.

| Column           | Type              | Notes                                          |
| ---------------- | ----------------- | ---------------------------------------------- |
| `id`             | UUID PK           |                                                |
| `envelopeId`     | UUID FK           | → `Envelope`                                   |
| `name`           | String            | Signer's display name                          |
| `email`          | String            | Notification email address                     |
| `role`           | `RecipientRole`   | Default: `SIGNER`                              |
| `routingOrder`   | Int               | Signing order (lower = first; default: 1)      |
| `status`         | `RecipientStatus` | Default: `PENDING`                             |
| `accessCode`     | String?           | Optional PIN to access signing link            |
| `signingToken`   | String?           | One-time signed JWT for accessing signing page |
| `tokenExpiresAt` | DateTime?         | Token expiration                               |
| `completedAt`    | DateTime?         | When signing was completed                     |
| `declinedAt`     | DateTime?         | When recipient declined                        |
| `declineReason`  | String?           |                                                |
| `ipAddress`      | String?           | Captured at signing time                       |
| `userAgent`      | String?           | Browser user-agent at signing time             |
| `createdAt`      | DateTime          |                                                |
| `updatedAt`      | DateTime          |                                                |

---

### `SigningSession`

An active signing session for one recipient on one envelope.

| Column           | Type                   | Notes                               |
| ---------------- | ---------------------- | ----------------------------------- |
| `id`             | UUID PK                |                                     |
| `recipientId`    | UUID FK                | One-to-one with `EnvelopeRecipient` |
| `envelopeId`     | UUID FK                | → `Envelope`                        |
| `status`         | `SigningSessionStatus` | Default: `ACTIVE`                   |
| `startedAt`      | DateTime               |                                     |
| `completedAt`    | DateTime?              |                                     |
| `lastActivityAt` | DateTime?              | Updated on each field submission    |
| `ipAddress`      | String?                |                                     |
| `userAgent`      | String?                |                                     |
| `createdAt`      | DateTime               |                                     |

---

### `SignatureArtifact`

A captured signature image for one field in a signing session.

| Column          | Type            | Notes                            |
| --------------- | --------------- | -------------------------------- |
| `id`            | UUID PK         |                                  |
| `sessionId`     | UUID FK         | → `SigningSession`               |
| `fieldId`       | UUID? FK        | → `TemplateField`                |
| `artifactType`  | `ArtifactType`  | SIGNATURE, INITIALS, or STAMP    |
| `signatureType` | `SignatureType` | DRAWN, TYPED, or UPLOADED        |
| `dataEncrypted` | String          | AES-256-GCM encrypted base64 PNG |
| `iv`            | String          | AES initialization vector (hex)  |
| `authTag`       | String          | AES authentication tag (hex)     |
| `createdAt`     | DateTime        |                                  |

---

### `FieldValue`

The submitted value for a non-signature field (text, checkbox, etc.).

| Column        | Type     | Notes                  |
| ------------- | -------- | ---------------------- |
| `id`          | UUID PK  |                        |
| `envelopeId`  | UUID FK  | → `Envelope`           |
| `sessionId`   | UUID FK  | → `SigningSession`     |
| `fieldId`     | UUID FK  | → `TemplateField`      |
| `recipientId` | UUID FK  | → `EnvelopeRecipient`  |
| `value`       | String   | Submitted string value |
| `createdAt`   | DateTime |                        |

---

### `AuditEvent`

Immutable log of every significant action in the system.

| Column         | Type     | Notes                              |
| -------------- | -------- | ---------------------------------- |
| `id`           | UUID PK  |                                    |
| `tenantId`     | UUID FK  | → `Tenant`                         |
| `userId`       | UUID? FK | → `User` (null for system events)  |
| `envelopeId`   | UUID? FK | → `Envelope` (for envelope events) |
| `action`       | String   | Event code (e.g. `ENVELOPE_SENT`)  |
| `resourceType` | String?  | Resource kind (e.g. `Envelope`)    |
| `resourceId`   | UUID?    | ID of the resource                 |
| `description`  | String?  | Human-readable event description   |
| `metadata`     | Json?    | Structured event-specific data     |
| `ipAddress`    | String?  |                                    |
| `userAgent`    | String?  |                                    |
| `createdAt`    | DateTime | Event timestamp                    |

---

### `NotificationLog`

Record of every email notification attempted.

| Column           | Type     | Notes                                     |
| ---------------- | -------- | ----------------------------------------- |
| `id`             | UUID PK  |                                           |
| `tenantId`       | UUID FK  | → `Tenant`                                |
| `recipientEmail` | String   | Who was emailed                           |
| `subject`        | String   | Email subject                             |
| `type`           | String   | Template type (e.g. `signing_invitation`) |
| `provider`       | String   | `sendgrid` or `stub`                      |
| `status`         | String   | `sent`, `failed`, `skipped`               |
| `errorMessage`   | String?  | Delivery error description                |
| `envelopeId`     | UUID? FK | Related envelope if applicable            |
| `createdAt`      | DateTime |                                           |

---

### `WebhookSubscription`

A registered HTTP endpoint that receives event notifications.

| Column        | Type     | Notes                         |
| ------------- | -------- | ----------------------------- |
| `id`          | UUID PK  |                               |
| `tenantId`    | UUID FK  | → `Tenant`                    |
| `url`         | String   | Target HTTPS URL              |
| `events`      | String[] | List of `WebhookEvent` codes  |
| `secret`      | String   | HMAC signing secret (SHA-256) |
| `isActive`    | Boolean  | Default: true                 |
| `description` | String?  |                               |
| `createdAt`   | DateTime |                               |
| `updatedAt`   | DateTime |                               |

---

### `WebhookDelivery`

Record of each webhook dispatch attempt.

| Column           | Type      | Notes                                   |
| ---------------- | --------- | --------------------------------------- |
| `id`             | UUID PK   |                                         |
| `subscriptionId` | UUID FK   | → `WebhookSubscription`                 |
| `event`          | String    | Event code that triggered this delivery |
| `payload`        | Json      | Full JSON payload sent                  |
| `responseStatus` | Int?      | HTTP status received                    |
| `responseBody`   | String?   | Response from the endpoint              |
| `success`        | Boolean   | true if 2xx response                    |
| `attemptCount`   | Int       | Default: 1                              |
| `nextRetryAt`    | DateTime? | Scheduled retry time                    |
| `createdAt`      | DateTime  |                                         |

---

### `EmailTemplate`

Custom HTML email templates stored per tenant.

| Column      | Type     | Notes                                    |
| ----------- | -------- | ---------------------------------------- |
| `id`        | UUID PK  |                                          |
| `tenantId`  | UUID FK  | → `Tenant`                               |
| `type`      | String   | Template key (e.g. `signing_invitation`) |
| `subject`   | String   | Email subject                            |
| `htmlBody`  | String   | HTML content with `{{variables}}`        |
| `textBody`  | String?  | Plain text fallback                      |
| `isActive`  | Boolean  | Default: true                            |
| `createdAt` | DateTime |                                          |
| `updatedAt` | DateTime |                                          |

---

## Indexes and Query Patterns

Key indexes (defined in schema or added by Prisma):

- `User.email` — unique index (login lookup)
- `UserTenantMembership(userId, tenantId)` — unique composite
- `EnvelopeRecipient.signingToken` — unique (token-based lookup)
  | `ApiKey.keyHash` — unique (API key validation)
- `AuditEvent(tenantId, createdAt)` — pagination
- `LoginAttempt(userId, createdAt)` — lockout enforcement

## Naming Conventions

- All tables use **PascalCase** (Prisma maps to PostgreSQL snake_case internally)
- All IDs are UUID v4 (default `uuid()`)
- All timestamps are UTC, type `DateTime`, `@default(now())` for `createdAt`
- `updatedAt` uses `@updatedAt` — Prisma auto-updates on writes
- Soft-deletion is used via status fields (`UserStatus.INACTIVE`), not physical deletes
