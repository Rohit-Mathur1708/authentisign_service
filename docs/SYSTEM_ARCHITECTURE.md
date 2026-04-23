# System Architecture — AuthentiSign

This document explains how AuthentiSign is built, how the components interact, and the rationale behind key design decisions.

---

## High-Level Architecture

```mermaid
graph TD
    Browser["Browser (React SPA)\nport 5173"]
    API["NestJS REST API\nport 3001"]
    DB["PostgreSQL 16\n(Azure or local)"]
    Storage["File Storage\n(Local FS or S3)"]
    Email["SendGrid\nEmail API"]
    Signer["External Signers\n(via email link)"]

    Browser -->|"/api/v1/* (JWT Bearer)"| API
    Signer -->|"/sign/:token (public)"| Browser
    API -->|"Prisma ORM"| DB
    API -->|"StorageService"| Storage
    API -->|"@sendgrid/mail"| Email
    API -->|"Webhook HMAC POST"| WebhookTarget["External Systems\n(Webhooks)"]
```

---

## Deployment Topology

```mermaid
graph LR
    subgraph Client
        Browser2["Browser"]
    end

    subgraph Server
        Nginx["Nginx Reverse Proxy"]
        ReactBuild["React Static Files"]
        NestJS["NestJS API :3001"]
    end

    subgraph Data
        Postgres["PostgreSQL"]
        LocalFS["Local Filesystem\n./storage/"]
    end

    Browser2 --> Nginx
    Nginx -->|"/ (static)"| ReactBuild
    Nginx -->|"/api/*"| NestJS
    NestJS --> Postgres
    NestJS --> LocalFS
```

---

## Backend Components

The backend is a **NestJS monolith** organized into feature modules. Each module follows the pattern:

```
module/
├── module.ts         — NestJS module definition (imports, providers, exports)
├── controller.ts     — HTTP route handlers, request parsing
├── service.ts        — Business logic, database operations
└── dto/              — Data Transfer Objects with class-validator decorators
```

### Global Configuration

| Component             | Purpose                                                          |
| --------------------- | ---------------------------------------------------------------- |
| `ConfigModule`        | Reads `.env`, validates required vars via `config.validation.ts` |
| `ThrottlerModule`     | Rate limiting — 100 requests per 60 seconds per IP               |
| `LoggerModule` (pino) | Structured JSON logging; pretty-printed in dev                   |
| `PrismaModule`        | Global database connection, injected into all services           |
| `StorageModule`       | Global file I/O abstraction (local or S3)                        |

### Global Guards (applied to every request)

All three guards are registered as `APP_GUARD` in `app.module.ts`, meaning they run on every route automatically:

```
Request → ThrottlerGuard → JwtAuthGuard → PermissionsGuard → Controller
```

| Guard              | Function                                                               |
| ------------------ | ---------------------------------------------------------------------- |
| `ThrottlerGuard`   | Drops requests exceeding the rate limit                                |
| `JwtAuthGuard`     | Validates Bearer token; routes marked `@Public()` skip this            |
| `PermissionsGuard` | Checks user's permissions for routes marked `@RequirePermissions(...)` |

---

## Feature Modules

```mermaid
graph TD
    Auth["auth\nLogin, register, JWT, MFA, password reset"]
    Tenants["tenants\nOrg settings, branding, security policy"]
    Users["users\nUser CRUD, invite, disable"]
    Roles["roles\nRBAC roles + permission assignment"]
    Templates["templates\nDocument templates, versions, fields"]
    DocAssets["document-assets\nPDF upload, storage, page extraction"]
    Envelopes["envelopes\nSigning workflow state machine"]
    Recipients["recipients\nSigner/approver management"]
    Signing["signing\nPublic signing session (token-based)"]
    Embed["embed\nIframe signing sessions"]
    Audit["audit\nEvent log"]
    Webhooks["webhooks\nEvent delivery + HMAC signing"]
    ApiKeys["api-keys\nMachine API keys"]
    Notifications["notifications\nEmail via SendGrid"]
    Reports["reports\nAggregate statistics"]
    Storage["storage\nFile I/O abstraction"]
    MFA["mfa\nTOTP + email 2FA enrollment"]
    SuperAdmin["super-admin\nCross-tenant management"]
    EmailTemplates["email-templates\nPer-tenant email customization"]
    DocumentImport["document-import\nFuture: import from external sources"]
```

---

## API Layer

### URL Structure

All routes follow this pattern:

```
/api/v1/<module>/<resource>
```

- **Prefix**: `/api` (configurable via `API_PREFIX` env var)
- **Versioning**: URI-based, default version `1`, so `/api/v1/...`
- **Swagger UI**: `http://localhost:3001/docs`

### Authentication Methods

| Method        | Header                          | Used For                                 |
| ------------- | ------------------------------- | ---------------------------------------- |
| JWT Bearer    | `Authorization: Bearer <token>` | All dashboard/management routes          |
| API Key       | `X-API-Key: <key>`              | Machine-to-machine integrations          |
| Signing Token | URL token `/sign/:token`        | Public signer access (no account needed) |
| Embed Token   | `emb_<hex>` stored in URL       | Iframe-embedded signing                  |

### Request Validation

All request bodies are validated via DTOs with `class-validator`:

- Unknown fields are **rejected** (`forbidNonWhitelisted: true`)
- Types are auto-coerced (`transform: true`)
- Invalid input returns `400 Bad Request` with field-level error detail

### Error Format

```json
{
  "statusCode": 404,
  "message": "Envelope not found",
  "error": "Not Found",
  "correlationId": "abc-123"
}
```

