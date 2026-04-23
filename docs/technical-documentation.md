# Tenant-Domain Signing Redirect Flow

## Overview

Authentisign now supports tenant-domain signer email links. When configured, envelope emails can send recipients to a tenant-owned domain and route, instead of always linking directly to the default hosted signing path.

The redirect flow is:

1. A tenant admin configures redirect settings in tenant settings.
2. An envelope is created, optionally with an API-level `signingRedirectPath` override.
3. When the envelope is sent or reminded, each recipient receives:
   - a hosted signer token used only by Authentisign hosted signing
   - a separate redirect token used in tenant-domain links
4. The email CTA uses the tenant redirect base URL and resolved path template when configured.
5. The tenant application receives the redirect token on its own domain route.
6. The tenant application calls `GET /api/v1/signing/redirect/:token`.
7. Authentisign validates the redirect token and returns hosted signing metadata, including `hostedSigningUrl`.
8. The tenant app can then redirect the user into the Authentisign hosted signing experience or use its own integration logic.

## Tenant Settings

Tenant settings now support:

- `publicAppBaseUrl`
- `signingRedirectBaseUrl`
- `allowedSigningRedirectOrigin`
- `defaultSigningPathTemplate`

Validation rules:

- absolute `http` or `https` URLs only
- `defaultSigningPathTemplate` must start with `/`
- no protocol fragments or `..` segments in path templates
- if `allowedSigningRedirectOrigin` is configured, the effective redirect base URL must match that origin

## API Model

### Tenant configuration

Update tenant settings through `PATCH /api/v1/tenants/current`.

### Envelope-level route override

The envelope creation API supports:

- `signingRedirectPath`

Supported placeholders:

- `{redirectToken}`
- `{envelopeId}`
- `{recipientId}`
- `{recipientRole}`

Example:

```json
{
  "templateId": "...",
  "subject": "Please sign",
  "recipients": [
    {
      "email": "signer@example.com",
      "name": "Signer",
      "recipientRole": "signer_1"
    }
  ],
  "signingRedirectPath": "/esign/envelope/{redirectToken}"
}
```

### Redirect resolution

Tenant applications can resolve redirect tokens with:

`GET /api/v1/signing/redirect/:token`

The response includes:

- envelope summary
- recipient summary
- tenant summary
- `hostedSigningUrl`

## Fallback Behavior

If tenant redirect settings are not configured, email CTA links fall back to the default hosted signing route:

`{APP_WEB_URL}/sign/{accessToken}`

## Security Rules

- tenant email links never trust arbitrary external redirect domains
- tenant-domain URLs are assembled only from validated tenant settings plus validated path templates
- the tenant-domain link uses a separate redirect token rather than exposing the hosted signer token directly
- redirect tokens expire with the signer token lifecycle
- invalid and expired redirect tokens are rejected
- embed session `returnUrl` values are constrained by `allowedSigningRedirectOrigin` when configured

## Automated Verification

Implemented automated coverage includes:

- tenant redirect URL validation and normalization
- tenant-domain link generation
- hosted fallback link generation
- cross-origin mismatch rejection
- redirect token resolution and expiry rejection
- reminder email link reuse with the same redirect rules
- frontend settings rendering for tenant redirect configuration

# SignDoc Platform — Comprehensive Technical Documentation

> **Enterprise Multi-Tenant Document Signing Platform**
>
> Version: 1.0.0 | Last Updated: March 2026

---

## Table of Contents