The `correlationId` is generated by `CorrelationIdMiddleware` and injected into every request's log context.

---

## Database Layer

**PostgreSQL 16** accessed exclusively via **Prisma ORM**.

Key design principles:

- All primary keys are **UUIDs** (`@id @default(uuid()) @db.Uuid`)
- Soft deletes via `deletedAt DateTime?` on major tables (Tenant, User, Template, Envelope, Webhook)
- Every query on tenant-scoped resources filters by `tenantId` for data isolation
- Audit events are immutable append-only records

```mermaid
erDiagram
    Tenant ||--o{ UserTenantMembership : "has members"
    Tenant ||--o{ Template : "owns"
    Tenant ||--o{ Envelope : "owns"
    Tenant ||--o{ ApiKey : "owns"
    Tenant ||--o{ WebhookSubscription : "owns"
    Tenant ||--|| TenantBranding : "has"
    Tenant ||--|| TenantSecurityPolicy : "has"

    User ||--o{ UserTenantMembership : "belongs to"
    Role ||--o{ UserTenantMembership : "assigned via"
    Role ||--o{ RolePermission : "has"
    Permission ||--o{ RolePermission : "used in"

    Template ||--o{ TemplateVersion : "has versions"
    TemplateVersion ||--o{ TemplateField : "has fields"
    TemplateVersion ||--o{ EnvelopeDocument : "used in"
    DocumentAsset ||--o{ EnvelopeDocument : "source"

    Envelope ||--o{ EnvelopeDocument : "contains"
    Envelope ||--o{ EnvelopeRecipient : "has"
    EnvelopeRecipient ||--o{ SigningSession : "starts"
    SigningSession ||--o{ SignatureArtifact : "captures"
    EnvelopeDocument ||--o{ FieldValue : "collects"
    FieldValue }o--|| SignatureArtifact : "linked to"
```

---

## File Storage

**Abstraction layer** in `modules/storage/storage.service.ts` supports two drivers:

| Driver            | Config                                                 | Usage                                         |
| ----------------- | ------------------------------------------------------ | --------------------------------------------- |
| `local` (default) | `STORAGE_DRIVER=local`, `STORAGE_LOCAL_PATH=./storage` | Development and single-server production      |
| `s3`              | `STORAGE_DRIVER=s3`                                    | Cloud production (stub — not yet implemented) |

Files are saved under the path `{tenantId}/{type}/{filename}` within the storage root. The `storagePath` column in the database stores the **relative path** (excluding the root prefix).

**Example:**

- Database: `69f8b392-.../documents/contract.pdf`
- Disk: `./storage/69f8b392-.../documents/contract.pdf`

---

## Email / Notification Service

`modules/notifications/notifications.service.ts` uses **SendGrid** for transactional email.

Emails sent by the system:

| Trigger            | Email Type                                   |
| ------------------ | -------------------------------------------- |
| User invited       | "You have been invited to Authentisign"      |
| Envelope sent      | "You have a document to sign"                |
| Signing reminder   | "Reminder: Document awaiting your signature" |
| Envelope completed | "All parties have signed"                    |
| Document declined  | "A signer has declined"                      |
| Password reset     | "Reset your password"                        |

All emails are logged to the `NotificationLog` table regardless of delivery success. If `SENDGRID_API_KEY` is not set, the service logs a warning and skips sending (safe for local dev).

---

## Authentication and Authorization

### Login & JWT Flow

```mermaid
sequenceDiagram
    participant C as Client
    participant A as Auth API
    participant LA as LoginAttempt
    participant DB as Database

    C->>A: POST /auth/login {email, password}
    A->>LA: Check lockout for this email
    LA-->>A: OK or LOCKED
    A->>DB: Find user by email
    A->>A: bcrypt.compare(password, hash)
    A->>A: Check MFA requirement (TenantSecurityPolicy)
    A-->>C: {accessToken (15m), refreshToken (7d), user}
```

### Token Structure (JWT payload)

```json
{
  "sub": "<userId>",
  "email": "user@example.com",
  "tenantId": "<tenantId>",
  "role": "Admin",
  "permissions": ["envelopes.read", "envelopes.create", ...]
}
```

### Permission Check Flow

```
@RequirePermissions('envelopes.create')
→ PermissionsGuard reads `permissions[]` from JWT
→ Checks if required permission is present
→ Returns 403 if not
```

### Security Policy Enforcement

Each tenant can configure in `TenantSecurityPolicy`:

- **Password complexity**: min length, uppercase, lowercase, number, special char
- **MFA enforcement**: required for all users or admins only
- **Lockout**: max login attempts before time-based lockout
- **Session timeout**: JWT access token lifetime override

---

## Signature Encryption

Signature image data (base64 PNG) is encrypted at rest using **AES-256-GCM** before being stored in the `SignatureArtifact.imageData` column.

```
Encrypt: IV (16 bytes) + AuthTag + Ciphertext → stored as "iv:tag:ciphertext" base64 string
Key: SHA-256 hash of SIGNATURE_ENCRYPTION_KEY (or JWT_SECRET as fallback)
Decrypt: reverse — used at download time to embed signature into PDF
```

---

## Webhook Delivery

When key events occur (envelope sent, signed, completed, etc.), AuthentiSign fires HTTP POST requests to registered URLs with an HMAC-SHA256 signature:

```
X-Authentisign-Signature: sha256=<hmac>
```

The HMAC is computed over the raw JSON payload using the webhook's secret (stored hashed in the database). Consumers verify this signature to confirm authenticity.