1. [Platform Overview](#1-platform-overview)
2. [Architecture & Technology Stack](#2-architecture--technology-stack)
3. [Repository Structure](#3-repository-structure)
4. [Database Schema](#4-database-schema)
5. [Shared Package (@signdoc/shared)](#5-shared-package-signdocshared)
6. [Backend API — Infrastructure Layer](#6-backend-api--infrastructure-layer)
7. [Backend API — Feature Modules](#7-backend-api--feature-modules)
   - 7.1 [Auth Module](#71-auth-module)
   - 7.2 [Tenants Module](#72-tenants-module)
   - 7.3 [Users Module](#73-users-module)
   - 7.4 [Roles Module](#74-roles-module)
   - 7.5 [API Keys Module](#75-api-keys-module)
   - 7.6 [Templates Module](#76-templates-module)
   - 7.7 [Document Assets Module](#77-document-assets-module)
   - 7.8 [Envelopes Module](#78-envelopes-module)
   - 7.9 [Recipients Module](#79-recipients-module)
   - 7.10 [Signing Module](#710-signing-module)
   - 7.11 [Webhooks Module](#711-webhooks-module)
   - 7.12 [Audit Module](#712-audit-module)
   - 7.13 [Notifications Module](#713-notifications-module)
   - 7.14 [Reports Module](#714-reports-module)
   - 7.15 [Storage Module](#715-storage-module)
8. [Frontend SPA — Architecture](#8-frontend-spa--architecture)
9. [Frontend SPA — Pages & Features](#9-frontend-spa--pages--features)
10. [Authentication & Authorization Flow](#10-authentication--authorization-flow)
11. [Document Signing Workflow](#11-document-signing-workflow)
12. [Webhook Event System](#12-webhook-event-system)
13. [Infrastructure & Deployment](#13-infrastructure--deployment)
14. [Testing Strategy](#14-testing-strategy)
15. [API Reference Summary](#15-api-reference-summary)

---

## 1. Platform Overview

SignDoc is an enterprise-grade, multi-tenant document signing platform (comparable to DocuSign) built as a monorepo. It enables organizations to:

- **Create document templates** with configurable form fields (signatures, text inputs, checkboxes, etc.)
- **Send envelopes** to multiple recipients for sequential or parallel signing
- **Collect legally-binding electronic signatures** via a public, token-based signing interface
- **Track audit trails** with immutable event logging (40+ action types)
- **Manage tenants, users, and roles** with granular RBAC permissions (33 permission codes)
- **Integrate via webhooks** with HMAC-SHA256 signed event delivery
- **Generate analytics** on envelope status, signing activity, and template usage

### Key Design Principles

| Principle                  | Implementation                                                   |
| -------------------------- | ---------------------------------------------------------------- |
| **Multi-tenancy**          | Every database query filters by `tenantId` from JWT claims       |
| **Security-first**         | Global guards (JWT + Permissions), bcrypt hashing, HMAC webhooks |
| **Audit compliance**       | Immutable `AuditEvent` log with IP, user agent, correlation IDs  |
| **Type safety**            | Shared TypeScript types between backend and frontend             |
| **Separation of concerns** | NestJS module pattern (Controller → Service → Prisma)            |

---

## 2. Architecture & Technology Stack

### System Architecture

```
┌─────────────────┐     ┌──────────────────────┐     ┌─────────────────┐
│   React SPA     │────▶│   NestJS API Server  │────▶│  PostgreSQL 16  │
│   (Vite 5.1)    │     │   (port 3001)        │     │  (23 tables)    │
│   port 5173     │     │                      │     └─────────────────┘
│                 │     │   /api/v1/*           │
│  TanStack Query │     │                      │────▶┌─────────────────┐
│  React Router   │     │   Global Guards:     │     │   Redis 7       │
│  Tailwind CSS   │     │   - Throttler        │     │   (cache/queue) │
└─────────────────┘     │   - JWT Auth         │     └─────────────────┘
                        │   - Permissions      │
                        └──────────────────────┘
                                 │
                        ┌────────┴────────┐
                        │ @signdoc/shared │
                        │ (types/enums)   │
                        └─────────────────┘
```

### Technology Matrix

| Layer                  | Technology      | Version | Purpose                      |
| ---------------------- | --------------- | ------- | ---------------------------- |
| **Backend Runtime**    | Node.js         | 20+     | Server runtime               |
| **Backend Framework**  | NestJS          | 10.3    | REST API framework           |
| **Language**           | TypeScript      | 5.3     | Type safety                  |
| **ORM**                | Prisma          | 5.22    | Database access + migrations |
| **Database**           | PostgreSQL      | 16      | Primary data store           |
| **Cache/Queue**        | Redis           | 7       | Rate limiting, job queues    |
| **Queue**              | BullMQ          | 5.4     | Background job processing    |
| **Auth**               | Passport + JWT  | —       | Token-based authentication   |
| **Validation**         | class-validator | —       | DTO validation decorators    |
| **PDF Processing**     | pdf-lib         | —       | Backend PDF manipulation     |
| **Logging**            | Pino            | —       | Structured JSON logging      |
| **API Docs**           | Swagger/OpenAPI | —       | Auto-generated at `/docs`    |
| **Frontend Framework** | React           | 18.2    | UI library                   |
| **Build Tool**         | Vite            | 5.1     | Dev server + bundler         |
| **Server State**       | TanStack Query  | 5.24    | Async state management       |
| **Forms**              | React Hook Form | 7.50    | Form state + validation      |
| **Form Validation**    | Zod             | 3.22    | Schema validation            |
| **Styling**            | Tailwind CSS    | 3.4     | Utility-first CSS            |
| **Icons**              | lucide-react    | —       | 344+ SVG icons               |
| **PDF Viewer**         | pdfjs-dist      | 4.0     | Client-side PDF rendering    |
| **HTTP Client**        | Axios           | 1.6.7   | API requests                 |
| **Routing**            | React Router    | 6       | Client-side routing          |
| **Testing (Backend)**  | Jest            | 29      | Unit + E2E tests             |
| **Testing (Frontend)** | Vitest          | 1.3     | Component + unit tests       |
| **Containerization**   | Docker Compose  | —       | Multi-service orchestration  |
| **Reverse Proxy**      | Nginx           | Alpine  | SPA serving + API proxy      |
| **CI/CD**              | GitHub Actions  | —       | Automated lint/test/build    |

---

## 3. Repository Structure

```
Pilot/                                  # Workspace root (npm workspaces)
├── package.json                        # Root workspace configuration
├── .env.example                        # Environment variable template
├── CLAUDE.md                           # AI operational memory
│
├── apps/backend/                       # NestJS API (port 3001)
│   ├── package.json                    # Backend dependencies
│   ├── nest-cli.json                   # NestJS CLI config
│   ├── tsconfig.json                   # TypeScript config
│   ├── src/
│   │   ├── main.ts                     # Bootstrap: prefix /api, versioning v1
│   │   ├── app.module.ts              # Root module (global guards)
│   │   ├── config/
│   │   │   └── config.validation.ts   # Env validation schema
│   │   ├── prisma/
│   │   │   ├── prisma.module.ts       # Global Prisma module
│   │   │   └── prisma.service.ts      # PrismaClient lifecycle
│   │   ├── health/
│   │   │   ├── health.module.ts
│   │   │   └── health.controller.ts   # GET /health, /health/ready
│   │   ├── common/
│   │   │   ├── decorators/index.ts    # @CurrentUser, @Public, @RequirePermissions, etc.
│   │   │   ├── guards/               # PermissionsGuard, RolesGuard, TenantGuard
│   │   │   ├── filters/              # AllExceptionsFilter
│   │   │   ├── middleware/            # CorrelationIdMiddleware
│   │   │   └── dto/                   # PaginationDto, shared DTOs
│   │   └── modules/                   # 15 feature modules
│   │       ├── auth/                  # Register, login, JWT, refresh
│   │       ├── tenants/               # Multi-tenant CRUD + branding
│   │       ├── users/                 # User management per tenant
│   │       ├── roles/                 # RBAC role + permission assignment
│   │       ├── api-keys/             # Service API key management
│   │       ├── templates/             # Document template CRUD + versioning
│   │       ├── document-assets/       # PDF upload, page extraction
│   │       ├── envelopes/             # Signing workflow orchestration
│   │       ├── recipients/            # Signer/approver management
│   │       ├── signing/               # Public signing session (token-based)
│   │       ├── webhooks/              # Event delivery + HMAC signing
│   │       ├── audit/                 # Audit event logging (global)
│   │       ├── notifications/         # Email notification logs
│   │       ├── reports/               # Analytics endpoints
│   │       └── storage/               # File storage abstraction
│   ├── prisma/
│   │   ├── schema.prisma             # 23 database models
│   │   ├── migrations/               # Schema migration history
│   │   └── seed.ts                   # Development data seeder
│   └── test/                          # E2E test configuration
│
├── apps/web/                           # React SPA (port 5173)
│   ├── package.json                    # Frontend dependencies
│   ├── vite.config.ts                 # Dev server + proxy config
│   ├── tailwind.config.js             # Tailwind theme
│   ├── tsconfig.json
│   ├── index.html                     # SPA entry point
│   └── src/
│       ├── App.tsx                    # Route definitions
│       ├── main.tsx                   # React DOM render
│       ├── contexts/
│       │   └── AuthContext.tsx        # Auth state + token management
│       ├── lib/
│       │   └── api.ts                # Axios client + API functions
│       ├── hooks/                     # useAuth, useDebounce, usePagination
│       ├── layouts/
│       │   └── DashboardLayout.tsx    # Sidebar + top bar layout
│       ├── components/
│       │   ├── ProtectedRoute.tsx     # Auth route guard
│       │   ├── PermissionRoute.tsx    # Permission-based guard
│       │   └── ui/                    # Button, Input, Card, Table, Modal, etc.
│       └── pages/                     # 14 page components
│           ├── auth/                  # Login, Register
│           ├── dashboard/             # Dashboard home
│           ├── templates/             # List, Create, Edit, Detail
│           ├── envelopes/             # List, Create, Detail
│           ├── signing/               # Public signer page
│           ├── users/                 # User management
│           ├── roles/                 # Role management
│           ├── audit/                 # Audit log viewer
│           ├── reports/               # Analytics
│           ├── settings/              # Tenant settings + branding
│           ├── webhooks/              # Webhook management
│           └── api-keys/              # API key management
│
├── packages/shared/                    # @signdoc/shared
│   ├── package.json
│   ├── tsconfig.json
│   ├── src/index.ts                   # Shared enums, interfaces, constants
│   └── dist/                          # Compiled CJS output
│
├── docker/                             # Container configuration
│   ├── docker-compose.yml             # PostgreSQL, Redis, backend, web
│   ├── Dockerfile.backend             # Multi-stage NestJS build
│   ├── Dockerfile.web                 # Multi-stage Vite + Nginx build
│   └── nginx.conf                     # SPA routing + API proxy
│
└── .github/workflows/
    └── ci.yml                         # GitHub Actions CI pipeline
```

---

## 4. Database Schema

The database consists of **23 models** organized into 6 logical groups, with **8 enums** defining status and type constants.

### 4.1 Core Tenant & User Models

#### Tenant

The root entity for multi-tenancy. All business data is scoped to a tenant.

| Field       | Type         | Constraints        | Description                      |
| ----------- | ------------ | ------------------ | -------------------------------- |
| `id`        | UUID         | PK, auto-generated | Tenant identifier                |
| `name`      | String       | Required           | Organization name                |
| `slug`      | String       | Unique             | URL-safe identifier              |
| `status`    | TenantStatus | Default: ACTIVE    | ACTIVE / SUSPENDED / DEACTIVATED |
| `createdAt` | DateTime     | Auto               | Creation timestamp               |
| `updatedAt` | DateTime     | Auto               | Last update                      |
| `deletedAt` | DateTime     | Nullable           | Soft delete marker               |

**Relations**: `branding` (1:1), `memberships` (1:N), `roles` (1:N), `templates` (1:N), `envelopes` (1:N), `apiKeys` (1:N), `webhooks` (1:N), `auditEvents` (1:N), `documentAssets` (1:N)

**Indexes**: `slug`, `status`

#### TenantBranding

White-label customization per tenant.

| Field            | Type   | Default   | Description           |
| ---------------- | ------ | --------- | --------------------- |
| `id`             | UUID   | PK        | Branding config ID    |
| `tenantId`       | UUID   | Unique FK | Parent tenant         |
| `logoUrl`        | String | Nullable  | Company logo URL      |
| `primaryColor`   | String | `#2563EB` | Brand primary color   |
| `secondaryColor` | String | `#1E40AF` | Brand secondary color |
| `companyName`    | String | Nullable  | Display company name  |
| `emailFooter`    | String | Nullable  | Email template footer |

#### User

Global user entity (can belong to multiple tenants via memberships).

| Field           | Type       | Constraints     | Description                       |
| --------------- | ---------- | --------------- | --------------------------------- |
| `id`            | UUID       | PK              | User identifier                   |
| `email`         | String     | Unique          | Login identifier                  |
| `passwordHash`  | String     | Required        | Bcrypt-hashed password (salt: 12) |
| `firstName`     | String     | Required        | First name                        |
| `lastName`      | String     | Required        | Last name                         |
| `status`        | UserStatus | Default: ACTIVE | ACTIVE / INVITED / DISABLED       |
| `emailVerified` | Boolean    | Default: false  | Email verification flag           |

**Relations**: `memberships` (1:N), `uploadedAssets` (1:N), `createdTemplates` (1:N), `createdEnvelopes` (1:N)

**Indexes**: `email`, `status`

#### UserTenantMembership

Join table connecting users to tenants with role assignment.

| Field       | Type    | Constraints    | Description             |
| ----------- | ------- | -------------- | ----------------------- |
| `id`        | UUID    | PK             | Membership ID           |
| `userId`    | UUID    | FK → User      | Member user             |
| `tenantId`  | UUID    | FK → Tenant    | Target tenant           |
| `roleId`    | UUID    | FK → Role      | Assigned role           |
| `isDefault` | Boolean | Default: false | Default tenant for user |

**Unique Constraint**: `[userId, tenantId]`

### 4.2 RBAC Models

#### Role

Tenant-scoped roles for access control.

| Field         | Type    | Constraints    | Description                |
| ------------- | ------- | -------------- | -------------------------- |
| `id`          | UUID    | PK             | Role identifier            |
| `tenantId`    | UUID    | FK → Tenant    | Owner tenant               |
| `name`        | String  | Required       | Role display name          |
| `description` | String  | Nullable       | Role description           |
| `isSystem`    | Boolean | Default: false | System roles are immutable |

**Unique Constraint**: `[tenantId, name]`

**Relations**: `permissions` (1:N RolePermission), `memberships` (1:N)

#### Permission

Global permission definitions (33 permissions across 11 modules).

| Field         | Type   | Constraints | Description                           |
| ------------- | ------ | ----------- | ------------------------------------- |
| `id`          | UUID   | PK          | Permission ID                         |
| `code`        | String | Unique      | Machine code (e.g., `templates:read`) |
| `name`        | String | Required    | Display name                          |
| `description` | String | Nullable    | Description                           |
| `module`      | String | Required    | Module group (e.g., `templates`)      |

#### RolePermission

Join table: Role ↔ Permission (many-to-many).

| Field          | Type | Constraints               |
| -------------- | ---- | ------------------------- |
| `roleId`       | UUID | FK → Role (CASCADE)       |
| `permissionId` | UUID | FK → Permission (CASCADE) |

**Unique Constraint**: `[roleId, permissionId]`

### 4.3 Document & Template Models

#### DocumentAsset

Uploaded PDF files with metadata.

| Field              | Type   | Description                     |
| ------------------ | ------ | ------------------------------- |
| `id`               | UUID   | Asset identifier                |
| `tenantId`         | UUID   | Owner tenant                    |
| `originalFileName` | String | Original upload name            |
| `storagePath`      | String | File system path                |
| `mimeType`         | String | Always `application/pdf`        |
| `fileSize`         | Int    | Size in bytes (max 25 MB)       |
| `checksum`         | String | SHA-256 hash                    |
| `pageCount`        | Int    | Number of PDF pages             |
| `pageMeta`         | JSON   | `[{pageNumber, width, height}]` |
| `uploadedById`     | UUID   | Uploader user ID                |

**Indexes**: `tenantId`, `checksum`

#### Template

Reusable document template with versioning.

| Field         | Type           | Description                  |
| ------------- | -------------- | ---------------------------- |
| `id`          | UUID           | Template identifier          |
| `tenantId`    | UUID           | Owner tenant                 |
| `name`        | String         | Template name                |
| `description` | String         | Template description         |
| `status`      | TemplateStatus | DRAFT → PUBLISHED → ARCHIVED |
| `createdById` | UUID           | Creator user ID              |

**Indexes**: `tenantId`, `[tenantId, status]`

#### TemplateVersion

Each template can have multiple versions; one can be published at a time.

| Field             | Type          | Description               |
| ----------------- | ------------- | ------------------------- |
| `id`              | UUID          | Version identifier        |
| `templateId`      | UUID          | Parent template           |
| `version`         | Int           | Sequential version number |
| `documentAssetId` | UUID          | Associated PDF asset      |
| `renderingMode`   | RenderingMode | Always `PDF_OVERLAY`      |
| `isPublished`     | Boolean       | Published flag            |
| `publishedAt`     | DateTime      | Publication timestamp     |
| `changeNote`      | String        | Version release notes     |

**Unique Constraint**: `[templateId, version]`

#### TemplateField

Form field definitions positioned on template pages.

| Field                                 | Type      | Description                              |
| ------------------------------------- | --------- | ---------------------------------------- |
| `id`                                  | UUID      | Field identifier                         |
| `templateVersionId`                   | UUID      | Parent version (CASCADE delete)          |
| `pageNumber`                          | Int       | PDF page number (1-based)                |
| `fieldType`                           | FieldType | One of 14 field types                    |
| `label`                               | String    | Display label                            |
| `recipientRole`                       | String    | Target role (e.g., `signer_1`)           |
| `required`                            | Boolean   | Whether field is required                |
| `x`, `y`                              | Float     | Absolute position (pixels)               |
| `width`, `height`                     | Float     | Absolute dimensions (pixels)             |
| `normalizedX`, `normalizedY`          | Float     | Relative position (0–1 range)            |
| `normalizedWidth`, `normalizedHeight` | Float     | Relative dimensions (0–1 range)          |
| `defaultValue`                        | String    | Pre-filled value                         |
| `placeholder`                         | String    | Placeholder text                         |
| `validationRules`                     | JSON      | Custom validation config                 |
| `tabOrder`                            | Int       | Tab navigation order                     |
| `styling`                             | JSON      | `{fontSize, fontColor, backgroundColor}` |

**Indexes**: `templateVersionId`, `[templateVersionId, pageNumber]`

### 4.4 Envelope & Signing Models

#### Envelope

A document signing workflow instance sent to recipients.

| Field         | Type           | Description                  |
| ------------- | -------------- | ---------------------------- |
| `id`          | UUID           | Envelope identifier          |
| `tenantId`    | UUID           | Owner tenant                 |
| `templateId`  | UUID           | Source template (nullable)   |
| `subject`     | String         | Envelope subject line        |
| `message`     | String         | Message to recipients        |
| `status`      | EnvelopeStatus | Workflow state (8 states)    |
| `createdById` | UUID           | Sender user ID               |
| `sentAt`      | DateTime       | When sent to recipients      |
| `completedAt` | DateTime       | When all recipients finished |
| `expiresAt`   | DateTime       | Expiration deadline          |
| `voidedAt`    | DateTime       | When voided                  |
| `voidReason`  | String         | Reason for voiding           |

**Indexes**: `tenantId`, `[tenantId, status]`, `createdById`, `expiresAt`

#### EnvelopeDocument

Document instance within an envelope.

| Field               | Type   | Description               |
| ------------------- | ------ | ------------------------- |
| `id`                | UUID   | Document instance ID      |
| `envelopeId`        | UUID   | Parent envelope (CASCADE) |
| `templateVersionId` | UUID   | Source template version   |
| `sourceAssetId`     | UUID   | Source PDF asset          |
| `finalAssetPath`    | String | Path to signed PDF        |
| `orderIndex`        | Int    | Document ordering         |

#### EnvelopeRecipient

A signer, approver, CC, or viewer assigned to an envelope.

| Field             | Type            | Description                            |
| ----------------- | --------------- | -------------------------------------- |
| `id`              | UUID            | Recipient identifier                   |
| `envelopeId`      | UUID            | Parent envelope (CASCADE)              |
| `email`           | String          | Recipient email address                |
| `name`            | String          | Recipient display name                 |
| `recipientType`   | RecipientType   | SIGNER / APPROVER / CC / VIEWER        |
| `recipientRole`   | String          | Maps to TemplateField.recipientRole    |
| `status`          | RecipientStatus | PENDING → SENT → DELIVERED → COMPLETED |
| `routingOrder`    | Int             | Sequential signing order               |
| `accessToken`     | String          | Unique signing URL token               |
| `tokenExpiresAt`  | DateTime        | Token expiration (default: 72h)        |
| `viewedAt`        | DateTime        | First document view                    |
| `completedAt`     | DateTime        | Signing completion                     |
| `declinedAt`      | DateTime        | Decline timestamp                      |
| `declineReason`   | String          | Reason for declining                   |
| `signedIp`        | String          | Signer's IP address                    |
| `signedUserAgent` | String          | Signer's browser info                  |

**Indexes**: `envelopeId`, `[envelopeId, routingOrder]`, `accessToken`, `email`

#### SigningSession

Per-recipient signing session tracking.

| Field         | Type     | Description                |
| ------------- | -------- | -------------------------- |
| `id`          | UUID     | Session identifier         |
| `recipientId` | UUID     | Parent recipient (CASCADE) |
| `ipAddress`   | String   | Client IP address          |
| `userAgent`   | String   | Client browser info        |
| `startedAt`   | DateTime | Session start              |
| `completedAt` | DateTime | Session completion         |

#### SignatureArtifact

Digital signature data captured during signing.

| Field              | Type          | Description                    |
| ------------------ | ------------- | ------------------------------ |
| `id`               | UUID          | Artifact identifier            |
| `signingSessionId` | UUID          | Parent session (CASCADE)       |
| `type`             | SignatureType | DRAWN / TYPED / UPLOAD         |
| `imageData`        | String        | Base64-encoded signature image |
| `typedValue`       | String        | Typed signature text           |
| `fontFamily`       | String        | Font used for typed signature  |
| `storagePath`      | String        | External storage path          |

#### FieldValue

Submitted form field values from signing sessions.

| Field                        | Type      | Description                 |
| ---------------------------- | --------- | --------------------------- |
| `id`                         | UUID      | Value identifier            |
| `envelopeDocumentId`         | UUID      | Parent document (CASCADE)   |
| `recipientId`                | UUID      | Submitting recipient        |
| `templateFieldId`            | UUID      | Source field definition     |
| `fieldType`                  | FieldType | Field type at submission    |
| `pageNumber`                 | Int       | Page number                 |
| `x`, `y`, `width`, `height`  | Float     | Absolute position           |
| `normalizedX/Y/Width/Height` | Float     | Relative position (0–1)     |
| `value`                      | String    | Submitted value             |
| `signatureArtifactId`        | UUID      | Linked signature (nullable) |
| `filledAt`                   | DateTime  | Submission timestamp        |

### 4.5 System Models

#### AuditEvent

Immutable audit log with 40+ action types.

| Field           | Type        | Description                  |
| --------------- | ----------- | ---------------------------- |
| `id`            | UUID        | Event identifier             |
| `tenantId`      | UUID        | Tenant context (nullable)    |
| `userId`        | UUID        | Acting user (nullable)       |
| `action`        | AuditAction | Event type (40+ enum values) |
| `resourceType`  | String      | Resource category            |
| `resourceId`    | UUID        | Affected resource            |
| `metadata`      | JSON        | Extra event data             |
| `ipAddress`     | String      | Client IP                    |
| `userAgent`     | String      | Client browser               |
| `correlationId` | String      | Request trace ID             |

**Indexes**: `tenantId`, `[tenantId, action]`, `[resourceType, resourceId]`, `createdAt`, `correlationId`

#### NotificationLog

Email notification tracking.

| Field            | Type     | Description                               |
| ---------------- | -------- | ----------------------------------------- |
| `id`             | UUID     | Log identifier                            |
| `tenantId`       | UUID     | Tenant context                            |
| `recipientEmail` | String   | Recipient email                           |
| `type`           | String   | Notification type (e.g., `envelope_sent`) |
| `subject`        | String   | Email subject                             |
| `status`         | String   | pending / sent / failed                   |
| `metadata`       | JSON     | Extra context                             |
| `sentAt`         | DateTime | Delivery timestamp                        |
| `failedAt`       | DateTime | Failure timestamp                         |
| `failReason`     | String   | Error description                         |

#### WebhookSubscription

Event subscription for external integrations.

| Field         | Type     | Description                |
| ------------- | -------- | -------------------------- |
| `id`          | UUID     | Subscription ID            |
| `tenantId`    | UUID     | Owner tenant               |
| `url`         | String   | Delivery endpoint URL      |
| `secret`      | String   | HMAC-SHA256 signing secret |
| `events`      | String[] | Subscribed event types     |
| `active`      | Boolean  | Enabled flag               |
| `description` | String   | Webhook description        |

#### WebhookDelivery

Individual webhook delivery attempts.

| Field            | Type     | Description                   |
| ---------------- | -------- | ----------------------------- |
| `id`             | UUID     | Delivery ID                   |
| `subscriptionId` | UUID     | Parent subscription (CASCADE) |
| `event`          | String   | Event type                    |
| `payload`        | JSON     | Event payload                 |
| `responseStatus` | Int      | HTTP status code              |
| `responseBody`   | String   | Response body                 |
| `attemptCount`   | Int      | Delivery attempts             |
| `maxAttempts`    | Int      | Max retries (default: 5)      |
| `nextRetryAt`    | DateTime | Next retry schedule           |
| `deliveredAt`    | DateTime | Successful delivery           |
| `failedAt`       | DateTime | Final failure                 |
| `failReason`     | String   | Error description             |

#### ApiKey

Service-level API key for programmatic access.

| Field        | Type     | Description                       |
| ------------ | -------- | --------------------------------- |
| `id`         | UUID     | Key identifier                    |
| `tenantId`   | UUID     | Owner tenant                      |
| `name`       | String   | Key display name                  |
| `keyHash`    | String   | Bcrypt-hashed key (unique)        |
| `keyPrefix`  | String   | First 12 chars for identification |
| `lastUsedAt` | DateTime | Last usage timestamp              |
| `expiresAt`  | DateTime | Expiration date                   |
| `revoked`    | Boolean  | Revocation flag                   |
| `revokedAt`  | DateTime | Revocation timestamp              |

### 4.6 Database Enums

```
TenantStatus:    ACTIVE | SUSPENDED | DEACTIVATED
UserStatus:      ACTIVE | INVITED | DISABLED
TemplateStatus:  DRAFT | PUBLISHED | ARCHIVED
EnvelopeStatus:  DRAFT | SENT | DELIVERED | IN_PROGRESS | COMPLETED | DECLINED | VOIDED | EXPIRED
RecipientStatus: PENDING | SENT | DELIVERED | COMPLETED | DECLINED | VOIDED
RecipientType:   SIGNER | APPROVER | CC | VIEWER
SignatureType:    DRAWN | TYPED | UPLOAD
RenderingMode:   PDF_OVERLAY

FieldType (14 types):
  SIGNATURE | INITIALS | DATE_SIGNED | FULL_NAME | EMAIL | COMPANY | TITLE
  TEXT | MULTILINE_TEXT | CHECKBOX | RADIO | DROPDOWN | NUMBER | READONLY

AuditAction (40 actions):
  USER_LOGIN | USER_LOGOUT | USER_INVITED | USER_CREATED | USER_UPDATED | USER_DISABLED
  TENANT_CREATED | TENANT_UPDATED
  TEMPLATE_CREATED | TEMPLATE_UPDATED | TEMPLATE_PUBLISHED | TEMPLATE_ARCHIVED | TEMPLATE_CLONED
  ENVELOPE_CREATED | ENVELOPE_SENT | ENVELOPE_VIEWED | ENVELOPE_SIGNED | ENVELOPE_COMPLETED
  ENVELOPE_DECLINED | ENVELOPE_VOIDED | ENVELOPE_EXPIRED | ENVELOPE_REMINDED
  DOCUMENT_UPLOADED | DOCUMENT_DOWNLOADED
  FIELD_VALUE_SUBMITTED
  SIGNING_SESSION_CREATED | SIGNING_SESSION_COMPLETED
  WEBHOOK_CREATED | WEBHOOK_DELETED | WEBHOOK_DELIVERED | WEBHOOK_FAILED
  API_KEY_CREATED | API_KEY_REVOKED

WebhookEvent:
  envelope.sent | envelope.viewed | envelope.completed | envelope.declined
  envelope.voided | envelope.expired
  recipient.completed | recipient.declined
```

---

## 5. Shared Package (@signdoc/shared)

The `packages/shared/` package exports TypeScript types, enums, interfaces, and constants used by both the backend and frontend. It must be compiled before either app can use it:

```bash
cd packages/shared && npx tsc   # Outputs to dist/
```

### 5.1 Exported Enums

All database enums listed in §4.6 are exported from `@signdoc/shared` for type-safe usage across both apps.

### 5.2 Shared Interfaces

```typescript
// Pagination
interface PaginationQuery {
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder: "asc" | "desc";
  search?: string;
}

interface PaginatedResponse<T> {
  data: T[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

// Error format
interface ApiErrorResponse {
  statusCode: number;
  message: string;
  error: string;
  correlationId?: string;
  timestamp: string;
}

// Field positioning
interface NormalizedCoordinates {
  normalizedX: number; // 0–1 relative to page width
  normalizedY: number;
  normalizedWidth: number;
  normalizedHeight: number;
}

interface FieldCoordinates extends NormalizedCoordinates {
  pageNumber: number;
  x: number; // absolute pixels at design time
  y: number;
  width: number;
  height: number;
}
```

### 5.3 Constants

| Constant                      | Value                 | Description                |
| ----------------------------- | --------------------- | -------------------------- |
| `MAX_FILE_SIZE_MB`            | 25                    | Maximum upload size        |
| `MAX_FILE_SIZE_BYTES`         | 26,214,400            | 25 MB in bytes             |
| `ALLOWED_PDF_MIME_TYPES`      | `['application/pdf']` | Accepted file types        |
| `SIGNER_TOKEN_PREFIX`         | `stkn_`               | Signer token prefix        |
| `API_KEY_PREFIX`              | `sdak_`               | API key prefix             |
| `DEFAULT_PAGE_LIMIT`          | 20                    | Default pagination limit   |
| `MAX_PAGE_LIMIT`              | 100                   | Maximum pagination limit   |
| `MAX_RECIPIENTS_PER_ENVELOPE` | 50                    | Recipient cap per envelope |
| `MAX_FIELDS_PER_PAGE`         | 200                   | Field cap per page         |

---

## 6. Backend API — Infrastructure Layer

### 6.1 Application Bootstrap (`main.ts`)

The NestJS application bootstraps with the following configuration:

| Setting             | Value             | Description                                                               |
| ------------------- | ----------------- | ------------------------------------------------------------------------- |
| **Port**            | 3001              | HTTP listening port                                                       |
| **Global Prefix**   | `/api`            | All routes prefixed with `/api`                                           |
| **Versioning**      | URI-based (`/v1`) | Routes resolve to `/api/v1/*`                                             |
| **Validation Pipe** | Global            | `whitelist: true`, `forbidNonWhitelisted: true`, implicit type conversion |
| **Helmet**          | Enabled           | XSS, clickjacking, MIME-sniffing protection                               |
| **CORS**            | Configurable      | Default origin: `http://localhost:5173`                                   |
| **Logger**          | Pino              | Structured JSON logging, pretty-print in dev                              |
| **Swagger**         | `/docs`           | OpenAPI docs with Bearer Auth + API Key schemes                           |

### 6.2 Global Guards (`app.module.ts`)

Three guards are applied globally via `APP_GUARD` in execution order:

1. **ThrottlerGuard** — Rate limits to 100 requests per 60 seconds per IP
2. **JwtAuthGuard** — Validates Bearer token signature and extracts user payload. Bypassed by `@Public()` decorator
3. **PermissionsGuard** — Checks `request.user.permissions` against `@RequirePermissions()` metadata. Returns true if no permissions required

### 6.3 Global Middleware

**CorrelationIdMiddleware** — Injected on all routes. Generates a UUID correlation ID per request and attaches it to response headers for distributed tracing.

### 6.4 Custom Decorators

| Decorator                       | Usage     | Description                                                   |
| ------------------------------- | --------- | ------------------------------------------------------------- |
| `@CurrentUser()`                | Parameter | Extracts authenticated user from `request.user` (JWT payload) |
| `@CurrentTenantId()`            | Parameter | Extracts `tenantId` from JWT or `X-Tenant-Id` header          |
| `@Public()`                     | Method    | Bypasses JWT authentication guard                             |
| `@Roles(...roles)`              | Method    | Restricts to specific role names (requires RolesGuard)        |
| `@RequirePermissions(...perms)` | Method    | Restricts to specific permission codes                        |
| `@SignerRoute()`                | Method    | Marks public signer access (bypasses JWT + tenant guards)     |

### 6.5 Guards

| Guard                | Trigger               | Behavior                                                              |
| -------------------- | --------------------- | --------------------------------------------------------------------- |
| **JwtAuthGuard**     | Global (APP_GUARD)    | Validates Bearer token, sets `request.user`. Skips `@Public()` routes |
| **PermissionsGuard** | Global (APP_GUARD)    | Checks user permissions array against required permissions            |
| **RolesGuard**       | Manual `@UseGuards()` | Checks user roles array against `@Roles()` metadata                   |
| **TenantGuard**      | Manual `@UseGuards()` | Ensures `request.user.tenantId` exists                                |

### 6.6 Global Exception Filter

All exceptions produce a standardized response:

```json
{
  "statusCode": 401,
  "message": "Invalid credentials",
  "error": "Unauthorized",
  "correlationId": "a1b2c3d4-...",
  "timestamp": "2026-03-25T12:00:00.000Z",
  "path": "/api/v1/auth/login"
}
```

In production, HTTP 500 errors never expose internal stack traces.

### 6.7 Pagination

All list endpoints accept and return a standard pagination format:

**Request Parameters**:

| Param       | Type   | Default     | Constraints          |
| ----------- | ------ | ----------- | -------------------- |
| `page`      | number | 1           | min: 1               |
| `limit`     | number | 20          | min: 1, max: 100     |
| `search`    | string | —           | Optional text search |
| `sortBy`    | string | `createdAt` | Field name           |
| `sortOrder` | string | `desc`      | `asc` or `desc`      |

**Response Format**:

```json
{
  "data": [...],
  "meta": {
    "total": 150,
    "page": 2,
    "limit": 20,
    "totalPages": 8
  }
}
```

### 6.8 Environment Configuration

**Required secrets** (validated at startup):

| Variable              | Description                     |
| --------------------- | ------------------------------- |
| `DATABASE_URL`        | PostgreSQL connection string    |
| `JWT_SECRET`          | Access token signing key        |
| `JWT_REFRESH_SECRET`  | Refresh token signing key       |
| `SIGNER_TOKEN_SECRET` | Public signer session token key |

**Optional variables**:

| Variable                  | Default               | Description                     |
| ------------------------- | --------------------- | ------------------------------- |
| `PORT`                    | 3001                  | HTTP port                       |
| `NODE_ENV`                | development           | Environment mode                |
| `API_PREFIX`              | /api                  | Route prefix                    |
| `CORS_ORIGINS`            | http://localhost:5173 | Allowed CORS origins            |
| `REDIS_HOST`              | localhost             | Redis hostname                  |
| `REDIS_PORT`              | 6379                  | Redis port                      |
| `JWT_EXPIRATION`          | 15m                   | Access token TTL                |
| `JWT_REFRESH_EXPIRATION`  | 7d                    | Refresh token TTL               |
| `SIGNER_TOKEN_EXPIRATION` | 72h                   | Signer session token TTL        |
| `STORAGE_DRIVER`          | local                 | File storage backend (local/s3) |
| `STORAGE_LOCAL_PATH`      | ./storage             | Local file storage path         |
| `LOG_LEVEL`               | info                  | Pino log level                  |

### 6.9 Health Check

| Endpoint                   | Auth                | Description                                                                                                 |
| -------------------------- | ------------------- | ----------------------------------------------------------------------------------------------------------- |
| `GET /api/v1/health`       | Public, no throttle | Returns `{ status: "ok", timestamp, service: "signdoc-api" }`                                               |
| `GET /api/v1/health/ready` | Public, no throttle | Verifies DB via `SELECT 1`. Returns `{ status: "ready"/"not_ready", database: "connected"/"disconnected" }` |

### 6.10 Prisma Service

The `PrismaService` extends `PrismaClient` and implements `OnModuleInit` / `OnModuleDestroy`:

- **`onModuleInit()`** — Calls `$connect()` to establish PostgreSQL connection
- **`onModuleDestroy()`** — Calls `$disconnect()` for clean shutdown
- Registered as a `@Global()` module — available to all feature modules without explicit import

---

## 7. Backend API — Feature Modules

All feature modules follow the **Module → Controller → Service → Prisma** pattern. Routes are prefixed with `/api/v1/`.

### 7.1 Auth Module

**Location**: `apps/backend/src/modules/auth/`
**Security Level**: CRITICAL

Handles user registration, login, JWT token generation, and refresh.

#### Endpoints

| Method | Route            | Auth   | Description                               |
| ------ | ---------------- | ------ | ----------------------------------------- |
| `POST` | `/auth/register` | Public | Create user + default tenant + admin role |
| `POST` | `/auth/login`    | Public | Validate credentials, return tokens       |
| `POST` | `/auth/refresh`  | Public | Issue new tokens from refresh token       |

#### Service Logic

**`register(dto: RegisterDto)`**

1. Check email uniqueness (case-insensitive)
2. Hash password with bcrypt (salt rounds: 12)
3. **Atomic transaction**:
   - Create User record
   - Create Tenant with default branding
   - Create system Admin role with full permissions
   - Create UserTenantMembership (isDefault: true)
   - Create AuditEvent (USER_CREATED)
4. Generate access + refresh token pair
5. Return user profile + tokens

**`login(dto: LoginDto)`**

1. Find user by email with default tenant membership + role + permissions
2. Verify bcrypt password hash
3. Check `user.status === 'ACTIVE'`
4. Extract permission codes from role
5. Create AuditEvent (USER_LOGIN)
6. Generate tokens with permissions embedded
7. Return user profile + tokens

**`refreshToken(refreshToken: string)`**

1. Verify refresh token signature (JWT_REFRESH_SECRET)
2. Load user + membership + role + permissions
3. Verify user is still active
4. Generate new token pair
5. Return tokens

#### Token Structure

**Access Token (JWT)**:

```typescript
{
  sub: string;           // User ID
  email: string;
  tenantId: string;
  role: string;
  permissions: string[]; // Permission codes
  iat: number;
  exp: number;           // Default: 15 minutes
}
```

**Refresh Token (JWT)**:

```typescript
{
  sub: string; // User ID
  tenantId: string;
  iat: number;
  exp: number; // Default: 7 days
}
```

#### DTOs

| DTO               | Fields                               | Validation                                                        |
| ----------------- | ------------------------------------ | ----------------------------------------------------------------- |
| `RegisterDto`     | email, password, firstName, lastName | `@IsEmail`, `@MinLength(8)`, `@MaxLength(128)`, `@MaxLength(100)` |
| `LoginDto`        | email, password                      | `@IsEmail`, `@IsString`                                           |
| `RefreshTokenDto` | refreshToken                         | `@IsString`                                                       |

---

### 7.2 Tenants Module

**Location**: `apps/backend/src/modules/tenants/`

Manages tenant profiles and white-label branding configuration.

#### Endpoints

| Method  | Route                       | Auth   | Description                   |
| ------- | --------------------------- | ------ | ----------------------------- |
| `GET`   | `/tenants`                  | Bearer | List all tenants (paginated)  |
| `GET`   | `/tenants/current`          | Bearer | Get current tenant details    |
| `PATCH` | `/tenants/current`          | Bearer | Update tenant name/slug       |
| `PATCH` | `/tenants/current/branding` | Bearer | Upsert branding configuration |

#### Service Logic

- **`findAll(query)`** — Paginated list with search on name/slug, includes branding relation
- **`findById(tenantId)`** — Single tenant with branding, throws `NotFoundException` if not found or soft-deleted
- **`update(tenantId, dto)`** — Update name and/or slug
- **`updateBranding(tenantId, dto)`** — Upsert `TenantBranding` record (create if missing, update if exists)

#### DTOs

| DTO                 | Fields                                                               | Validation                                                        |
| ------------------- | -------------------------------------------------------------------- | ----------------------------------------------------------------- |
| `UpdateTenantDto`   | name?, slug?                                                         | `@MaxLength(255)`, `@MaxLength(100)`                              |
| `UpdateBrandingDto` | logoUrl?, primaryColor?, secondaryColor?, companyName?, emailFooter? | `@IsUrl`, `@MaxLength(20)`, `@MaxLength(255)`, `@MaxLength(1000)` |

---

### 7.3 Users Module

**Location**: `apps/backend/src/modules/users/`

Manages users within a tenant context, including creation and invitation.

#### Endpoints

| Method  | Route           | Auth   | Description                   |
| ------- | --------------- | ------ | ----------------------------- |
| `GET`   | `/users`        | Bearer | List tenant users (paginated) |
| `GET`   | `/users/:id`    | Bearer | Get user details              |
| `POST`  | `/users`        | Bearer | Create user in tenant         |
| `PATCH` | `/users/:id`    | Bearer | Update user                   |
| `POST`  | `/users/invite` | Bearer | Invite user (status: INVITED) |

#### Service Logic

- **`findAll(tenantId, query)`** — Users with membership in tenant, search on email/name
- **`findById(tenantId, userId)`** — Verify user has membership in tenant
- **`create(tenantId, dto)`** — Check email uniqueness, hash password if provided (else status=INVITED), create User + UserTenantMembership in transaction
- **`update(tenantId, userId, dto)`** — Update firstName, lastName, status
- **`inviteUser(tenantId, dto)`** — Create with forced status=INVITED

#### DTOs

| DTO             | Fields                                        | Validation                                              |
| --------------- | --------------------------------------------- | ------------------------------------------------------- |
| `CreateUserDto` | email, firstName, lastName, roleId, password? | `@IsEmail`, `@MinLength(1)`, `@IsUUID`, `@MinLength(8)` |
| `UpdateUserDto` | firstName?, lastName?, status?                | `@MaxLength(100)`, `@IsIn(['ACTIVE', 'DISABLED'])`      |

---

### 7.4 Roles Module

**Location**: `apps/backend/src/modules/roles/`

RBAC role management with permission assignment.

#### Endpoints

| Method   | Route                    | Auth   | Description                    |
| -------- | ------------------------ | ------ | ------------------------------ |
| `GET`    | `/roles`                 | Bearer | List tenant roles              |
| `GET`    | `/roles/:id`             | Bearer | Get role with permissions      |
| `POST`   | `/roles`                 | Bearer | Create custom role             |
| `PATCH`  | `/roles/:id`             | Bearer | Update role name/description   |
| `DELETE` | `/roles/:id`             | Bearer | Delete role (not system roles) |
| `POST`   | `/roles/:id/permissions` | Bearer | Replace role permissions       |

#### Service Logic

- **`create(tenantId, dto)`** — Create new Role for tenant
- **`update(tenantId, roleId, dto)`** — Verify not `isSystem`, update name/description
- **`delete(tenantId, roleId)`** — Verify not `isSystem`, delete role
- **`assignPermissions(tenantId, roleId, dto)`** — In transaction: delete all existing RolePermission entries, create new ones

#### DTOs

| DTO                    | Fields              | Validation                           |
| ---------------------- | ------------------- | ------------------------------------ |
| `CreateRoleDto`        | name, description?  | `@MaxLength(100)`, `@MaxLength(500)` |
| `UpdateRoleDto`        | name?, description? | Same as above                        |
| `AssignPermissionsDto` | permissionIds[]     | `@IsArray`, `@IsUUID` each           |

---

### 7.5 API Keys Module

**Location**: `apps/backend/src/modules/api-keys/`
**Security Level**: CRITICAL

Service API key management with secure storage (bcrypt hashing).

#### Endpoints

| Method   | Route           | Auth   | Description             |
| -------- | --------------- | ------ | ----------------------- |
| `POST`   | `/api-keys`     | Bearer | Generate new API key    |
| `GET`    | `/api-keys`     | Bearer | List keys (prefix only) |
| `DELETE` | `/api-keys/:id` | Bearer | Revoke API key          |

#### Service Logic

**`create(tenantId, dto)`**:

1. Generate raw key: `sdak_${crypto.randomBytes(32).toString('hex')}`
2. Hash with bcrypt (salt: 12)
3. Extract 12-char prefix for identification
4. Store ApiKey record (name, keyHash, keyPrefix, expiresAt)
5. Log audit event (API_KEY_CREATED)
6. **Return raw key only once** — cannot be retrieved later

**`findAll(tenantId, query)`** — Paginated list showing prefix, never keyHash

**`revoke(tenantId, apiKeyId)`** — Set `revoked=true`, `revokedAt=now`, log audit event

**`validateKey(rawKey)`** (internal) — Extract prefix, find candidates by prefix + not revoked, bcrypt compare each, check expiration

#### DTOs

| DTO               | Fields           | Validation                         |
| ----------------- | ---------------- | ---------------------------------- |
| `CreateApiKeyDto` | name, expiresAt? | `@MaxLength(255)`, `@IsDateString` |

---

### 7.6 Templates Module

**Location**: `apps/backend/src/modules/templates/`

Document template management with versioning, publishing, and field configuration.

#### Endpoints

| Method  | Route                                       | Auth   | Description                 |
| ------- | ------------------------------------------- | ------ | --------------------------- |
| `POST`  | `/templates`                                | Bearer | Create template (v1)        |
| `GET`   | `/templates`                                | Bearer | List templates              |
| `GET`   | `/templates/:id`                            | Bearer | Get template + all versions |
| `PATCH` | `/templates/:id`                            | Bearer | Update name/description     |
| `POST`  | `/templates/:id/publish`                    | Bearer | Publish latest version      |
| `POST`  | `/templates/:id/archive`                    | Bearer | Archive template            |
| `POST`  | `/templates/:id/clone`                      | Bearer | Clone template (new v1)     |
| `GET`   | `/templates/:id/versions`                   | Bearer | List all versions           |
| `GET`   | `/templates/:id/versions/:versionId`        | Bearer | Get specific version        |
| `POST`  | `/templates/:id/versions/:versionId/fields` | Bearer | Add/update fields           |

#### Service Logic

**`create(tenantId, userId, dto)`** — In transaction: create Template + TemplateVersion (v1), link to documentAssetId

**`publish(tenantId, templateId, dto)`** — In transaction: unpublish all other versions, publish latest, update Template status=PUBLISHED

**`archive(tenantId, templateId)`** — Set status=ARCHIVED

**`clone(tenantId, templateId, userId)`** — Copy template + latest version + all fields to new template

**`addFieldsToVersion(tenantId, templateId, versionId, fields[])`** — Create TemplateField entries with positioning data

#### DTOs

| DTO                      | Fields                                                                                  | Validation                                                       |
| ------------------------ | --------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| `CreateTemplateDto`      | name, description?, documentAssetId                                                     | `@MaxLength(255)`, `@MaxLength(2000)`, `@IsUUID`                 |
| `UpdateTemplateDto`      | name?, description?                                                                     | Same lengths                                                     |
| `PublishTemplateDto`     | changeNote?                                                                             | `@MaxLength(500)`                                                |
| `CreateTemplateFieldDto` | pageNumber, fieldType, label?, recipientRole, required?, readOnly?, tabOrder?, options? | `@IsInt`, `@Min(1)`, `@IsIn([14 types])`, `@IsString`, `@IsJSON` |

---

### 7.7 Document Assets Module

**Location**: `apps/backend/src/modules/document-assets/`

PDF upload and processing with page extraction.

#### Endpoints

| Method | Route                     | Auth   | Description                       |
| ------ | ------------------------- | ------ | --------------------------------- |
| `POST` | `/document-assets/upload` | Bearer | Upload PDF, extract page metadata |
| `GET`  | `/document-assets`        | Bearer | List assets                       |
| `GET`  | `/document-assets/:id`    | Bearer | Get asset details                 |

#### Service Logic

**`upload(tenantId, userId, file)`**:

1. Compute SHA-256 checksum of file buffer
2. Load PDF with `pdf-lib`, extract page count + page dimensions
3. Save file to storage: `${tenantId}/documents/${timestamp}-${originalname}`
4. Create DocumentAsset record
5. Log audit event (DOCUMENT_UPLOADED)

**Constraints**: PDF only (`application/pdf`), max 25 MB

---

### 7.8 Envelopes Module

**Location**: `apps/backend/src/modules/envelopes/`
**Security Level**: CRITICAL

Orchestrates the document signing workflow with state machine transitions.

#### State Machine

```
DRAFT ──────→ SENT ──────→ DELIVERED ──────→ IN_PROGRESS ──────→ COMPLETED
  │             │              │                  │
  └─→ VOIDED   └─→ VOIDED    └─→ VOIDED         ├─→ DECLINED
                └─→ EXPIRED   └─→ EXPIRED        ├─→ VOIDED
                                                  └─→ EXPIRED
```

**Terminal states** (no further transitions): COMPLETED, DECLINED, VOIDED, EXPIRED

#### Endpoints

| Method | Route                     | Auth   | Description                          |
| ------ | ------------------------- | ------ | ------------------------------------ |
| `POST` | `/envelopes`              | Bearer | Create envelope (DRAFT)              |
| `GET`  | `/envelopes`              | Bearer | List envelopes                       |
| `GET`  | `/envelopes/:id`          | Bearer | Get envelope + recipients + docs     |
| `POST` | `/envelopes/:id/send`     | Bearer | Send to recipients (generate tokens) |
| `POST` | `/envelopes/:id/void`     | Bearer | Cancel envelope                      |
| `POST` | `/envelopes/:id/remind`   | Bearer | Send reminders to pending recipients |
| `POST` | `/envelopes/:id/complete` | Bearer | Mark completed                       |
| `GET`  | `/envelopes/:id/timeline` | Bearer | Get audit events for envelope        |

#### Service Logic

**`create(tenantId, userId, dto)`** — In transaction: create Envelope (DRAFT) + EnvelopeRecipient entries with routing order

**`send(tenantId, envelopeId)`**:

1. Verify status is DRAFT
2. Validate at least one recipient exists
3. For each recipient: generate random access token (32 bytes hex), set token expiry (default 72h), update status to SENT
4. Update envelope: status=SENT, sentAt=now
5. Log audit event (ENVELOPE_SENT)

**`void(tenantId, envelopeId, dto)`** — Verify transition allowed, set VOIDED + reason, void all non-terminal recipients

**`remind(tenantId, envelopeId)`** — Find pending recipients, create notification logs for each

**`getTimeline(tenantId, envelopeId)`** — Fetch all AuditEvents with resourceType=envelope, resourceId=envelopeId, sorted chronologically

#### DTOs

| DTO                 | Fields                                                    | Validation                                                             |
| ------------------- | --------------------------------------------------------- | ---------------------------------------------------------------------- |
| `CreateEnvelopeDto` | templateId?, subject, message?, recipients[], expiresAt?  | `@IsUUID`, `@MaxLength(500)`, `@MaxLength(5000)`, `@IsDateString`      |
| `RecipientDto`      | email, name, recipientType?, recipientRole, routingOrder? | `@IsEmail`, `@MaxLength(255)`, `@IsIn([4 types])`, `@IsInt`, `@Min(1)` |
| `VoidEnvelopeDto`   | reason                                                    | `@MaxLength(1000)`                                                     |

---

### 7.9 Recipients Module

**Location**: `apps/backend/src/modules/recipients/`

Read-only recipient management scoped to envelopes.

#### Endpoints

| Method | Route                              | Auth   | Description                                                  |
| ------ | ---------------------------------- | ------ | ------------------------------------------------------------ |
| `GET`  | `/recipients/envelope/:envelopeId` | Bearer | Get all recipients for an envelope (ordered by routingOrder) |
| `GET`  | `/recipients/:id`                  | Bearer | Get recipient with envelope details                          |

#### Service Logic

- **`findByEnvelope(tenantId, envelopeId)`** — Verify envelope belongs to tenant, return recipients ordered by `routingOrder`
- **`findById(tenantId, recipientId)`** — Return recipient with envelope summary
- **`updateStatus(tenantId, recipientId, status)`** — Update recipient status, set `completedAt` or `declinedAt` timestamps

---

### 7.10 Signing Module

**Location**: `apps/backend/src/modules/signing/`
**Security Level**: CRITICAL

Public signing interface — no JWT authentication required. Uses token-based access for external signers.

#### Endpoints

| Method | Route                                         | Auth             | Description                           |
| ------ | --------------------------------------------- | ---------------- | ------------------------------------- |
| `GET`  | `/signing/session/:token`                     | `@SignerRoute()` | Retrieve signing session details      |
| `POST` | `/signing/session/:token/start`               | `@SignerRoute()` | Start signing session (capture IP/UA) |
| `POST` | `/signing/session/:token/:sessionId/fields`   | `@SignerRoute()` | Submit field values                   |
| `POST` | `/signing/session/:token/:sessionId/complete` | `@SignerRoute()` | Complete signing session              |

#### Service Logic

**`validateSignerToken(token)`** — Validates `EnvelopeRecipient.accessToken`, checks expiry, verifies status is not COMPLETED/DECLINED/VOIDED

**`getSigningSession(token)`** — Returns recipient + envelope + filtered template fields for recipient's role. Sets `viewedAt` on first access.

**`startSession(token, ipAddress, userAgent)`**:

1. Create `SigningSession` record
2. Update envelope status to `IN_PROGRESS` if currently SENT/DELIVERED
3. Log audit event (SIGNING_SESSION_CREATED)

**`submitFieldValues(token, sessionId, dto)`**:

1. Create `FieldValue` entries for each submitted field
2. If signature data provided, create `SignatureArtifact` with base64 image
3. Log audit event (FIELD_VALUE_SUBMITTED)

**`completeSession(token, sessionId)`** (transaction):

1. Mark session as `completedAt`
2. Update recipient status to COMPLETED + timestamp
3. Check if **all** recipients have completed
4. If yes, mark envelope as COMPLETED
5. Log audit event (SIGNING_SESSION_COMPLETED)

#### DTOs

| DTO                    | Fields                                         | Description                                               |
| ---------------------- | ---------------------------------------------- | --------------------------------------------------------- |
| `SubmitFieldValuesDto` | values: `[{ fieldId, value, signatureData? }]` | Array of field submissions with optional base64 signature |
| `CompleteSigningDto`   | confirmed?                                     | Optional confirmation flag                                |

---

### 7.11 Webhooks Module

**Location**: `apps/backend/src/modules/webhooks/`
**Security Level**: HIGH

Event-driven webhook delivery with HMAC-SHA256 signing and retry logic.

#### Endpoints

| Method   | Route                                        | Auth   | Description                      |
| -------- | -------------------------------------------- | ------ | -------------------------------- |
| `POST`   | `/webhooks`                                  | Bearer | Create webhook subscription      |
| `GET`    | `/webhooks`                                  | Bearer | List webhooks                    |
| `GET`    | `/webhooks/:id`                              | Bearer | Get webhook + last 10 deliveries |
| `PATCH`  | `/webhooks/:id`                              | Bearer | Update webhook configuration     |
| `DELETE` | `/webhooks/:id`                              | Bearer | Soft-delete webhook              |
| `POST`   | `/webhooks/:id/deliveries/:deliveryId/retry` | Bearer | Retry failed delivery            |

#### Service Logic

**`create(tenantId, dto)`** — Generate 32-byte hex secret for HMAC signing, create subscription, log audit

**`dispatch(tenantId, event, payload)`** — Find active subscriptions matching event, create WebhookDelivery records, async HTTP POST delivery

**`deliverWebhook(subscription, delivery, payload)`**:

1. Create HMAC-SHA256 signature: `HMAC-SHA256(secret, "${timestamp}.${jsonBody}")`
2. Send HTTP POST with headers:
   - `X-Webhook-Signature: t=${timestamp},v1=${signature}`
   - `X-Webhook-Id: ${deliveryId}`
   - `Content-Type: application/json`
3. Timeout: 10 seconds
4. Update delivery with response status/body or failure reason

**`retryDelivery(tenantId, deliveryId)`** — Check max attempts (5), increment counter, re-deliver

#### DTOs

| DTO                | Fields                               | Validation                              |
| ------------------ | ------------------------------------ | --------------------------------------- |
| `CreateWebhookDto` | url, events[], description?          | `@IsUrl`, `@IsArray`, `@MaxLength(500)` |
| `UpdateWebhookDto` | url?, events?, active?, description? | Same validation                         |

---

### 7.12 Audit Module

**Location**: `apps/backend/src/modules/audit/`

Global, immutable audit event logging. Registered as `@Global()` module — used by all other modules.

#### Endpoints

| Method | Route    | Auth   | Description                                 |
| ------ | -------- | ------ | ------------------------------------------- |
| `GET`  | `/audit` | Bearer | List audit events with filters + pagination |

**Query Filters**: `action`, `resourceType`, `resourceId`, `startDate`, `endDate`

#### Service Logic

**`create(event)`** — Creates immutable `AuditEvent` with tenantId, userId, action, resourceType, resourceId, metadata (JSON), ipAddress, userAgent, correlationId

**`findAll(tenantId, query)`** — Dynamic WHERE clause with all filter combinations, ordered by `createdAt DESC`

#### Audit Actions (40 types)

| Category     | Actions                                                                                                                                                        |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **User**     | USER_LOGIN, USER_LOGOUT, USER_INVITED, USER_CREATED, USER_UPDATED, USER_DISABLED                                                                               |
| **Tenant**   | TENANT_CREATED, TENANT_UPDATED                                                                                                                                 |
| **Template** | TEMPLATE_CREATED, TEMPLATE_UPDATED, TEMPLATE_PUBLISHED, TEMPLATE_ARCHIVED, TEMPLATE_CLONED                                                                     |
| **Envelope** | ENVELOPE_CREATED, ENVELOPE_SENT, ENVELOPE_VIEWED, ENVELOPE_SIGNED, ENVELOPE_COMPLETED, ENVELOPE_DECLINED, ENVELOPE_VOIDED, ENVELOPE_EXPIRED, ENVELOPE_REMINDED |
| **Document** | DOCUMENT_UPLOADED, DOCUMENT_DOWNLOADED                                                                                                                         |
| **Signing**  | FIELD_VALUE_SUBMITTED, SIGNING_SESSION_CREATED, SIGNING_SESSION_COMPLETED                                                                                      |
| **Webhook**  | WEBHOOK_CREATED, WEBHOOK_DELETED, WEBHOOK_DELIVERED, WEBHOOK_FAILED                                                                                            |
| **API Key**  | API_KEY_CREATED, API_KEY_REVOKED                                                                                                                               |

---

### 7.13 Notifications Module

**Location**: `apps/backend/src/modules/notifications/`

Email notification logging (placeholder for email provider integration).

#### Endpoints

| Method | Route                 | Auth   | Description            |
| ------ | --------------------- | ------ | ---------------------- |
| `GET`  | `/notifications/logs` | Bearer | List notification logs |

#### Service Logic

- **`sendEnvelopeNotification(tenantId, email, type, subject, metadata)`** — Logs notification to DB (actual email sending not yet implemented)
- **`sendReminder(tenantId, email, subject, metadata)`** — Wrapper with type=`reminder`
- **`logNotification(...)`** — Creates `NotificationLog` with status=`pending`

> **Note**: Email delivery via SendGrid/SES is planned but not yet implemented. The module currently functions as a notification log store.

---

### 7.14 Reports Module

**Location**: `apps/backend/src/modules/reports/`

Analytics endpoints for envelope statistics, signing activity, and template usage.

#### Endpoints

| Method | Route                       | Auth   | Query Params         | Description                       |
| ------ | --------------------------- | ------ | -------------------- | --------------------------------- |
| `GET`  | `/reports/envelope-stats`   | Bearer | —                    | Total envelopes + count by status |
| `GET`  | `/reports/signing-activity` | Bearer | `days` (default: 30) | Signing events over time          |
| `GET`  | `/reports/template-usage`   | Bearer | —                    | Templates with envelope count     |

#### Response Formats

**Envelope Stats**:

```json
{
  "total": 120,
  "byStatus": {
    "DRAFT": 5,
    "SENT": 8,
    "DELIVERED": 12,
    "IN_PROGRESS": 15,
    "COMPLETED": 65,
    "DECLINED": 5,
    "VOIDED": 7,
    "EXPIRED": 3
  }
}
```

**Signing Activity** (audit events for past N days):

```json
[
  { "action": "ENVELOPE_COMPLETED", "createdAt": "2026-03-24T..." },
  { "action": "ENVELOPE_SENT", "createdAt": "2026-03-23T..." }
]
```

**Template Usage**:

```json
[
  {
    "id": "uuid",
    "name": "NDA Template",
    "status": "PUBLISHED",
    "envelopeCount": 42
  },
  {
    "id": "uuid",
    "name": "Sales Contract",
    "status": "DRAFT",
    "envelopeCount": 0
  }
]
```

---

### 7.15 Storage Module

**Location**: `apps/backend/src/modules/storage/`

File storage abstraction supporting local filesystem and S3 backends. Configured via `STORAGE_DRIVER` environment variable.

> **Note**: This module provides the storage layer used by Document Assets for file persistence. The driver is selected at startup based on environment configuration (`local` or `s3`).

---

## 8. Frontend SPA — Architecture

### 8.1 Application Shell

The React SPA is built with Vite and structured around:

| Component        | Technology            | Description                                |
| ---------------- | --------------------- | ------------------------------------------ |
| **Routing**      | React Router v6       | Declarative routes with nested layouts     |
| **Server State** | TanStack Query v5     | Async data fetching, caching, invalidation |
| **Auth State**   | React Context         | JWT token management, user profile         |
| **Forms**        | React Hook Form + Zod | Form state management + schema validation  |
| **Styling**      | Tailwind CSS 3.4      | Utility-first CSS classes                  |
| **Icons**        | lucide-react          | 344+ SVG icons                             |
| **HTTP**         | Axios 1.6.7           | API client with interceptors               |
| **PDF**          | pdfjs-dist 4.0        | Client-side PDF rendering                  |

### 8.2 Auth Context (`contexts/AuthContext.tsx`)

**State**:

```typescript
interface AuthUser {
  userId: string;
  email: string;
  firstName: string;
  lastName: string;
  tenantId: string;
  role: string;
  permissions: string[];
}

interface AuthState {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
}
```

**Methods**:

- `login(email, password)` — POST `/auth/login`, stores tokens + user in localStorage
- `register(data)` — POST `/auth/register`
- `logout()` — Clears localStorage, resets state
- `hasPermission(code)` — Checks permission array

**Token Management**:

- Tokens stored in `localStorage` (accessToken, refreshToken)
- Auto-refresh scheduled at `(expiresIn - 60) * 1000` ms before expiry (minimum 10 seconds)
- 401 responses trigger automatic logout + redirect to `/login`

### 8.3 API Client (`lib/api.ts`)

Centralized Axios instance:

```typescript
const api = axios.create({
  baseURL: "/api/v1",
});

// Request interceptor: injects Authorization + X-Tenant-Id headers
// Response interceptor: 401 → clear tokens → redirect to /login
```

**Exported API Namespaces**:

| Namespace           | Methods                                                                                      |
| ------------------- | -------------------------------------------------------------------------------------------- |
| `authApi`           | login, register, refresh                                                                     |
| `tenantsApi`        | getCurrent, update, updateBranding                                                           |
| `usersApi`          | list, create, update                                                                         |
| `rolesApi`          | list, create, update, delete, assignPermissions                                              |
| `templatesApi`      | list, create, update, getById, publish, archive, clone, getVersions, getFields, updateFields |
| `documentAssetsApi` | upload (multipart), list, getById                                                            |
| `envelopesApi`      | list, create, getById, send, void, remind, getTimeline, downloadFinal                        |
| `signingApi`        | validateToken, getSession, startSession, submitFields, complete                              |
| `auditApi`          | list                                                                                         |
| `webhooksApi`       | list, create, update, delete                                                                 |
| `apiKeysApi`        | list, create, revoke                                                                         |
| `reportsApi`        | envelopeStats, signingActivity, templateUsage                                                |

### 8.4 Route Guards

**`<ProtectedRoute>`** — Wraps protected routes. If `!isAuthenticated`, redirects to `/login` preserving the current location for post-login redirect.

**`<PermissionRoute permission="code">`** — Checks specific permission code via `hasPermission()`. If missing, redirects to `/` (dashboard).

### 8.5 Layout (`DashboardLayout.tsx`)

**Sidebar Navigation**:

- Collapsible left sidebar (w-64 → w-16 on toggle)
- Navigation items filtered by user permissions
- Active route highlighting with lucide-react icons
- Mobile: hamburger menu with full-screen overlay
- User avatar + logout button at bottom

**Top Bar**:

- Mobile menu toggle
- User email display
- Logout action

**Main Content**: `<Outlet>` for nested route rendering on gray background (`bg-gray-50`)

### 8.6 UI Components (`components/ui/`)

| Component                         | Description                                                                                |
| --------------------------------- | ------------------------------------------------------------------------------------------ |
| `Button`                          | Variants: primary/secondary/danger/ghost/outline. Sizes: sm/md/lg. Loading spinner support |
| `Input`                           | ForwardRef with label, error display, Tailwind focus states                                |
| `Card`, `CardHeader`, `CardTitle` | Content container with borders/shadows                                                     |
| `Table`                           | Generic with column definitions, per-row rendering, sortable headers, click handlers       |
| `Badge`                           | Status badges with color variants by status type                                           |
| `Modal`                           | Dialog overlay with close behavior                                                         |
| `Select`                          | Dropdown selector                                                                          |
| `Pagination`                      | Page navigation controls                                                                   |
| `Spinner`, `PageSpinner`          | Loading indicators                                                                         |
| `Toast`, `ToastProvider`          | Toast notification system                                                                  |
| `EmptyState`                      | Icon + title + description + CTA for empty states                                          |

### 8.7 Custom Hooks

| Hook                            | Signature                       | Description                                                                                      |
| ------------------------------- | ------------------------------- | ------------------------------------------------------------------------------------------------ |
| `useAuth()`                     | `() → AuthContext`              | Returns auth context (throws if outside provider)                                                |
| `usePagination(defaults?)`      | `(defaults?) → PaginationState` | Page, limit, sort state management. Defaults: page=1, limit=20, sortBy=createdAt, sortOrder=desc |
| `useDebounce<T>(value, delay?)` | `(T, number) → T`               | Debounced value with 300ms default delay                                                         |

---

## 9. Frontend SPA — Pages & Features

### 9.1 Route Table

#### Public Routes

| Path           | Component    | Description                           |
| -------------- | ------------ | ------------------------------------- |
| `/login`       | LoginPage    | Email/password login form             |
| `/register`    | RegisterPage | New user registration                 |
| `/sign/:token` | SignerPage   | Public document signing (token-based) |

#### Protected Routes (require authentication)

| Path                  | Component          | Description                               |
| --------------------- | ------------------ | ----------------------------------------- |
| `/`                   | DashboardHome      | Dashboard with stats and recent envelopes |
| `/templates`          | TemplateListPage   | Template list with search/filter          |
| `/templates/new`      | TemplateCreatePage | Create new template                       |
| `/templates/:id/edit` | TemplateEditPage   | Edit template fields                      |
| `/templates/:id`      | TemplateDetailPage | Template detail + versions                |
| `/envelopes`          | EnvelopeListPage   | Envelope list with status filter          |
| `/envelopes/new`      | EnvelopeCreatePage | Create and send envelope                  |
| `/envelopes/:id`      | EnvelopeDetailPage | Envelope detail + timeline                |
| `/users`              | UserListPage       | Tenant user management                    |
| `/roles`              | RoleListPage       | RBAC role management                      |
| `/audit`              | AuditPage          | Audit log viewer                          |
| `/reports`            | ReportsPage        | Analytics dashboard                       |
| `/settings`           | SettingsPage       | Tenant settings                           |
| `/settings/branding`  | BrandingPage       | White-label branding config               |
| `/webhooks`           | WebhookListPage    | Webhook management                        |
| `/api-keys`           | ApiKeyListPage     | API key management                        |

### 9.2 Page Details

#### Authentication Pages

**LoginPage** — Email/password form with Zod validation. Displays error messages on failed login. Link to register page.

**RegisterPage** — Full registration form: email, first name, last name, password + password confirmation. Redirects to dashboard on success.

#### Dashboard

**DashboardHome** — 4 stat cards (total envelopes, pending, completed, template count) with data from `/reports/envelope-stats`. Recent envelopes table (limit 5) from `/envelopes`.

#### Template Management

**TemplateListPage** — Searchable, filterable table of templates. Debounced search input, status filter dropdown (DRAFT/PUBLISHED/ARCHIVED), paginated results, "New Template" button.

**TemplateCreatePage** — Form with name, description, and document upload. Uploads PDF via `/document-assets/upload`, then creates template.

**TemplateEditPage** — Template field editor. Allows positioning fields (signature, text, checkbox, etc.) on PDF pages. Supports drag-and-drop field placement with normalized coordinates.

**TemplateDetailPage** — Shows template metadata, version history, field definitions. Action buttons: Publish, Archive, Clone.

#### Envelope Management

**EnvelopeListPage** — Searchable table with 8-status filter dropdown. Shows subject, recipient count, status badge, timestamps.

**EnvelopeCreatePage** — Multi-step form: select template, add recipients (email, name, role, routing order), set subject/message, set expiry date, send.

**EnvelopeDetailPage** — Envelope summary with recipient status table, document list, and audit timeline. Action buttons: Remind, Void, Download.

#### Public Signing

**SignerPage** — Full-screen signing experience for external signers. Validates token on load, renders PDF via pdfjs-dist, overlays form fields at normalized positions. Supports signature drawing (canvas), typed signatures, text input, checkboxes, dates. Field validation before completion. Tracks IP and user agent.

#### Administration

**UserListPage** — Tenant user list with create/edit modals. Assign roles, set status (ACTIVE/DISABLED). Shows email verification and last login.

**RoleListPage** — Role CRUD with permission assignment. Checkbox matrix for 33 permissions across 11 modules. System roles shown as read-only.

**AuditPage** — Audit log viewer with action type filter, date range, pagination. Shows action, user, resource, timestamp, IP address.

**SettingsPage** — Tenant name and slug display/edit.

**BrandingPage** — Logo URL, primary/secondary colors (color picker), company name, email footer. Preview panel.

#### Integrations

**WebhookListPage** — Webhook subscription management. Create with URL + event selection. Toggle active/inactive. View last 10 deliveries with status. Retry failed deliveries.

**ApiKeyListPage** — Create API keys (name + optional expiry). Shows prefix + masked key. Revoke action. Raw key shown only once at creation.

#### Reports

**ReportsPage** — Three analytics sections: envelope statistics (total + by status), signing activity timeline (past N days), template usage ranking (envelope count per template).

---

## 10. Authentication & Authorization Flow

### 10.1 Registration Flow

```
User → POST /auth/register { email, password, firstName, lastName }
  │
  ├─ Validate email uniqueness
  ├─ Hash password (bcrypt, salt: 12)
  ├─ BEGIN TRANSACTION
  │   ├─ Create User (status: ACTIVE)
  │   ├─ Create Tenant (status: ACTIVE)
  │   ├─ Create TenantBranding (defaults)
  │   ├─ Create Role "Admin" (isSystem: true, all 33 permissions)
  │   ├─ Create UserTenantMembership (isDefault: true)
  │   └─ Create AuditEvent (USER_CREATED)
  │  COMMIT
  │
  ├─ Generate JWT Access Token (15min)
  ├─ Generate JWT Refresh Token (7d)
  └─ Return { user, tokens: { accessToken, refreshToken, expiresIn } }
```

### 10.2 Login Flow

```
User → POST /auth/login { email, password }
  │
  ├─ Find user + default tenant membership + role + permissions
  ├─ Verify bcrypt password
  ├─ Check user.status === ACTIVE
  ├─ Extract permission codes from role
  ├─ Create AuditEvent (USER_LOGIN)
  ├─ Generate tokens with permissions array
  └─ Return { user, tokens }
```

### 10.3 Request Authentication Flow

```
Client Request → JwtAuthGuard
  │
  ├─ Check @Public() metadata → SKIP if public
  ├─ Extract Bearer token from Authorization header
  ├─ Verify JWT signature (JWT_SECRET)
  ├─ Extract payload: { sub, email, tenantId, role, permissions }
  ├─ Set request.user = { id: sub, email, tenantId, role, roles: [role], permissions }
  │
  └─ PermissionsGuard
      ├─ Check @RequirePermissions() metadata
      ├─ If no permissions required → ALLOW
      ├─ Check request.user.permissions includes all required codes
      └─ ALLOW or throw ForbiddenException
```

### 10.4 Token Refresh Flow

```
Client → POST /auth/refresh { refreshToken }
  │
  ├─ Verify refresh token (JWT_REFRESH_SECRET)
  ├─ Load user + membership + role + permissions
  ├─ Verify user.status === ACTIVE
  ├─ Generate new token pair
  └─ Return { accessToken, refreshToken, expiresIn }
```

### 10.5 Frontend Token Management

```
Login Success → Store tokens in localStorage
  │
  ├─ Schedule auto-refresh: setTimeout at (expiresIn - 60s)
  │   └─ POST /auth/refresh → Update stored tokens → Reschedule
  │
  ├─ API Request Interceptor:
  │   └─ Inject Authorization: Bearer <accessToken>
  │   └─ Inject X-Tenant-Id: <tenantId>
  │
  └─ API Response Interceptor:
      └─ On 401 → Clear localStorage → Redirect to /login
```

---

## 11. Document Signing Workflow

### 11.1 End-to-End Signing Flow

```
1. PREPARATION
   ├─ Upload PDF → POST /document-assets/upload
   ├─ Create Template → POST /templates { name, documentAssetId }
   ├─ Add Fields → POST /templates/:id/versions/:vid/fields
   └─ Publish Template → POST /templates/:id/publish

2. SENDING
   ├─ Create Envelope → POST /envelopes { templateId, subject, recipients[] }
   │   Status: DRAFT
   └─ Send Envelope → POST /envelopes/:id/send
       ├─ Generate access tokens per recipient (32 bytes hex, 72h expiry)
       ├─ Update recipient statuses to SENT
       └─ Status: SENT

3. SIGNING (per recipient, public token-based)
   ├─ Access: GET /signing/session/:token
   │   ├─ Validate token + check expiry
   │   ├─ Return envelope + fields filtered by recipientRole
   │   └─ Set viewedAt on first access
   │
   ├─ Start: POST /signing/session/:token/start
   │   ├─ Create SigningSession (capture IP, User-Agent)
   │   └─ Envelope Status: IN_PROGRESS
   │
   ├─ Fill: POST /signing/session/:token/:sid/fields
   │   ├─ Create FieldValue entries
   │   └─ Create SignatureArtifact if signature field
   │
   └─ Complete: POST /signing/session/:token/:sid/complete
       ├─ Mark session completed
       ├─ Update recipient status to COMPLETED
       ├─ Check if ALL recipients completed
       └─ If yes → Envelope Status: COMPLETED

4. POST-SIGNING
   ├─ Webhook dispatch: envelope.completed → subscribed endpoints
   ├─ Audit trail: full immutable log of all events
   └─ Download: final signed document
```

### 11.2 Recipient Status Lifecycle

```
PENDING → SENT (envelope sent) → DELIVERED → COMPLETED (signed)
                                            → DECLINED (refused)
                                            → VOIDED (cancelled by sender)
```

### 11.3 Envelope Status Transitions

| From        | To          | Trigger                          |
| ----------- | ----------- | -------------------------------- |
| DRAFT       | SENT        | `POST /envelopes/:id/send`       |
| SENT        | DELIVERED   | Recipient opens signing URL      |
| SENT        | VOIDED      | `POST /envelopes/:id/void`       |
| SENT        | EXPIRED     | Past `expiresAt` deadline        |
| DELIVERED   | IN_PROGRESS | Recipient starts signing session |
| DELIVERED   | VOIDED      | Sender cancels                   |
| DELIVERED   | EXPIRED     | Past deadline                    |
| IN_PROGRESS | COMPLETED   | All recipients complete          |
| IN_PROGRESS | DECLINED    | Recipient declines               |
| IN_PROGRESS | VOIDED      | Sender cancels                   |
| IN_PROGRESS | EXPIRED     | Past deadline                    |

---

## 12. Webhook Event System

### 12.1 Event Types

| Event                 | Trigger                                |
| --------------------- | -------------------------------------- |
| `envelope.sent`       | Envelope sent to recipients            |
| `envelope.viewed`     | Recipient opens signing URL            |
| `envelope.completed`  | All recipients finish signing          |
| `envelope.declined`   | Recipient declines to sign             |
| `envelope.voided`     | Sender cancels the envelope            |
| `envelope.expired`    | Envelope passes expiration date        |
| `recipient.completed` | Individual recipient completes signing |
| `recipient.declined`  | Individual recipient declines          |

### 12.2 Delivery Mechanism

1. **Subscription**: Tenant creates webhook subscription with URL + selected events
2. **Secret**: 32-byte hex secret auto-generated for HMAC signing
3. **Dispatch**: When matching event occurs, `WebhookService.dispatch()` is called
4. **Signature**: HMAC-SHA256 computed as: `HMAC-SHA256(secret, "${timestamp}.${jsonBody}")`
5. **Delivery**: HTTP POST with headers:
   - `Content-Type: application/json`
   - `X-Webhook-Signature: t=${timestamp},v1=${hmacSignature}`
   - `X-Webhook-Id: ${deliveryId}`
6. **Timeout**: 10 seconds per delivery attempt
7. **Retry**: Up to 5 attempts for failed deliveries (manual retry via API)

### 12.3 Verification (Consumer Side)

```javascript
// Verify webhook signature
const signature = req.headers["x-webhook-signature"];
const [tPart, v1Part] = signature.split(",");
const timestamp = tPart.split("=")[1];
const expectedSig = v1Part.split("=")[1];

const payload = `${timestamp}.${JSON.stringify(req.body)}`;
const computedSig = crypto
  .createHmac("sha256", webhookSecret)
  .update(payload)
  .digest("hex");

const isValid = crypto.timingSafeEqual(
  Buffer.from(expectedSig),
  Buffer.from(computedSig),
);
```

---

## 13. Infrastructure & Deployment

### 13.1 Docker Compose Services

| Service    | Image                       | Port | Purpose               |
| ---------- | --------------------------- | ---- | --------------------- |
| `postgres` | postgres:16-alpine          | 5432 | Primary database      |
| `redis`    | redis:7-alpine              | 6379 | Cache + rate limiting |
| `backend`  | Custom (Dockerfile.backend) | 3001 | NestJS API            |
| `web`      | Custom (Dockerfile.web)     | 80   | React SPA + Nginx     |

**Volumes**: `pgdata` (PostgreSQL persistence), `backend_storage` (uploaded files)

**Health Checks**: Both postgres (`pg_isready`) and redis (`redis-cli ping`) have health checks; backend depends on both being healthy.

### 13.2 Backend Dockerfile (Multi-Stage)

| Stage      | Base           | Purpose                                |
| ---------- | -------------- | -------------------------------------- |
| 1. base    | node:20-alpine | Base Node.js image                     |
| 2. deps    | base           | Install dependencies (npm ci)          |
| 3. builder | deps           | Generate Prisma client, compile NestJS |
| 4. runner  | base           | Production runtime                     |

**Security**: Runs as non-root user `nestjs` (UID 1001).

**Output**: `node dist/src/main.js` on port 3001.

### 13.3 Frontend Dockerfile (Multi-Stage)

| Stage      | Base           | Purpose               |
| ---------- | -------------- | --------------------- |
| 1. base    | node:20-alpine | Base Node.js image    |
| 2. deps    | base           | Install dependencies  |
| 3. builder | deps           | Vite production build |
| 4. runner  | nginx:alpine   | Serve static files    |

**Output**: Static files served by Nginx on port 80.

### 13.4 Nginx Configuration

```nginx
server {
  listen 80;
  root /usr/share/nginx/html;
  index index.html;

  # SPA routing fallback
  location / {
    try_files $uri $uri/ /index.html;
  }

  # API reverse proxy
  location /api {
    proxy_pass http://backend:3001;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection 'upgrade';
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
  }
}
```

### 13.5 GitHub Actions CI Pipeline

**Backend Job** (ubuntu-latest):

1. Start PostgreSQL 16 service container
2. Checkout code + setup Node 20
3. `npm ci` (cached)
4. `npm run db:generate` (Prisma client)
5. `npm run backend:typecheck`
6. `npm run backend:lint`
7. `npm run backend:test` (Jest: 8 suites, 32 tests)

**Frontend Job** (ubuntu-latest):

1. Checkout + setup Node 20
2. `npm ci` (cached)
3. `npm run web:typecheck`
4. `npm run web:lint`
5. `npm run web:test` (Vitest)
6. `npm run web:build`

### 13.6 Development Setup

```bash
# Prerequisites: Node 20+
source ~/.nvm/nvm.sh && nvm use 20

# Install dependencies
npm install                         # Root workspace

# Build shared package (required first)
cd packages/shared && npx tsc

# Database
cd apps/backend
npx prisma generate                 # Generate Prisma client
npx prisma migrate dev              # Apply migrations
npx ts-node prisma/seed.ts          # Seed development data

# Start backend
cd apps/backend
npx nest start --watch              # Dev mode on :3001

# Start frontend (separate terminal)
cd apps/web
npx vite                            # Dev server on :5173 (proxies /api→:3001)
```

### 13.7 Workspace Scripts

| Script          | Command                             | Description            |
| --------------- | ----------------------------------- | ---------------------- |
| `shared:build`  | `npm run build -w packages/shared`  | Compile shared types   |
| `backend:dev`   | Build shared + `nest start --watch` | Backend dev mode       |
| `backend:build` | Build shared + `nest build`         | Production build       |
| `backend:test`  | `jest`                              | Run backend tests      |
| `web:dev`       | `vite`                              | Frontend dev server    |
| `web:build`     | `tsc -b && vite build`              | Production build       |
| `web:test`      | `vitest run`                        | Run frontend tests     |
| `db:generate`   | `prisma generate`                   | Generate Prisma client |
| `db:migrate`    | `prisma migrate dev`                | Apply migrations       |
| `db:seed`       | `ts-node prisma/seed.ts`            | Seed database          |
| `docker:up`     | `docker compose up -d`              | Start all containers   |
| `docker:down`   | `docker compose down`               | Stop all containers    |

---

## 14. Testing Strategy

### 14.1 Backend Tests (Jest 29)

**Configuration**: 8 test suites, 32 tests

| Suite     | Target                                 | Type               |
| --------- | -------------------------------------- | ------------------ |
| Auth      | Registration, login, token refresh     | Unit + Integration |
| Users     | CRUD operations, tenant isolation      | Unit               |
| Roles     | Role management, permission assignment | Unit               |
| Templates | CRUD, versioning, publishing           | Unit               |
| Envelopes | State machine, sending, voiding        | Unit               |
| Signing   | Token validation, session management   | Unit               |
| Webhooks  | Subscription, HMAC delivery            | Unit               |
| Health    | Health check endpoints                 | Integration        |

**Commands**:

```bash
cd apps/backend
npx jest                  # Run all tests
npx jest --watch          # Watch mode
npx jest --coverage       # With coverage report
npx jest --config ./test/jest-e2e.json  # E2E tests
```

### 14.2 Frontend Tests (Vitest 1.3)

**Configuration**: jsdom environment, globals enabled

**Commands**:

```bash
cd apps/web
npx vitest run            # Single run
npx vitest                # Watch mode
npx vitest run --coverage # With coverage
```

### 14.3 Type Checking

```bash
npm run backend:typecheck   # tsc --noEmit (backend)
npm run web:typecheck       # tsc --noEmit (frontend)
npm run typecheck           # Both
```

---

## 15. API Reference Summary

All endpoints are prefixed with `/api/v1`. Authentication is via Bearer JWT token unless marked as Public.

### Health

| Method | Endpoint        | Auth   | Description        |
| ------ | --------------- | ------ | ------------------ |
| GET    | `/health`       | Public | Basic health check |
| GET    | `/health/ready` | Public | Database readiness |

### Auth

| Method | Endpoint         | Auth   | Description            |
| ------ | ---------------- | ------ | ---------------------- |
| POST   | `/auth/register` | Public | Register user + tenant |
| POST   | `/auth/login`    | Public | Login, get tokens      |
| POST   | `/auth/refresh`  | Public | Refresh token pair     |

### Tenants

| Method | Endpoint                    | Auth   | Description     |
| ------ | --------------------------- | ------ | --------------- |
| GET    | `/tenants`                  | Bearer | List tenants    |
| GET    | `/tenants/current`          | Bearer | Current tenant  |
| PATCH  | `/tenants/current`          | Bearer | Update tenant   |
| PATCH  | `/tenants/current/branding` | Bearer | Update branding |

### Users

| Method | Endpoint        | Auth   | Description       |
| ------ | --------------- | ------ | ----------------- |
| GET    | `/users`        | Bearer | List tenant users |
| GET    | `/users/:id`    | Bearer | Get user          |
| POST   | `/users`        | Bearer | Create user       |
| PATCH  | `/users/:id`    | Bearer | Update user       |
| POST   | `/users/invite` | Bearer | Invite user       |

### Roles

| Method | Endpoint                 | Auth   | Description        |
| ------ | ------------------------ | ------ | ------------------ |
| GET    | `/roles`                 | Bearer | List roles         |
| GET    | `/roles/:id`             | Bearer | Get role           |
| POST   | `/roles`                 | Bearer | Create role        |
| PATCH  | `/roles/:id`             | Bearer | Update role        |
| DELETE | `/roles/:id`             | Bearer | Delete role        |
| POST   | `/roles/:id/permissions` | Bearer | Assign permissions |

### API Keys

| Method | Endpoint        | Auth   | Description                    |
| ------ | --------------- | ------ | ------------------------------ |
| POST   | `/api-keys`     | Bearer | Create key (raw returned once) |
| GET    | `/api-keys`     | Bearer | List keys                      |
| DELETE | `/api-keys/:id` | Bearer | Revoke key                     |

### Templates

| Method | Endpoint                              | Auth   | Description      |
| ------ | ------------------------------------- | ------ | ---------------- |
| POST   | `/templates`                          | Bearer | Create template  |
| GET    | `/templates`                          | Bearer | List templates   |
| GET    | `/templates/:id`                      | Bearer | Get template     |
| PATCH  | `/templates/:id`                      | Bearer | Update template  |
| POST   | `/templates/:id/publish`              | Bearer | Publish version  |
| POST   | `/templates/:id/archive`              | Bearer | Archive template |
| POST   | `/templates/:id/clone`                | Bearer | Clone template   |
| GET    | `/templates/:id/versions`             | Bearer | List versions    |
| GET    | `/templates/:id/versions/:vid`        | Bearer | Get version      |
| POST   | `/templates/:id/versions/:vid/fields` | Bearer | Add fields       |

### Document Assets

| Method | Endpoint                  | Auth   | Description |
| ------ | ------------------------- | ------ | ----------- |
| POST   | `/document-assets/upload` | Bearer | Upload PDF  |
| GET    | `/document-assets`        | Bearer | List assets |
| GET    | `/document-assets/:id`    | Bearer | Get asset   |

### Envelopes

| Method | Endpoint                  | Auth   | Description        |
| ------ | ------------------------- | ------ | ------------------ |
| POST   | `/envelopes`              | Bearer | Create envelope    |
| GET    | `/envelopes`              | Bearer | List envelopes     |
| GET    | `/envelopes/:id`          | Bearer | Get envelope       |
| POST   | `/envelopes/:id/send`     | Bearer | Send envelope      |
| POST   | `/envelopes/:id/void`     | Bearer | Void envelope      |
| POST   | `/envelopes/:id/remind`   | Bearer | Send reminders     |
| POST   | `/envelopes/:id/complete` | Bearer | Complete envelope  |
| GET    | `/envelopes/:id/timeline` | Bearer | Get audit timeline |

### Recipients

| Method | Endpoint                           | Auth   | Description     |
| ------ | ---------------------------------- | ------ | --------------- |
| GET    | `/recipients/envelope/:envelopeId` | Bearer | List recipients |
| GET    | `/recipients/:id`                  | Bearer | Get recipient   |

### Signing (Public)

| Method | Endpoint                                | Auth  | Description         |
| ------ | --------------------------------------- | ----- | ------------------- |
| GET    | `/signing/session/:token`               | Token | Get signing session |
| POST   | `/signing/session/:token/start`         | Token | Start session       |
| POST   | `/signing/session/:token/:sid/fields`   | Token | Submit fields       |
| POST   | `/signing/session/:token/:sid/complete` | Token | Complete signing    |

### Webhooks

| Method | Endpoint                              | Auth   | Description              |
| ------ | ------------------------------------- | ------ | ------------------------ |
| POST   | `/webhooks`                           | Bearer | Create subscription      |
| GET    | `/webhooks`                           | Bearer | List webhooks            |
| GET    | `/webhooks/:id`                       | Bearer | Get webhook + deliveries |
| PATCH  | `/webhooks/:id`                       | Bearer | Update webhook           |
| DELETE | `/webhooks/:id`                       | Bearer | Delete webhook           |
| POST   | `/webhooks/:id/deliveries/:did/retry` | Bearer | Retry delivery           |

### Audit

| Method | Endpoint | Auth   | Description       |
| ------ | -------- | ------ | ----------------- |
| GET    | `/audit` | Bearer | List audit events |

### Notifications

| Method | Endpoint              | Auth   | Description            |
| ------ | --------------------- | ------ | ---------------------- |
| GET    | `/notifications/logs` | Bearer | List notification logs |

### Reports

| Method | Endpoint                    | Auth   | Description         |
| ------ | --------------------------- | ------ | ------------------- |
| GET    | `/reports/envelope-stats`   | Bearer | Envelope statistics |
| GET    | `/reports/signing-activity` | Bearer | Signing activity    |
| GET    | `/reports/template-usage`   | Bearer | Template usage      |

---

> **Document generated**: March 2026
> **Total API endpoints**: ~60
> **Database models**: 23 tables, 8 enums
> **Frontend pages**: 17 routes (3 public, 14 protected)
> **Backend modules**: 15 feature modules + infrastructure
