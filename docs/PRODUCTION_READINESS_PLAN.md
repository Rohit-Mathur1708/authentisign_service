# AuthentiSign — Production Readiness Plan

> **Principal SaaS Architecture Review**
> **Date:** April 2, 2026
> **Platform:** AuthentiSign — Multi-Tenant Document Signing Platform
> **Stack:** NestJS 10.3 + React 18 + PostgreSQL 16 + Prisma 5.22

---

# TABLE OF CONTENTS

- [Step 1 — Full Feature Audit](#step-1--full-feature-audit)
- [Step 2 — Complete Platform Feature List](#step-2--complete-platform-feature-list)
- [Step 3 — Implementation Roadmap](#step-3--implementation-roadmap)
- [Step 4 — Tenant API Key + Billing System](#step-4--tenant-api-key--billing-system)
- [Step 5 — Webhook System](#step-5--webhook-system)
- [Step 6 — Envelope Expiration](#step-6--envelope-expiration)
- [Step 7 — Email Queue System](#step-7--email-queue-system)
- [Step 8 — Document Storage (S3)](#step-8--document-storage-s3)
- [Step 9 — DNS / Custom Domain Support](#step-9--dns--custom-domain-support)
- [Step 10 — Event Tracking](#step-10--event-tracking)
- [Step 11 — Monitoring and Observability](#step-11--monitoring-and-observability)
- [Step 12 — Frontend Stability](#step-12--frontend-stability)
- [Step 13 — Security Hardening](#step-13--security-hardening)
- [Step 14 — JIRA Development Tasks](#step-14--jira-development-tasks)
- [Step 15 — Final Development Checklist](#step-15--final-development-checklist)

---

# STEP 1 — FULL FEATURE AUDIT

> All findings verified from source code. No assumptions.

## Implemented Features

| #   | Feature                                               | Module                     | Key Files                                                                               |
| --- | ----------------------------------------------------- | -------------------------- | --------------------------------------------------------------------------------------- |
| 1   | Email/password registration + JWT login + refresh     | `auth/`                    | `auth.service.ts`, `auth.controller.ts`, `jwt-auth.guard.ts`                            |
| 2   | Global JWT guard (all routes secured by default)      | `common/guards/`           | `jwt-auth.guard.ts` — APP_GUARD in `app.module.ts` L87                                  |
| 3   | Permission-based RBAC                                 | `roles/`, `common/guards/` | `permissions.guard.ts`, `@RequirePermissions()` decorator                               |
| 4   | Multi-tenant isolation                                | All modules                | `@CurrentTenantId()` decorator, all queries filter by `tenantId`                        |
| 5   | Tenant creation on registration                       | `auth/`                    | Creates tenant + user + 3 default roles in transaction                                  |
| 6   | Tenant admin panel (settings, security policy)        | `tenants/`                 | `tenants.controller.ts`, `tenants.service.ts`                                           |
| 7   | Super-admin cross-tenant management                   | `super-admin/`             | `SuperAdminGuard`, suspend/activate/delete tenants                                      |
| 8   | Organization branding (12+ fields)                    | `tenants/`                 | `TenantBranding` model: logo, colors, companyName, customCss                            |
| 9   | Custom signing URL routing                            | `signing/`                 | `signing-redirect.util.ts`, Tenant fields: `publicAppBaseUrl`, `signingRedirectBaseUrl` |
| 10  | MFA / TOTP enrollment + enforcement                   | `mfa/`                     | `MfaEnrollment` model, QR code generation, recovery codes                               |
| 11  | User management (CRUD, invite, disable)               | `users/`                   | `users.service.ts`, `POST /users/invite`                                                |
| 12  | Template CRUD (14 field types, PDF overlay + builder) | `templates/`               | `templates.service.ts`, multi-signer assignment                                         |
| 13  | Template versioning + publishing                      | `templates/`               | Auto-increment versions, only one published at a time                                   |
| 14  | Template archiving/cloning                            | `templates/`               | `POST /templates/:id/archive\|clone`                                                    |
| 15  | Document asset upload (PDF, 25MB max)                 | `document-assets/`         | Checksum validation, page extraction via pdf-lib                                        |
| 16  | Envelope creation from template                       | `envelopes/`               | Multi-recipient, routing order, expiration date                                         |
| 17  | Envelope sending with per-recipient tokens            | `envelopes/`               | 72h TTL tokens, email notification on send                                              |
| 18  | Envelope status lifecycle                             | `envelopes/`               | DRAFT → SENT → IN_PROGRESS → COMPLETED + DECLINED/VOIDED                                |
| 19  | Void, remind, timeline                                | `envelopes/`               | `POST /envelopes/:id/void\|remind`, `GET /:id/timeline`                                 |
| 20  | Public signing sessions (token-based)                 | `signing/`                 | Field rendering by recipientRole, no JWT required                                       |
| 21  | Signature capture (AES-256-GCM encrypted)             | `signing/`                 | `submitFieldValues()`, encrypted at rest                                                |
| 22  | Per-recipient PDF download                            | `envelopes/`               | `GET /envelopes/:id/download/:recipientId`                                              |
| 23  | Signing certificate with HMAC-SHA512 seal             | `signing/`                 | Certificate PDF with signer evidence + audit trail                                      |
| 24  | Embedded signing (iframe, postMessage)                | `embed/`                   | 15-min TTL, CSP `frame-ancestors` per request                                           |
| 25  | Email notifications via SendGrid                      | `notifications/`           | Invite, signing, reminder, verification emails                                          |
| 26  | Notification logging                                  | `notifications/`           | `NotificationLog` table with status tracking                                            |
| 27  | Per-tenant email templates (DB model)                 | `email-templates/`         | `EmailTemplate` model, customizable per category                                        |
| 28  | API key CRUD (generation, rotation, revocation)       | `api-keys/`                | `sdak_` prefix, bcrypt hashed, audit logged                                             |
| 29  | Webhook subscription CRUD                             | `webhooks/`                | Create, list, update, soft delete                                                       |
| 30  | Webhook HMAC-SHA256 signing + test endpoint           | `webhooks/`                | `X-Webhook-Signature: t=...,v1=...`                                                     |
| 31  | Webhook retry worker (exponential backoff)            | `webhooks/`                | `webhook-retry.worker.ts` — polling setInterval 30s                                     |
| 32  | Audit logging (48+ actions, immutable)                | `audit/`                   | `AuditEvent` model, 5 indexes, IP/UA capture                                            |
| 33  | Reports (3 endpoints)                                 | `reports/`                 | Envelope stats, signing activity, template usage                                        |
| 34  | Rate limiting (ThrottlerGuard)                        | `app.module.ts`            | 100 req/60s, configurable via env                                                       |
| 35  | Swagger/OpenAPI at `/docs`                            | `main.ts`                  | Bearer + API key header configured                                                      |
| 36  | Password reset flow                                   | `auth/`                    | Request + complete with email verification                                              |
| 37  | Structured logging (pino)                             | `app.module.ts`            | JSON in prod, pino-pretty in dev                                                        |
| 38  | Correlation ID middleware                             | `common/middleware/`       | `CorrelationIdMiddleware` on all routes                                                 |

## Partially Implemented Features

| #   | Feature                    | What Exists                                                                                                    | What's Missing                                                                                                                        |
| --- | -------------------------- | -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | **API key authentication** | `validateKey()` method in `api-keys.service.ts` L115-138 — bcrypt compare, expiry check, lastUsedAt tracking   | **No `ApiKeyAuthGuard` or Passport strategy** — `validateKey()` is never called by any guard. JWT is the only working auth mechanism. |
| 2   | **Webhook dispatch**       | `dispatch()` method in `webhooks.service.ts` L103-127 — finds subscriptions, creates deliveries, fires HTTP    | **`dispatch()` is never called** — grep finds 0 callers. Envelope/signing/template modules don't import WebhooksService.              |
| 3   | **Envelope expiration**    | `expiresAt DateTime?` on Envelope model (schema.prisma L458). Frontend date picker for envelope expiration.    | **No cron/scheduler to auto-expire.** No validation prevents signing after `expiresAt`. Field is purely informational.                |
| 4   | **Background jobs**        | `@nestjs/bullmq` 10.1.0, `bullmq` 5.4.0, `ioredis` 5.3.2 installed.                                            | **Zero queues registered, zero processors.** Webhook retries use `setInterval` (in-process). Emails are synchronous.                  |
| 5   | **S3 storage**             | `StorageService` abstraction with driver config. Local filesystem working (`{tenantId}/documents/{filename}`). | `saveS3()`, `getS3()`, `deleteS3()` all log "not implemented yet". No AWS SDK.                                                        |
| 6   | **Health checks**          | `GET /health` (static OK), `GET /health/ready` (DB `SELECT 1`).                                                | No Redis, storage, or queue health probes. No dependency checks.                                                                      |
| 7   | **Webhook frontend**       | Create, list, delete webhooks. Event checkbox grid.                                                            | No edit UI, no delivery history, no test button, no retry UI.                                                                         |
| 8   | **Reports/analytics**      | 3 basic endpoints (envelope stats, signing activity, template usage).                                          | No CSV/PDF export, no date range params, no custom dashboards.                                                                        |

## Missing Features

| #   | Feature                       | Impact                                                                               |
| --- | ----------------------------- | ------------------------------------------------------------------------------------ |
| 1   | **Billing / Payment system**  | No Stripe, no subscription models, no invoices, no usage metering. Zero code exists. |
| 2   | **Error monitoring**          | No Sentry, Datadog, New Relic, or OpenTelemetry. Zero production error visibility.   |
| 3   | **Frontend error boundaries** | No React ErrorBoundary. Unhandled errors crash entire SPA.                           |
| 4   | **SSO / OAuth**               | Email/password only. No Google, Microsoft, Okta, or SAML.                            |
| 5   | **i18n / Localization**       | All strings hardcoded English. No i18n framework.                                    |
| 6   | **GDPR compliance**           | No data export, right-to-erasure, or consent tracking.                               |
| 7   | **Full-text search**          | Simple `LIKE` via Prisma. No tsvector or Elasticsearch.                              |
| 8   | **Bulk operations**           | No bulk envelope send/void or batch template actions.                                |
| 9   | **Data export**               | No CSV/PDF export for audit logs or reports.                                         |
| 10  | **Feature flags**             | No LaunchDarkly or custom flag system.                                               |
| 11  | **Redis caching**             | Redis config exists; no CacheModule, no session cache, no rate-limit store.          |
| 12  | **E2E signing test**          | No automated test for full signing flow (template → send → sign → complete).         |

## Production-Blocking Issues

| #   | Issue                                | Severity | Why It Blocks                                                                                        |
| --- | ------------------------------------ | -------- | ---------------------------------------------------------------------------------------------------- |
| 1   | **API key guard missing**            | CRITICAL | Keys are generated but cannot authenticate any request. False security promise in Swagger.           |
| 2   | **Webhook dispatch never called**    | CRITICAL | Webhooks are configured but will never fire for real events. Integration partners get nothing.       |
| 3   | **Envelope expiration not enforced** | CRITICAL | Signers can sign past deadline. No auto-expire cron. Compliance risk.                                |
| 4   | **Synchronous email sending**        | HIGH     | SendGrid calls block API endpoints (100-500ms per email). Timeout risk on multi-recipient envelopes. |
| 5   | **Local-only storage**               | HIGH     | Files don't survive container restarts. Won't scale. No CDN.                                         |
| 6   | **No error monitoring**              | HIGH     | Zero visibility into production errors. Silent failures.                                             |
| 7   | **No frontend error boundary**       | MEDIUM   | Unhandled React errors crash SPA with white screen. No recovery.                                     |

---

# STEP 2 — COMPLETE PLATFORM FEATURE LIST

## Tenant Management

- [ ] Tenant registration (with org details)
- [x] Tenant profile CRUD
- [x] Tenant security policy (password rules, session timeout, MFA enforcement)
- [x] Tenant status lifecycle (ACTIVE/SUSPENDED/DEACTIVATED)
- [x] Super-admin cross-tenant management
- [ ] Tenant onboarding wizard
- [ ] Tenant usage dashboard/quota
- [ ] Tenant data export (GDPR)
- [ ] Tenant deletion with data cleanup

## API Key System

- [x] API key generation (cryptographic random, bcrypt hashed)
- [x] API key rotation (atomic revoke + create)
- [x] API key revocation with audit trail
- [x] API key listing (prefix only, hash never exposed)
- [ ] **API key authentication guard** (validate on API requests)
- [ ] **API key status: INACTIVE → ACTIVE (tied to billing)**
- [ ] API key scoping (per-resource permissions)
- [ ] API key usage analytics/rate tracking

## Billing / Payments

- [ ] **Stripe integration (customer, subscription, payment intent)**
- [ ] **Subscription plans (Free, Starter, Professional, Enterprise)**
- [ ] **Payment webhook handling (checkout.completed → activate API key)**
- [ ] **Usage metering (envelopes/month, storage, API calls)**
- [ ] Invoice generation and history
- [ ] Payment method management
- [ ] Trial period with auto-conversion
- [ ] Overage billing / pay-as-you-go
- [ ] Billing admin portal

## Branding

- [x] Tenant branding model (12+ fields)
- [x] Logo upload
- [x] Color scheme (primary, secondary, accent)
- [x] Custom CSS
- [x] Email header/banner/footer customization
- [x] Portal title/subtitle
- [ ] Branding applied to signing pages
- [ ] Branding applied to email templates (merge with TenantBranding)
- [ ] White-label domain (removal of AuthentiSign branding)

## Template Management

- [x] Template CRUD with 14 field types
- [x] PDF overlay mode + builder mode
- [x] Multi-signer field assignment (color-coded)
- [x] Versioning + publishing workflow
- [x] Archiving/unarchiving + cloning
- [x] Merge fields + components
- [ ] Template categories/tags
- [ ] Template sharing between tenants
- [ ] Template import/export (JSON/PDF)
- [ ] Conditional fields (show/hide based on signer input)

## Envelope Workflow

- [x] Create from template with recipients
- [x] Sequential routing order
- [x] Send with per-recipient tokens + email notification
- [x] Status tracking (DRAFT → SENT → COMPLETED)
- [x] Void with reason, remind, timeline
- [x] Per-recipient and combined PDF download
- [x] Auto-completion when all signers done
- [ ] **Auto-expiration cron job**
- [ ] **Expiration enforcement at signing time**
- [ ] Bulk send/void
- [ ] Envelope forwarding/reassignment
- [ ] Signing order dependency enforcement (approver before signer)
- [ ] In-person signing mode

## Signer Workflow

- [x] Token-based public signing (no account required)
- [x] Field rendering filtered by recipientRole
- [x] Signature capture (draw/type) — AES-256-GCM encrypted
- [x] Decline flow with reason
- [x] Signing certificate with HMAC seal
- [x] Embedded signing (iframe, postMessage, CSP)
- [ ] SMS/OTP signer authentication
- [ ] KBA (Knowledge-Based Authentication)
- [ ] Access code protection per recipient
- [ ] Mobile-optimized signing UX

## Webhooks

- [x] Subscription CRUD (create, list, update, delete)
- [x] 13+ event types (envelope._, recipient._, template._, approval._)
- [x] HMAC-SHA256 signing (`X-Webhook-Signature`)
- [x] Test endpoint (`POST /webhooks/:id/test`)
- [x] Retry worker with exponential backoff (5 attempts)
- [ ] **Wire `dispatch()` to domain events (no callers exist)**
- [ ] Delivery history UI
- [ ] Dead letter queue (after max retries)
- [ ] Webhook event logs / real-time stream
- [ ] IP whitelist for webhook source verification

## Audit Logs

- [x] 48+ action types (immutable, append-only)
- [x] Tenant-scoped queries with 5 indexes
- [x] Filter by action, resource, date range
- [x] IP address + user agent capture
- [x] Correlation IDs for cross-request tracing
- [x] Frontend audit page (search, filter, paginate)
- [ ] Audit log CSV/PDF export
- [ ] Audit log retention policies
- [ ] Real-time audit stream (WebSocket)

## Event Tracking

- [x] Audit events for all envelope lifecycle events
- [x] Per-envelope timeline (`GET /envelopes/:id/timeline`)
- [ ] **Tenant event dashboard (aggregate view)**
- [ ] Real-time event notifications (WebSocket/SSE)
- [ ] Event filtering by envelope/recipient/date
- [ ] Event analytics (average completion time, drop-off rate)

## DNS Configuration

- [x] Tenant URL fields (`publicAppBaseUrl`, `signingRedirectBaseUrl`)
- [x] Origin validation (`allowedSigningRedirectOrigin`)
- [x] Path template (`defaultSigningPathTemplate`)
- [x] Settings UI for URL configuration
- [ ] **DNS verification (TXT/CNAME record validation)**
- [ ] **SSL certificate provisioning (Let's Encrypt / ACM)**
- [ ] Custom domain routing middleware
- [ ] Domain health monitoring

## Storage System

- [x] Local filesystem driver (working)
- [x] Abstraction layer (`StorageService` with driver config)
- [x] Tenant-scoped file paths (`{tenantId}/documents/{filename}`)
- [ ] **S3 storage adapter (AWS SDK)**
- [ ] Signed URLs for secure document access
- [ ] CDN integration for static assets
- [ ] File lifecycle/retention policies
- [ ] Storage usage tracking per tenant

## Email System

- [x] SendGrid integration (`@sendgrid/mail`)
- [x] Signing invitation, reminder, verification emails
- [x] Notification logging with status tracking
- [x] Per-tenant email template model
- [ ] **BullMQ async email queue**
- [ ] Rich email templates (Handlebars/MJML)
- [ ] Email delivery tracking (opens, clicks)
- [ ] Bounce/complaint handling
- [ ] SMS notifications (Twilio)

## Security

- [x] JWT with refresh tokens
- [x] RBAC with permission guards
- [x] Helmet security headers
- [x] CORS configuration
- [x] Input validation (whitelist + forbidNonWhitelisted)
- [x] Signature encryption (AES-256-GCM)
- [x] MFA / TOTP enrollment + enforcement
- [x] Rate limiting (ThrottlerGuard)
- [x] Request logging with credential redaction
- [ ] **API key authentication guard**
- [ ] Distributed rate limiting (Redis-backed)
- [ ] CSRF protection
- [ ] Content Security Policy headers
- [ ] WAF integration
- [ ] Security event alerting

## Monitoring

- [x] Structured logging (nestjs-pino, JSON prod)
- [x] Correlation ID middleware
- [ ] **Error tracking (Sentry)**
- [ ] **APM / performance monitoring**
- [ ] Health check depth (Redis, S3, queues)
- [ ] Uptime monitoring
- [ ] Custom metrics / dashboards
- [ ] Alerting (PagerDuty, OpsGenie)

---

# STEP 3 — IMPLEMENTATION ROADMAP

## Phase 1 — Production Blockers (Weeks 1-3)

> **Goal:** Remove all issues that prevent safe production deployment.

| Order | Task                                            | Why First                                        | Effort |
| ----- | ----------------------------------------------- | ------------------------------------------------ | ------ |
| 1.1   | API key authentication guard                    | Keys exist but can't authenticate — #1 gap       | 2 days |
| 1.2   | Wire webhook dispatch to domain events          | Webhooks configured but never fire — #2 gap      | 2 days |
| 1.3   | Envelope expiration (cron + signing validation) | Compliance risk — signers can sign past deadline | 2 days |
| 1.4   | BullMQ email queue                              | Synchronous email blocks API responses           | 3 days |
| 1.5   | S3 storage adapter                              | Local filesystem won't survive containers        | 3 days |
| 1.6   | Sentry error monitoring                         | Zero production error visibility                 | 1 day  |
| 1.7   | React error boundaries                          | SPA crashes with no recovery                     | 1 day  |

**Phase 1 delivers:** A deployable, monitorable platform where all existing features actually work.

## Phase 2 — Core SaaS Infrastructure (Weeks 4-7)

> **Goal:** Add billing and make the platform commercially viable.

| Order | Task                                              | Why                                     | Effort  |
| ----- | ------------------------------------------------- | --------------------------------------- | ------- |
| 2.1   | Stripe billing integration                        | No revenue collection without it        | 2 weeks |
| 2.2   | API key activation via payment                    | Tenant requirement: inactive until paid | 2 days  |
| 2.3   | Subscription plans + usage metering               | SaaS business model                     | 1 week  |
| 2.4   | Redis caching + distributed rate limiting         | Scale beyond single instance            | 3 days  |
| 2.5   | Webhook frontend completion (edit, history, test) | Developers need full webhook UI         | 3 days  |
| 2.6   | Data export (CSV for audit, reports)              | Admin usability + compliance            | 3 days  |

**Phase 2 delivers:** A monetizable SaaS with billing, caching, and complete webhook management.

## Phase 3 — Missing Platform Features (Weeks 8-12)

> **Goal:** Enterprise feature parity.

| Order | Task                                   | Why                        | Effort    |
| ----- | -------------------------------------- | -------------------------- | --------- |
| 3.1   | SSO / OAuth (Google, Microsoft)        | Enterprise requirement     | 1-2 weeks |
| 3.2   | GDPR compliance (export, erasure)      | EU requirement             | 1 week    |
| 3.3   | Full-text search (PostgreSQL tsvector) | UX improvement             | 1 week    |
| 3.4   | Bulk operations (send, void, manage)   | Admin productivity         | 1 week    |
| 3.5   | Advanced reports + analytics           | Business intelligence      | 1 week    |
| 3.6   | DNS verification + SSL provisioning    | True custom domain support | 1 week    |

**Phase 3 delivers:** Enterprise-competitive feature set.

## Phase 4 — Enterprise Improvements (Weeks 13-16+)

> **Goal:** Scale, compliance, and advanced capabilities.

| Order | Task                                  | Why                | Effort    |
| ----- | ------------------------------------- | ------------------ | --------- |
| 4.1   | i18n / localization                   | Global deployment  | 2 weeks   |
| 4.2   | Feature flags (LaunchDarkly / custom) | Safe rollout       | 1 week    |
| 4.3   | OpenTelemetry distributed tracing     | Debugging at scale | 1 week    |
| 4.4   | E2E test suite (full signing flow)    | Quality assurance  | 1-2 weeks |
| 4.5   | SMS signer authentication             | Enhanced security  | 1 week    |
| 4.6   | Load testing (k6)                     | Capacity planning  | 1 week    |

---

# STEP 4 — TENANT API KEY + BILLING SYSTEM

## 4.1 Database Schema Changes

```prisma
// Add to schema.prisma

enum ApiKeyStatus {
  INACTIVE    // Created on registration, pending payment
  ACTIVE      // Payment completed, full API access
  SUSPENDED   // Payment failed / subscription cancelled
  REVOKED     // Manually revoked
}

// Modify existing ApiKey model
model ApiKey {
  id          String        @id @default(uuid()) @db.Uuid
  tenantId    String        @db.Uuid
  name        String
  keyHash     String
  keyPrefix   String
  status      ApiKeyStatus  @default(INACTIVE)    // NEW
  expiresAt   DateTime?
  revoked     Boolean       @default(false)
  revokedAt   DateTime?
  lastUsedAt  DateTime?
  createdAt   DateTime      @default(now())
  updatedAt   DateTime      @updatedAt             // NEW
  tenant      Tenant        @relation(fields: [tenantId], references: [id])

  @@index([keyPrefix])
  @@index([tenantId])
  @@index([status])
}

// NEW: Billing models
model BillingPlan {
  id                String   @id @default(uuid()) @db.Uuid
  name              String   // "Free", "Starter", "Professional", "Enterprise"
  stripePriceId     String   @unique
  monthlyPrice      Decimal  @db.Decimal(10, 2)
  envelopeLimit     Int      // per month
  storageLimit      Int      // MB
  apiCallLimit      Int      // per month
  features          Json     // feature flags
  active            Boolean  @default(true)
  createdAt         DateTime @default(now())
}

model Subscription {
  id                    String             @id @default(uuid()) @db.Uuid
  tenantId              String             @unique @db.Uuid
  planId                String             @db.Uuid
  stripeCustomerId      String             @unique
  stripeSubscriptionId  String?            @unique
  status                SubscriptionStatus @default(TRIALING)
  currentPeriodStart    DateTime?
  currentPeriodEnd      DateTime?
  cancelAtPeriodEnd     Boolean            @default(false)
  trialEnd              DateTime?
  createdAt             DateTime           @default(now())
  updatedAt             DateTime           @updatedAt
  tenant                Tenant             @relation(fields: [tenantId], references: [id])
  plan                  BillingPlan        @relation(fields: [planId], references: [id])
  invoices              Invoice[]

  @@index([stripeCustomerId])
  @@index([status])
}

enum SubscriptionStatus {
  TRIALING
  ACTIVE
  PAST_DUE
  CANCELLED
  SUSPENDED
}

model Invoice {
  id                 String          @id @default(uuid()) @db.Uuid
  subscriptionId     String          @db.Uuid
  stripeInvoiceId    String          @unique
  amount             Decimal         @db.Decimal(10, 2)
  currency           String          @default("usd")
  status             InvoiceStatus   @default(PENDING)
  paidAt             DateTime?
  invoiceUrl         String?
  invoicePdf         String?
  createdAt          DateTime        @default(now())
  subscription       Subscription    @relation(fields: [subscriptionId], references: [id])

  @@index([subscriptionId])
}

enum InvoiceStatus {
  PENDING
  PAID
  FAILED
  REFUNDED
}

model UsageRecord {
  id            String   @id @default(uuid()) @db.Uuid
  tenantId      String   @db.Uuid
  metric        String   // "envelopes", "storage_mb", "api_calls"
  count         Int      @default(0)
  periodStart   DateTime
  periodEnd     DateTime
  createdAt     DateTime @default(now())
  tenant        Tenant   @relation(fields: [tenantId], references: [id])

  @@unique([tenantId, metric, periodStart])
  @@index([tenantId, metric])
}
```

## 4.2 API Key Authentication Guard

```typescript
// apps/backend/src/common/guards/api-key.guard.ts

import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { ApiKeysService } from "../../modules/api-keys/api-keys.service";
import { IS_PUBLIC_KEY } from "../decorators";

@Injectable()
export class ApiKeyGuard implements CanActivate {
  constructor(
    private readonly apiKeysService: ApiKeysService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    // Skip for public routes
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest();
    const apiKey = request.headers["x-api-key"];

    // No API key header → fall through to JWT guard
    if (!apiKey) return true;

    // Validate the API key
    const keyRecord = await this.apiKeysService.validateKey(apiKey);

    if (!keyRecord) {
      throw new UnauthorizedException("Invalid or expired API key");
    }

    // Check key status — only ACTIVE keys can authenticate
    if (keyRecord.status !== "ACTIVE") {
      throw new UnauthorizedException(
        `API key is ${keyRecord.status.toLowerCase()}. Complete payment to activate.`,
      );
    }

    // Check tenant status
    if (keyRecord.tenant.status !== "ACTIVE") {
      throw new UnauthorizedException("Tenant account is not active");
    }

    // Populate request with tenant context (same shape as JWT payload)
    request.user = {
      tenantId: keyRecord.tenantId,
      userId: null, // API key requests don't have a user context
      permissions: ["*"], // API keys get full tenant permissions
      authMethod: "api-key",
      apiKeyId: keyRecord.id,
    };

    return true;
  }
}
```

**Register the guard in `app.module.ts`:**

```typescript
// Add BEFORE JwtAuthGuard so API key takes priority
providers: [
  { provide: APP_GUARD, useClass: ThrottlerGuard },
  { provide: APP_GUARD, useClass: ApiKeyGuard },      // NEW — check API key first
  { provide: APP_GUARD, useClass: JwtAuthGuard },      // Falls through if no API key
  { provide: APP_GUARD, useClass: PermissionsGuard },
],
```

**Modify JwtAuthGuard to skip when API key already authenticated:**

```typescript
// apps/backend/src/modules/auth/guards/jwt-auth.guard.ts
canActivate(context: ExecutionContext) {
  const request = context.switchToHttp().getRequest();

  // Skip JWT validation if API key already authenticated
  if (request.user?.authMethod === 'api-key') {
    return true;
  }

  // ... existing JWT logic
}
```

## 4.3 Billing API Endpoints

```
POST   /api/v1/billing/checkout           → Create Stripe checkout session
POST   /api/v1/billing/portal             → Create Stripe customer portal session
GET    /api/v1/billing/subscription        → Get current subscription
GET    /api/v1/billing/plans               → List available plans
GET    /api/v1/billing/invoices            → List invoices
GET    /api/v1/billing/usage               → Get current usage metrics
POST   /api/v1/billing/webhooks/stripe     → Stripe webhook handler (public)
```

## 4.4 Billing Service Architecture

```typescript
// apps/backend/src/modules/billing/billing.service.ts

import Stripe from "stripe";

@Injectable()
export class BillingService {
  private stripe: Stripe;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly apiKeysService: ApiKeysService,
  ) {
    this.stripe = new Stripe(this.config.get("STRIPE_SECRET_KEY"), {
      apiVersion: "2024-12-18.acacia",
    });
  }

  // Create Stripe checkout session for a plan
  async createCheckoutSession(tenantId: string, planId: string) {
    const tenant = await this.prisma.tenant.findUniqueOrThrow({
      where: { id: tenantId },
    });
    const plan = await this.prisma.billingPlan.findUniqueOrThrow({
      where: { id: planId },
    });

    // Get or create Stripe customer
    let subscription = await this.prisma.subscription.findUnique({
      where: { tenantId },
    });

    let customerId: string;
    if (subscription?.stripeCustomerId) {
      customerId = subscription.stripeCustomerId;
    } else {
      const customer = await this.stripe.customers.create({
        metadata: { tenantId },
        name: tenant.name,
      });
      customerId = customer.id;
    }

    const session = await this.stripe.checkout.sessions.create({
      customer: customerId,
      mode: "subscription",
      line_items: [{ price: plan.stripePriceId, quantity: 1 }],
      success_url: `${this.config.get("APP_URL")}/settings/billing?success=true`,
      cancel_url: `${this.config.get("APP_URL")}/settings/billing?cancelled=true`,
      metadata: { tenantId, planId },
    });

    return { url: session.url };
  }

  // Handle Stripe webhook events
  async handleWebhook(signature: string, rawBody: Buffer) {
    const event = this.stripe.webhooks.constructEvent(
      rawBody,
      signature,
      this.config.get("STRIPE_WEBHOOK_SECRET"),
    );

    switch (event.type) {
      case "checkout.session.completed":
        await this.handleCheckoutCompleted(event.data.object);
        break;
      case "invoice.paid":
        await this.handleInvoicePaid(event.data.object);
        break;
      case "invoice.payment_failed":
        await this.handlePaymentFailed(event.data.object);
        break;
      case "customer.subscription.updated":
        await this.handleSubscriptionUpdated(event.data.object);
        break;
      case "customer.subscription.deleted":
        await this.handleSubscriptionDeleted(event.data.object);
        break;
    }
  }

  // Checkout completed → activate API keys
  private async handleCheckoutCompleted(session: Stripe.Checkout.Session) {
    const { tenantId, planId } = session.metadata;
    const stripeSubscription = await this.stripe.subscriptions.retrieve(
      session.subscription as string,
    );

    // Upsert subscription record
    await this.prisma.subscription.upsert({
      where: { tenantId },
      create: {
        tenantId,
        planId,
        stripeCustomerId: session.customer as string,
        stripeSubscriptionId: stripeSubscription.id,
        status: "ACTIVE",
        currentPeriodStart: new Date(
          stripeSubscription.current_period_start * 1000,
        ),
        currentPeriodEnd: new Date(
          stripeSubscription.current_period_end * 1000,
        ),
      },
      update: {
        planId,
        stripeSubscriptionId: stripeSubscription.id,
        status: "ACTIVE",
        currentPeriodStart: new Date(
          stripeSubscription.current_period_start * 1000,
        ),
        currentPeriodEnd: new Date(
          stripeSubscription.current_period_end * 1000,
        ),
      },
    });

    // ACTIVATE ALL TENANT API KEYS
    await this.prisma.apiKey.updateMany({
      where: { tenantId, status: "INACTIVE" },
      data: { status: "ACTIVE" },
    });

    // Audit log
    await this.prisma.auditEvent.create({
      data: {
        tenantId,
        action: "SUBSCRIPTION_ACTIVATED",
        resourceType: "subscription",
        metadata: { planId, stripeSubscriptionId: stripeSubscription.id },
      },
    });
  }

  // Payment failed → suspend API keys
  private async handlePaymentFailed(invoice: Stripe.Invoice) {
    const subscription = await this.prisma.subscription.findUnique({
      where: { stripeCustomerId: invoice.customer as string },
    });
    if (!subscription) return;

    await this.prisma.subscription.update({
      where: { id: subscription.id },
      data: { status: "PAST_DUE" },
    });

    // SUSPEND API KEYS (grace period: keep working for 3 days)
    // After grace period, cron job suspends keys
  }

  // Subscription cancelled → revoke API keys
  private async handleSubscriptionDeleted(sub: Stripe.Subscription) {
    const subscription = await this.prisma.subscription.findUnique({
      where: { stripeSubscriptionId: sub.id },
    });
    if (!subscription) return;

    await this.prisma.subscription.update({
      where: { id: subscription.id },
      data: { status: "CANCELLED" },
    });

    await this.prisma.apiKey.updateMany({
      where: { tenantId: subscription.tenantId, status: "ACTIVE" },
      data: { status: "SUSPENDED" },
    });
  }
}
```

## 4.5 API Key Rotation Logic

```typescript
// Already exists in api-keys.service.ts — enhanced with status handling:

async rotate(tenantId: string, apiKeyId: string) {
  const existing = await this.prisma.apiKey.findFirst({
    where: { id: apiKeyId, tenantId, revoked: false },
  });
  if (!existing) throw new NotFoundException('API key not found');

  // Preserve the status of the old key
  const previousStatus = existing.status;

  // Revoke old key
  await this.prisma.apiKey.update({
    where: { id: apiKeyId },
    data: { revoked: true, revokedAt: new Date(), status: 'REVOKED' },
  });

  // Create new key with same status as old key
  const rawKey = `${API_KEY_PREFIX}${crypto.randomBytes(32).toString('hex')}`;
  const keyHash = await bcrypt.hash(rawKey, 12);
  const keyPrefix = rawKey.substring(0, 12);

  const newKey = await this.prisma.apiKey.create({
    data: {
      tenantId,
      name: existing.name,
      keyHash,
      keyPrefix,
      status: previousStatus, // Preserve active/inactive state
      expiresAt: existing.expiresAt,
    },
  });

  await this.prisma.auditEvent.create({
    data: {
      tenantId,
      action: AuditAction.API_KEY_ROTATED,
      resourceType: 'api_key',
      resourceId: newKey.id,
      metadata: { previousKeyId: apiKeyId },
    },
  });

  return { id: newKey.id, key: rawKey, keyPrefix, status: previousStatus };
}
```

## 4.6 Security Best Practices

| Practice               | Implementation                                                                          |
| ---------------------- | --------------------------------------------------------------------------------------- |
| **Key storage**        | Raw key shown ONCE at creation. Only bcrypt hash stored (cost 12).                      |
| **Key lookup**         | Index on `keyPrefix` (first 12 chars) for O(1) lookup. Bcrypt compare for verification. |
| **Key rotation**       | Atomic revoke + create. No downtime. Status preserved across rotation.                  |
| **Status enforcement** | Guard rejects INACTIVE/SUSPENDED/REVOKED keys before any processing.                    |
| **Rate limiting**      | Separate rate limit tier for API key auth (higher limits than JWT).                     |
| **Audit trail**        | Every key operation (create, rotate, revoke, activate, suspend) logged.                 |
| **Expiration**         | Optional `expiresAt`. Checked in `validateKey()`.                                       |
| **Tenant isolation**   | Key validated → `tenantId` extracted → all queries scoped.                              |

---

# STEP 5 — WEBHOOK SYSTEM

## 5.1 Architecture

```
┌─────────────────┐
│ Domain Service   │   emit('envelope.sent', payload)
│ (Envelopes,     │──────────────────────────────────┐
│  Signing, etc.) │                                   │
└─────────────────┘                                   ▼
                                              ┌──────────────────┐
                                              │  NestJS Event     │
                                              │  Emitter          │
                                              │  (@nestjs/        │
                                              │   event-emitter)  │
                                              └────────┬─────────┘
                                                       │
                                              ┌────────▼─────────┐
                                              │  WebhookListener  │
                                              │  @OnEvent('*')    │
                                              └────────┬─────────┘
                                                       │
                                              ┌────────▼─────────┐
                                              │  BullMQ Queue     │
                                              │  'webhook-       │
                                              │   delivery'       │
                                              └────────┬─────────┘
                                                       │
                                    ┌──────────────────┼──────────────────┐
                                    ▼                  ▼                  ▼
                              ┌──────────┐      ┌──────────┐      ┌──────────┐
                              │ Worker 1 │      │ Worker 2 │      │ Worker 3 │
                              │ HTTP POST│      │ HTTP POST│      │ HTTP POST│
                              └────┬─────┘      └────┬─────┘      └────┬─────┘
                                   │                  │                  │
                                   ▼                  ▼                  ▼
                              ┌──────────────────────────────────────────┐
                              │  WebhookDelivery Table                   │
                              │  (status, attempts, next retry)          │
                              └──────────────────────────────────────────┘
                                                       │
                                              Failed after 5 attempts
                                                       │
                                              ┌────────▼─────────┐
                                              │  Dead Letter      │
                                              │  Queue (DLQ)      │
                                              └──────────────────┘
```

## 5.2 Event Wiring

```typescript
// apps/backend/src/modules/webhooks/webhook-event.listener.ts

import { Injectable } from "@nestjs/common";
import { OnEvent } from "@nestjs/event-emitter";
import { InjectQueue } from "@nestjs/bullmq";
import { Queue } from "bullmq";

@Injectable()
export class WebhookEventListener {
  constructor(
    @InjectQueue("webhook-delivery") private webhookQueue: Queue,
    private readonly prisma: PrismaService,
  ) {}

  @OnEvent("envelope.**")
  async handleEnvelopeEvent(payload: {
    tenantId: string;
    event: string;
    data: any;
  }) {
    await this.queueWebhookDelivery(payload);
  }

  @OnEvent("recipient.**")
  async handleRecipientEvent(payload: {
    tenantId: string;
    event: string;
    data: any;
  }) {
    await this.queueWebhookDelivery(payload);
  }

  private async queueWebhookDelivery(payload: {
    tenantId: string;
    event: string;
    data: any;
  }) {
    // Find active subscriptions matching this event
    const subscriptions = await this.prisma.webhookSubscription.findMany({
      where: {
        tenantId: payload.tenantId,
        active: true,
        deletedAt: null,
        events: { has: payload.event },
      },
    });

    // Queue a delivery job for each subscription
    for (const sub of subscriptions) {
      const delivery = await this.prisma.webhookDelivery.create({
        data: {
          subscriptionId: sub.id,
          event: payload.event,
          payload: payload.data,
        },
      });

      await this.webhookQueue.add(
        "deliver",
        {
          deliveryId: delivery.id,
          subscriptionId: sub.id,
          url: sub.url,
          secret: sub.secret,
          payload: payload.data,
          event: payload.event,
        },
        {
          attempts: 5,
          backoff: {
            type: "exponential",
            delay: 60_000, // 1m, 2m, 4m, 8m, 16m
          },
          removeOnComplete: 100,
          removeOnFail: false, // Keep failed for DLQ analysis
        },
      );
    }
  }
}
```

## 5.3 Domain Event Emission

```typescript
// In envelopes.service.ts — add event emission to existing methods:

import { EventEmitter2 } from '@nestjs/event-emitter';

constructor(
  private readonly prisma: PrismaService,
  private readonly eventEmitter: EventEmitter2,
) {}

async send(tenantId: string, envelopeId: string) {
  // ... existing send logic ...

  // NEW: Emit event for webhook system
  this.eventEmitter.emit('envelope.sent', {
    tenantId,
    event: 'envelope.sent',
    data: {
      envelopeId: envelope.id,
      subject: envelope.subject,
      status: 'SENT',
      sentAt: new Date().toISOString(),
      recipientCount: envelope.recipients.length,
    },
  });

  return envelope;
}
```

Events to wire in each service:

| Service                | Method                | Event                |
| ---------------------- | --------------------- | -------------------- |
| `envelopes.service.ts` | `create()`            | `envelope.created`   |
| `envelopes.service.ts` | `send()`              | `envelope.sent`      |
| `envelopes.service.ts` | `void()`              | `envelope.voided`    |
| `signing.service.ts`   | `startSession()`      | `envelope.viewed`    |
| `signing.service.ts`   | `submitFieldValues()` | `envelope.signed`    |
| `signing.service.ts`   | `completeEnvelope()`  | `envelope.completed` |
| `signing.service.ts`   | `decline()`           | `envelope.declined`  |

## 5.4 Delivery Worker

```typescript
// apps/backend/src/modules/webhooks/webhook-delivery.processor.ts

import { Processor, WorkerHost } from "@nestjs/bullmq";
import { Job } from "bullmq";
import * as crypto from "crypto";

@Processor("webhook-delivery")
export class WebhookDeliveryProcessor extends WorkerHost {
  async process(job: Job) {
    const { deliveryId, url, secret, payload, event } = job.data;

    const body = JSON.stringify(payload);
    const timestamp = Math.floor(Date.now() / 1000).toString();
    const signature = crypto
      .createHmac("sha256", secret)
      .update(`${timestamp}.${body}`)
      .digest("hex");

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10_000);

    try {
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Webhook-Signature": `t=${timestamp},v1=${signature}`,
          "X-Webhook-Id": deliveryId,
          "X-Webhook-Event": event,
          "X-Webhook-Attempt": String(job.attemptsMade + 1),
        },
        body,
        signal: controller.signal,
      });

      clearTimeout(timeout);

      await this.prisma.webhookDelivery.update({
        where: { id: deliveryId },
        data: {
          deliveredAt: new Date(),
          responseStatus: response.status,
          attemptCount: job.attemptsMade + 1,
        },
      });

      // Treat 4xx/5xx as failures for retry
      if (response.status >= 400) {
        throw new Error(`HTTP ${response.status}`);
      }
    } catch (err) {
      clearTimeout(timeout);

      await this.prisma.webhookDelivery.update({
        where: { id: deliveryId },
        data: {
          failedAt: new Date(),
          failReason: err.message,
          attemptCount: job.attemptsMade + 1,
        },
      });

      throw err; // BullMQ will retry based on job config
    }
  }
}
```

## 5.5 Dead Letter Queue

After 5 failed attempts, BullMQ moves the job to the failed set. Add a periodic check:

```typescript
// Cron: Check for permanently failed deliveries and mark them
@Cron(CronExpression.EVERY_HOUR)
async processDeadLetters() {
  const failed = await this.prisma.webhookDelivery.findMany({
    where: {
      deliveredAt: null,
      attemptCount: { gte: 5 },
    },
  });

  for (const delivery of failed) {
    // Disable webhook subscription after repeated failures
    const recentFailures = await this.prisma.webhookDelivery.count({
      where: {
        subscriptionId: delivery.subscriptionId,
        deliveredAt: null,
        attemptCount: { gte: 5 },
        createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
      },
    });

    if (recentFailures >= 10) {
      await this.prisma.webhookSubscription.update({
        where: { id: delivery.subscriptionId },
        data: { active: false },
      });
      // Notify tenant that webhook was auto-disabled
    }
  }
}
```

---

# STEP 6 — ENVELOPE EXPIRATION

## 6.1 Architecture

```
┌─────────────────┐     every 5 min     ┌──────────────────┐
│  @Cron('0 */5   │─────────────────────▶│  findExpired()   │
│   * * * *')     │                      │  WHERE expiresAt │
│                  │                      │  <= NOW()        │
│  ExpireCron     │                      │  AND status IN   │
│  Service        │                      │  (SENT,          │
│                  │                      │   IN_PROGRESS)   │
└─────────────────┘                      └────────┬─────────┘
                                                  │
                                         ┌────────▼─────────┐
                                         │  updateMany()    │
                                         │  status=EXPIRED   │
                                         │                   │
                                         │  Create audit     │
                                         │  events           │
                                         │                   │
                                         │  Emit             │
                                         │  envelope.expired │
                                         └──────────────────┘
```

## 6.2 Cron Service

```typescript
// apps/backend/src/modules/envelopes/envelope-expiration.service.ts

import { Injectable, Logger } from "@nestjs/common";
import { Cron, CronExpression } from "@nestjs/schedule";
import { PrismaService } from "../../prisma/prisma.service";
import { EventEmitter2 } from "@nestjs/event-emitter";

@Injectable()
export class EnvelopeExpirationService {
  private readonly logger = new Logger(EnvelopeExpirationService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  @Cron(CronExpression.EVERY_5_MINUTES)
  async handleExpiredEnvelopes() {
    const now = new Date();

    // Find envelopes past their expiration date
    const expired = await this.prisma.envelope.findMany({
      where: {
        expiresAt: { lte: now },
        status: { in: ["SENT", "DELIVERED", "IN_PROGRESS"] },
      },
      select: { id: true, tenantId: true, subject: true },
    });

    if (expired.length === 0) return;

    this.logger.log(`Expiring ${expired.length} envelopes`);

    for (const envelope of expired) {
      await this.prisma.$transaction([
        this.prisma.envelope.update({
          where: { id: envelope.id },
          data: { status: "EXPIRED" },
        }),
        this.prisma.auditEvent.create({
          data: {
            tenantId: envelope.tenantId,
            action: "ENVELOPE_EXPIRED",
            resourceType: "envelope",
            resourceId: envelope.id,
            metadata: { expiredAt: now.toISOString(), automated: true },
          },
        }),
      ]);

      // Trigger webhook
      this.eventEmitter.emit("envelope.expired", {
        tenantId: envelope.tenantId,
        event: "envelope.expired",
        data: {
          envelopeId: envelope.id,
          subject: envelope.subject,
          expiredAt: now.toISOString(),
        },
      });
    }
  }
}
```

## 6.3 Signing Validation

```typescript
// In signing.service.ts — add to startSession() and submitFieldValues():

async startSession(token: string) {
  const recipient = await this.findRecipientByToken(token);
  const envelope = recipient.envelope;

  // CHECK EXPIRATION
  if (envelope.expiresAt && envelope.expiresAt < new Date()) {
    throw new GoneException(
      'This envelope has expired and can no longer be signed.',
    );
  }

  if (envelope.status === 'EXPIRED') {
    throw new GoneException('This envelope has expired.');
  }

  // ... existing session logic
}

async submitFieldValues(token: string, fields: FieldSubmission[]) {
  const recipient = await this.findRecipientByToken(token);
  const envelope = recipient.envelope;

  // DOUBLE-CHECK EXPIRATION before accepting signature
  if (envelope.expiresAt && envelope.expiresAt < new Date()) {
    throw new GoneException(
      'This envelope expired while you were signing. Your changes were not saved.',
    );
  }

  // ... existing field submission logic
}
```

## 6.4 Dependencies

```bash
npm install @nestjs/schedule   # Already installed or add it
```

Register in `app.module.ts`:

```typescript
import { ScheduleModule } from '@nestjs/schedule';

@Module({
  imports: [
    ScheduleModule.forRoot(),
    // ... existing modules
  ],
})
```

---

# STEP 7 — EMAIL QUEUE SYSTEM

## 7.1 Architecture

```
┌─────────────────┐     add job      ┌──────────────────┐     process      ┌──────────────┐
│  API Handler     │─────────────────▶│  BullMQ Queue    │─────────────────▶│  Email Worker │
│  (envelopes,    │                   │  'email'         │                  │              │
│   auth, etc.)   │                   │                   │                  │  SendGrid    │
└─────────────────┘                   │  Redis-backed     │                  │  API call    │
                                      └──────────────────┘                  └──────┬───────┘
      API returns                                                                   │
      immediately                            ┌────────────────────────────────────┘
      (non-blocking)                         │
                                      ┌──────▼──────────┐
                                      │ NotificationLog  │
                                      │ (status update)  │
                                      └─────────────────┘
```

## 7.2 Queue Module Setup

```typescript
// apps/backend/src/modules/notifications/notifications.module.ts

import { Module } from "@nestjs/common";
import { BullModule } from "@nestjs/bullmq";
import { NotificationsService } from "./notifications.service";
import { EmailProcessor } from "./email.processor";

@Module({
  imports: [
    BullModule.registerQueue({
      name: "email",
      defaultJobOptions: {
        attempts: 3,
        backoff: { type: "exponential", delay: 30_000 },
        removeOnComplete: 100,
        removeOnFail: 500,
      },
    }),
  ],
  providers: [NotificationsService, EmailProcessor],
  exports: [NotificationsService],
})
export class NotificationsModule {}
```

## 7.3 Updated Notifications Service (Queue-based)

```typescript
// apps/backend/src/modules/notifications/notifications.service.ts

import { InjectQueue } from "@nestjs/bullmq";
import { Queue } from "bullmq";

@Injectable()
export class NotificationsService {
  constructor(
    @InjectQueue("email") private emailQueue: Queue,
    private readonly prisma: PrismaService,
  ) {}

  // Queue email instead of sending synchronously
  async sendEnvelopeSentNotification(params: {
    recipientEmail: string;
    recipientName: string;
    senderName: string;
    envelopeSubject: string;
    signingUrl: string;
    tenantId: string;
  }) {
    // Create notification log entry (pending)
    const log = await this.prisma.notificationLog.create({
      data: {
        tenantId: params.tenantId,
        type: "ENVELOPE_SENT",
        recipient: params.recipientEmail,
        status: "PENDING",
        metadata: { subject: params.envelopeSubject },
      },
    });

    // Add to queue (non-blocking)
    await this.emailQueue.add("send-email", {
      logId: log.id,
      to: params.recipientEmail,
      subject: `${params.senderName} sent you "${params.envelopeSubject}" for signature`,
      html: this.buildSigningEmailHtml(params),
    });

    return log;
  }

  // Similar pattern for all other email methods...
}
```

## 7.4 Email Processor (Worker)

```typescript
// apps/backend/src/modules/notifications/email.processor.ts

import { Processor, WorkerHost, OnWorkerEvent } from "@nestjs/bullmq";
import { Job } from "bullmq";
import * as sendgrid from "@sendgrid/mail";

@Processor("email")
export class EmailProcessor extends WorkerHost {
  private readonly logger = new Logger(EmailProcessor.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {
    super();
    const apiKey = this.config.get("SENDGRID_API_KEY");
    if (apiKey) sendgrid.setApiKey(apiKey);
  }

  async process(
    job: Job<{ logId: string; to: string; subject: string; html: string }>,
  ) {
    const { logId, to, subject, html } = job.data;

    try {
      await sendgrid.send({
        to,
        from: {
          email: this.config.get(
            "SENDGRID_FROM_EMAIL",
            "noreply@authentisign.com",
          ),
          name: this.config.get("SENDGRID_FROM_NAME", "AuthentiSign"),
        },
        subject,
        html,
      });

      // Mark as sent
      await this.prisma.notificationLog.update({
        where: { id: logId },
        data: { status: "SENT", sentAt: new Date() },
      });

      this.logger.log(`Email sent to ${to}: ${subject}`);
    } catch (err) {
      // Mark as failed
      await this.prisma.notificationLog.update({
        where: { id: logId },
        data: { status: "FAILED", metadata: { error: err.message } },
      });

      this.logger.error(`Email failed to ${to}: ${err.message}`);
      throw err; // BullMQ will retry
    }
  }

  @OnWorkerEvent("failed")
  onFailed(job: Job, err: Error) {
    this.logger.error(
      `Email job ${job.id} failed after ${job.attemptsMade} attempts: ${err.message}`,
    );
  }
}
```

## 7.5 Redis Connection for BullMQ

```typescript
// In app.module.ts — add BullModule global registration:

import { BullModule } from '@nestjs/bullmq';

@Module({
  imports: [
    BullModule.forRoot({
      connection: {
        host: process.env.REDIS_HOST || 'localhost',
        port: parseInt(process.env.REDIS_PORT || '6379', 10),
        password: process.env.REDIS_PASSWORD || undefined,
      },
    }),
    // ... existing modules
  ],
})
```

## 7.6 Retry Logic

| Attempt   | Delay | Total Elapsed |
| --------- | ----- | ------------- |
| 1st retry | 30s   | 30s           |
| 2nd retry | 60s   | 1.5 min       |
| 3rd retry | 120s  | 3.5 min       |

After 3 attempts: job moves to failed set. `NotificationLog` status remains `FAILED`.

---

# STEP 8 — DOCUMENT STORAGE (S3)

## 8.1 Architecture

```
┌─────────────────┐     upload      ┌──────────────────┐     putObject      ┌──────────────┐
│  DocumentAsset   │───────────────▶│  StorageService   │───────────────────▶│  AWS S3      │
│  Controller      │                │  (S3 adapter)     │                    │              │
└─────────────────┘                 └──────────────────┘                    │  Bucket:     │
                                                                            │  authentisign│
┌─────────────────┐     signed URL  ┌──────────────────┐    getSignedUrl    │  -documents  │
│  Download API    │◀───────────────│  StorageService   │◀──────────────────│              │
│  (or redirect)   │                │                    │                    └──────────────┘
└─────────────────┘                 └──────────────────┘

S3 Key Structure:
  {tenantId}/documents/{uuid}-{filename}
  {tenantId}/signed/{envelopeId}/{recipientId}-signed.pdf
  {tenantId}/certificates/{envelopeId}-certificate.pdf
```

## 8.2 S3 Adapter Implementation

```typescript
// apps/backend/src/modules/storage/storage.service.ts — replace S3 stubs:

import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

@Injectable()
export class StorageService {
  private readonly s3Client: S3Client;
  private readonly bucket: string;

  constructor(private readonly config: ConfigService) {
    this.driver = this.config.get("STORAGE_DRIVER", "local");
    this.localPath = this.config.get("STORAGE_LOCAL_PATH", "./uploads");
    this.bucket = this.config.get("AWS_S3_BUCKET", "authentisign-documents");

    if (this.driver === "s3") {
      this.s3Client = new S3Client({
        region: this.config.get("AWS_REGION", "us-east-1"),
        credentials: {
          accessKeyId: this.config.get("AWS_ACCESS_KEY_ID"),
          secretAccessKey: this.config.get("AWS_SECRET_ACCESS_KEY"),
        },
      });
    }
  }

  // Save to S3
  private async saveS3(storagePath: string, buffer: Buffer): Promise<string> {
    await this.s3Client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: storagePath,
        Body: buffer,
        ContentType: "application/pdf",
        ServerSideEncryption: "AES256", // S3 managed encryption
        Metadata: {
          "uploaded-at": new Date().toISOString(),
        },
      }),
    );
    return storagePath;
  }

  // Get from S3
  private async getS3(storagePath: string): Promise<Buffer> {
    const response = await this.s3Client.send(
      new GetObjectCommand({
        Bucket: this.bucket,
        Key: storagePath,
      }),
    );
    return Buffer.from(await response.Body.transformToByteArray());
  }

  // Delete from S3
  private async deleteS3(storagePath: string): Promise<void> {
    await this.s3Client.send(
      new DeleteObjectCommand({
        Bucket: this.bucket,
        Key: storagePath,
      }),
    );
  }

  // Generate signed URL for temporary access (15 min)
  async getSignedUrl(storagePath: string, expiresIn = 900): Promise<string> {
    if (this.driver === "local") {
      // For local, return API download URL
      return `/api/v1/storage/download?path=${encodeURIComponent(storagePath)}`;
    }

    const command = new GetObjectCommand({
      Bucket: this.bucket,
      Key: storagePath,
    });

    return getSignedUrl(this.s3Client, command, { expiresIn });
  }
}
```

## 8.3 Dependencies

```bash
npm install @aws-sdk/client-s3 @aws-sdk/s3-request-presigner
```

## 8.4 Environment Variables

```env
STORAGE_DRIVER=s3
AWS_S3_BUCKET=authentisign-documents
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=xxx
AWS_SECRET_ACCESS_KEY=xxx
```

## 8.5 Security Practices

| Practice                    | Implementation                                                                                                                |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| **Encryption at rest**      | `ServerSideEncryption: 'AES256'` on every PutObject                                                                           |
| **Encryption in transit**   | AWS SDK uses HTTPS by default                                                                                                 |
| **Signed URLs**             | 15-minute expiry for downloads. No public bucket access.                                                                      |
| **Bucket policy**           | Block all public access. IAM role with least privilege (s3:PutObject, s3:GetObject, s3:DeleteObject on specific bucket only). |
| **Tenant isolation**        | S3 key prefixed with tenantId. Service always checks tenantId before serving files.                                           |
| **Content-Type validation** | Only `application/pdf` accepted for document uploads.                                                                         |
| **Virus scanning**          | Add S3 event trigger → Lambda → ClamAV for uploaded files (Phase 4).                                                          |

---

# STEP 9 — DNS / CUSTOM DOMAIN SUPPORT

## 9.1 Current State

The Tenant model already has:

- `publicAppBaseUrl` — tenant's public app URL
- `signingRedirectBaseUrl` — custom domain for signing pages
- `allowedSigningRedirectOrigin` — origin whitelist
- `defaultSigningPathTemplate` — URL path template (e.g., `/sign/{token}`)

`signing-redirect.util.ts` already builds tenant-specific signing URLs.

## 9.2 Architecture for Full Custom Domain Support

```
┌─────────────────────────────────────────────────────────────┐
│                        DNS Flow                              │
│                                                              │
│  Tenant registers: sign.acmecorp.com                         │
│       │                                                      │
│       ▼                                                      │
│  1. Create CNAME: sign.acmecorp.com → proxy.authentisign.com │
│       │                                                      │
│       ▼                                                      │
│  2. Verify DNS (TXT record: _authentisign.sign.acmecorp.com) │
│       │                                                      │
│       ▼                                                      │
│  3. Provision SSL (Let's Encrypt / AWS ACM)                  │
│       │                                                      │
│       ▼                                                      │
│  4. Configure Nginx/Caddy to route by Host header            │
│                                                              │
└─────────────────────────────────────────────────────────────┘

Request Flow:
  https://sign.acmecorp.com/sign/{token}
       │
       ▼
  ┌──────────┐  Host: sign.acmecorp.com  ┌──────────────────┐
  │  Nginx   │──────────────────────────▶│  NestJS Backend  │
  │  (proxy) │                            │                   │
  └──────────┘                            │  Lookup tenant by │
                                          │  signingRedirect  │
                                          │  BaseUrl          │
                                          │                   │
                                          │  Serve signing    │
                                          │  page with tenant │
                                          │  branding         │
                                          └──────────────────┘
```

## 9.3 DNS Verification Endpoint

```typescript
// POST /api/v1/tenants/current/domain/verify
async verifyCustomDomain(tenantId: string) {
  const tenant = await this.prisma.tenant.findUniqueOrThrow({
    where: { id: tenantId },
  });

  const domain = new URL(tenant.signingRedirectBaseUrl).hostname;
  const txtRecord = `_authentisign.${domain}`;
  const expectedValue = `authentisign-verify=${tenantId}`;

  // DNS lookup
  const dns = require('dns').promises;
  try {
    const records = await dns.resolveTxt(txtRecord);
    const verified = records.flat().includes(expectedValue);

    await this.prisma.tenant.update({
      where: { id: tenantId },
      data: { domainVerified: verified, domainVerifiedAt: verified ? new Date() : null },
    });

    return { verified, domain, txtRecord, expectedValue };
  } catch {
    return { verified: false, domain, txtRecord, expectedValue };
  }
}
```

## 9.4 Tenant Domain Configuration

| Field                          | Purpose                 | Example                     |
| ------------------------------ | ----------------------- | --------------------------- |
| `publicAppBaseUrl`             | Main tenant portal      | `https://app.acmecorp.com`  |
| `signingRedirectBaseUrl`       | Signing page domain     | `https://sign.acmecorp.com` |
| `allowedSigningRedirectOrigin` | CORS/CSP origin         | `https://sign.acmecorp.com` |
| `defaultSigningPathTemplate`   | URL path template       | `/sign/{token}`             |
| `domainVerified` (NEW)         | DNS verification status | `true`                      |
| `domainVerifiedAt` (NEW)       | Verification timestamp  | `2026-04-02T...`            |

---

# STEP 10 — EVENT TRACKING

## 10.1 Architecture

```
┌─────────────────┐     audit event      ┌──────────────────┐
│ Domain Services  │────────────────────▶│  AuditEvent Table │
│ (already logging │                     │  (48+ actions)    │
│  via prisma)     │                     └────────┬─────────┘
└─────────────────┘                               │
                                          ┌───────▼──────────┐
         GET /envelopes/:id/timeline ────▶│  Timeline Query   │
         GET /audit?action=...     ──────▶│  (existing API)   │
         GET /events/stream        ──────▶│  SSE endpoint     │ ← NEW
                                          └──────────────────┘
```

## 10.2 Events Tenants Can Track

| Event                | Source                 | Currently Logged                      | Webhook     |
| -------------------- | ---------------------- | ------------------------------------- | ----------- |
| `envelope.created`   | `envelopes.service.ts` | ✅ `ENVELOPE_CREATED`                 | Wire needed |
| `envelope.sent`      | `envelopes.service.ts` | ✅ `ENVELOPE_SENT`                    | Wire needed |
| `envelope.viewed`    | `signing.service.ts`   | ✅ `ENVELOPE_VIEWED`                  | Wire needed |
| `envelope.signed`    | `signing.service.ts`   | ✅ `ENVELOPE_SIGNED`                  | Wire needed |
| `envelope.completed` | `signing.service.ts`   | ✅ `ENVELOPE_COMPLETED`               | Wire needed |
| `envelope.declined`  | `signing.service.ts`   | ✅ `ENVELOPE_DECLINED`                | Wire needed |
| `envelope.voided`    | `envelopes.service.ts` | ✅ `ENVELOPE_VOIDED`                  | Wire needed |
| `envelope.expired`   | Cron (NEW)             | ✅ `ENVELOPE_EXPIRED` (action exists) | Wire needed |

## 10.3 Tenant Event Dashboard

New API endpoint for aggregate event view:

```typescript
// GET /api/v1/events/summary?period=30d
async getEventSummary(tenantId: string, period: string) {
  const startDate = this.calculateStartDate(period);

  const events = await this.prisma.auditEvent.groupBy({
    by: ['action'],
    where: {
      tenantId,
      createdAt: { gte: startDate },
      action: {
        in: [
          'ENVELOPE_CREATED', 'ENVELOPE_SENT', 'ENVELOPE_VIEWED',
          'ENVELOPE_SIGNED', 'ENVELOPE_COMPLETED', 'ENVELOPE_DECLINED',
        ],
      },
    },
    _count: { id: true },
  });

  return events.map((e) => ({
    event: e.action,
    count: e._count.id,
  }));
}
```

## 10.4 Existing Capabilities

The platform already has:

- **48+ audit action types** in `AuditAction` enum
- **Per-envelope timeline** at `GET /envelopes/:id/timeline`
- **Audit page** with search, filter, and pagination
- **IP + user agent tracking** on every event
- **Correlation IDs** for cross-request tracing

What's needed:

- Wire events to webhook `dispatch()` (Step 5)
- Aggregate tenant event dashboard endpoint
- Optional: SSE real-time event stream

---

# STEP 11 — MONITORING AND OBSERVABILITY

## 11.1 Sentry Integration

```bash
npm install @sentry/nestjs @sentry/profiling-node
```

```typescript
// apps/backend/src/main.ts — add before NestFactory.create():

import * as Sentry from "@sentry/nestjs";

Sentry.init({
  dsn: process.env.SENTRY_DSN,
  environment: process.env.NODE_ENV || "development",
  tracesSampleRate: process.env.NODE_ENV === "production" ? 0.1 : 1.0,
  profilesSampleRate: 0.1,
  integrations: [
    Sentry.prismaIntegration(), // Track Prisma queries
    Sentry.httpIntegration(), // Track HTTP requests
    Sentry.expressIntegration(), // Express middleware
  ],
});
```

```typescript
// Register Sentry as global exception filter in app.module.ts:

import { SentryGlobalFilter, SentryModule } from '@sentry/nestjs/setup';
import { APP_FILTER } from '@nestjs/core';

@Module({
  imports: [
    SentryModule.forRoot(),
    // ... existing modules
  ],
  providers: [
    {
      provide: APP_FILTER,
      useClass: SentryGlobalFilter,
    },
    // ... existing providers
  ],
})
```

## 11.2 Structured Logging Enhancement

Already have nestjs-pino. Enhance with context:

```typescript
// In services, use logger with structured context:
this.logger.log({
  msg: "Envelope sent",
  tenantId,
  envelopeId,
  recipientCount: recipients.length,
  duration: Date.now() - startTime,
});
```

## 11.3 API Performance Monitoring

```typescript
// apps/backend/src/common/middleware/performance.middleware.ts

import { Injectable, NestMiddleware, Logger } from "@nestjs/common";

@Injectable()
export class PerformanceMiddleware implements NestMiddleware {
  private readonly logger = new Logger("Performance");

  use(req: any, res: any, next: () => void) {
    const start = Date.now();

    res.on("finish", () => {
      const duration = Date.now() - start;
      const level = duration > 1000 ? "warn" : "log";

      this.logger[level]({
        msg: "API request",
        method: req.method,
        url: req.originalUrl,
        status: res.statusCode,
        duration,
        tenantId: req.user?.tenantId,
        correlationId: req.headers["x-correlation-id"],
      });
    });

    next();
  }
}
```

## 11.4 Health Check Depth

```typescript
// apps/backend/src/health/health.controller.ts — enhance:

@Get('ready')
async readyCheck() {
  const checks = {
    database: await this.checkDatabase(),
    redis: await this.checkRedis(),
    storage: await this.checkStorage(),
  };

  const healthy = Object.values(checks).every((c) => c.status === 'ok');

  return {
    status: healthy ? 'ok' : 'degraded',
    timestamp: new Date().toISOString(),
    checks,
  };
}

private async checkRedis(): Promise<{ status: string }> {
  try {
    const redis = this.redisService.getClient();
    await redis.ping();
    return { status: 'ok' };
  } catch {
    return { status: 'error' };
  }
}
```

---

# STEP 12 — FRONTEND STABILITY

## 12.1 React Error Boundary

```tsx
// apps/web/src/components/ErrorBoundary.tsx

import React, { Component, ErrorInfo, ReactNode } from "react";

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, error: null };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("ErrorBoundary caught:", error, errorInfo);

    // Report to Sentry (when integrated)
    if (typeof window !== "undefined" && (window as any).Sentry) {
      (window as any).Sentry.captureException(error, {
        extra: { componentStack: errorInfo.componentStack },
      });
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        this.props.fallback || (
          <div className="flex min-h-screen items-center justify-center bg-gray-50">
            <div className="text-center p-8">
              <h1 className="text-2xl font-bold text-gray-900 mb-2">
                Something went wrong
              </h1>
              <p className="text-gray-600 mb-4">
                An unexpected error occurred. Please try refreshing the page.
              </p>
              <button
                onClick={() => {
                  this.setState({ hasError: false, error: null });
                  window.location.reload();
                }}
                className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700"
              >
                Refresh Page
              </button>
            </div>
          </div>
        )
      );
    }

    return this.props.children;
  }
}
```

## 12.2 Wrap App

```tsx
// apps/web/src/App.tsx — wrap entire app:

import { ErrorBoundary } from "./components/ErrorBoundary";

function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <QueryClientProvider client={queryClient}>
          <RouterProvider router={router} />
        </QueryClientProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
```

## 12.3 API Error Interception

```typescript
// apps/web/src/lib/api.ts — enhance error interceptor:

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;

    // Handle common API errors globally
    if (status === 401) {
      // Token expired → redirect to login
      window.location.href = "/auth/login";
    } else if (status === 403) {
      // Permission denied
      console.error("Access denied:", error.response?.data?.message);
    } else if (status === 429) {
      // Rate limited
      console.warn("Rate limited. Please wait before retrying.");
    } else if (status >= 500) {
      // Server error — report to monitoring
      console.error("Server error:", error.response?.data);
    }

    return Promise.reject(error);
  },
);
```

## 12.4 Global Unhandled Promise Rejection Handler

```typescript
// apps/web/src/main.tsx — add before ReactDOM.createRoot():

window.addEventListener("unhandledrejection", (event) => {
  console.error("Unhandled promise rejection:", event.reason);
  // Report to Sentry when available
});
```

---

# STEP 13 — SECURITY HARDENING

## 13.1 API Key Hashing

**Already implemented:** Bcrypt cost-12 hashing in `api-keys.service.ts`.

```typescript
const keyHash = await bcrypt.hash(rawKey, 12);
```

- Raw key shown only once at creation
- Only `keyPrefix` (first 12 chars) stored for lookup
- `bcrypt.compare()` for validation (timing-safe)

## 13.2 API Key Rotation

**Already implemented:** Atomic revoke + create in `rotate()` method.

Enhancement: Add forced rotation after configurable period.

```typescript
// In ApiKeyGuard — warn about keys older than 90 days
if (keyRecord.createdAt < new Date(Date.now() - 90 * 24 * 60 * 60 * 1000)) {
  response.setHeader(
    "X-API-Key-Warning",
    "Key is older than 90 days. Consider rotating.",
  );
}
```

## 13.3 Rate Limiting Enhancement

```typescript
// Separate rate limit tiers:

// Default (JWT users): 100 req/60s
ThrottlerModule.forRoot([{
  ttl: 60_000,
  limit: 100,
}]),

// API key routes: higher limit
@Throttle({ default: { ttl: 60_000, limit: 500 } })
@Controller('api/v1/envelopes')
export class EnvelopesController {}

// Public signing: lower limit
@Throttle({ default: { ttl: 60_000, limit: 20 } })
@Controller('api/v1/signing')
export class SigningController {}

// Auth endpoints: strict limit (brute force protection)
@Throttle({ default: { ttl: 60_000, limit: 5 } })
@Post('login')
async login() {}
```

## 13.4 Webhook Signature Verification

**Already implemented:** HMAC-SHA256 in `deliverWebhook()`.

Consumer verification guide for API docs:

```typescript
// Consumer-side verification (provide in API documentation):
function verifyWebhookSignature(
  payload: string,
  signature: string,
  secret: string,
): boolean {
  const [tPart, v1Part] = signature.split(",");
  const timestamp = tPart.replace("t=", "");
  const expectedSig = v1Part.replace("v1=", "");

  const computed = crypto
    .createHmac("sha256", secret)
    .update(`${timestamp}.${payload}`)
    .digest("hex");

  // Timing-safe comparison
  return crypto.timingSafeEqual(
    Buffer.from(computed, "hex"),
    Buffer.from(expectedSig, "hex"),
  );
}
```

## 13.5 Document Access Control

**Already implemented:** All document queries filter by `tenantId`. Signed documents require JWT or valid signing token.

Enhancement:

```typescript
// Add document access logging
async getDocument(tenantId: string, documentId: string, userId: string) {
  const doc = await this.prisma.envelopeDocument.findFirst({
    where: { id: documentId, envelope: { tenantId } },
  });

  if (!doc) throw new NotFoundException();

  // Log access
  await this.prisma.auditEvent.create({
    data: {
      tenantId,
      userId,
      action: 'DOCUMENT_DOWNLOADED',
      resourceType: 'document',
      resourceId: documentId,
    },
  });

  return this.storageService.getFile(doc.storagePath);
}
```

## 13.6 Summary of Security Measures

| Layer                | Current                                           | Enhancement                         |
| -------------------- | ------------------------------------------------- | ----------------------------------- |
| **Authentication**   | JWT (15m access, 7d refresh)                      | + API key guard, + key status check |
| **Authorization**    | RBAC with PermissionsGuard                        | Already solid                       |
| **Encryption**       | AES-256-GCM (signatures), bcrypt (passwords/keys) | + S3 SSE (server-side encryption)   |
| **Rate Limiting**    | Global 100/60s (in-memory)                        | + Tiered limits, + Redis-backed     |
| **Input Validation** | class-validator, whitelist mode                   | Already solid                       |
| **Headers**          | Helmet security headers                           | + CSP policy                        |
| **Logging**          | Pino JSON, credential redaction                   | + Sentry, + performance middleware  |
| **Tenant Isolation** | All queries filter by tenantId                    | Already solid                       |
| **Webhook Security** | HMAC-SHA256 signing                               | + Consumer verification docs        |
| **Audit Trail**      | 48+ actions, immutable                            | + Document access logging           |

---

# STEP 14 — JIRA DEVELOPMENT TASKS

## Phase 1 — Production Blockers

### AUTH-101: Implement API Key Authentication Guard

**Priority:** P0 — Critical
**Sprint:** 1
**Estimate:** 3 story points

**Description:**
Create an `ApiKeyGuard` that validates `X-API-Key` header on API requests. The guard must call the existing `validateKey()` method in `ApiKeysService` and check the key's status (only ACTIVE keys authenticate). Register as APP_GUARD before JwtAuthGuard.

**Acceptance Criteria:**

- [ ] `ApiKeyGuard` created at `common/guards/api-key.guard.ts`
- [ ] Guard reads `X-API-Key` header from request
- [ ] Guard calls `apiKeysService.validateKey()` for key verification
- [ ] Guard rejects keys with status !== ACTIVE (returns 401 with descriptive message)
- [ ] Guard skips routes decorated with `@Public()`
- [ ] Guard populates `request.user` with `{ tenantId, authMethod: 'api-key', apiKeyId }`
- [ ] JwtAuthGuard skips validation when `request.user.authMethod === 'api-key'`
- [ ] Guard registered in `app.module.ts` as APP_GUARD (before JwtAuthGuard)
- [ ] Unit tests: valid key, expired key, revoked key, inactive key, missing header
- [ ] Swagger `X-API-Key` header works with real authentication

**Files to modify:**

- `apps/backend/src/common/guards/api-key.guard.ts` (NEW)
- `apps/backend/src/app.module.ts`
- `apps/backend/src/modules/auth/guards/jwt-auth.guard.ts`
- `apps/backend/src/common/guards/index.ts`

---

### AUTH-102: Add ApiKeyStatus to Schema

**Priority:** P0 — Critical
**Sprint:** 1
**Estimate:** 2 story points

**Description:**
Add `ApiKeyStatus` enum and `status` field to the `ApiKey` model. Default new keys to `INACTIVE`. Existing keys should be migrated to `ACTIVE`.

**Acceptance Criteria:**

- [ ] `ApiKeyStatus` enum added: INACTIVE, ACTIVE, SUSPENDED, REVOKED
- [ ] `status` field added to ApiKey model (default: INACTIVE)
- [ ] Migration created and applied
- [ ] Existing API keys migrated to ACTIVE status
- [ ] `revoke()` method sets status to REVOKED
- [ ] `ApiKeyStatus` exported from `@signdoc/shared`

---

### WH-101: Wire Webhook Dispatch to Domain Events

**Priority:** P0 — Critical
**Sprint:** 1
**Estimate:** 5 story points

**Description:**
Install `@nestjs/event-emitter`. Add `EventEmitter2.emit()` calls to envelope, signing, and template services. Create `WebhookEventListener` that listens for events and calls `webhooksService.dispatch()`.

**Acceptance Criteria:**

- [ ] `@nestjs/event-emitter` installed and registered in AppModule
- [ ] `EventEmitter2` injected in EnvelopesService, SigningService, TemplatesService
- [ ] Events emitted: `envelope.created`, `envelope.sent`, `envelope.viewed`, `envelope.signed`, `envelope.completed`, `envelope.declined`, `envelope.voided`
- [ ] `WebhookEventListener` created with `@OnEvent()` handlers
- [ ] Listener calls `webhooksService.dispatch()` for each event
- [ ] Webhook deliveries created in WebhookDelivery table
- [ ] Integration test: create webhook subscription → send envelope → verify delivery created

---

### ENV-101: Implement Envelope Expiration

**Priority:** P0 — Critical
**Sprint:** 1
**Estimate:** 3 story points

**Description:**
Add `@nestjs/schedule` cron job to auto-expire envelopes past `expiresAt`. Add expiration validation to signing endpoints.

**Acceptance Criteria:**

- [ ] `ScheduleModule` registered in AppModule
- [ ] `EnvelopeExpirationService` with `@Cron(EVERY_5_MINUTES)` handler
- [ ] Cron finds envelopes where `expiresAt <= now()` and status IN (SENT, DELIVERED, IN_PROGRESS)
- [ ] Updates status to EXPIRED, creates audit event, emits `envelope.expired` event
- [ ] `signing.service.ts`: `startSession()` throws 410 Gone if envelope expired
- [ ] `signing.service.ts`: `submitFieldValues()` throws 410 Gone if envelope expired
- [ ] Unit tests for cron job and signing validation

---

### EMAIL-101: Implement BullMQ Email Queue

**Priority:** P1 — High
**Sprint:** 2
**Estimate:** 5 story points

**Description:**
Replace synchronous SendGrid calls with BullMQ queue. Create email worker processor.

**Acceptance Criteria:**

- [ ] BullMQ global configuration in `app.module.ts` (Redis connection)
- [ ] `email` queue registered in NotificationsModule
- [ ] `EmailProcessor` created with retry logic (3 attempts, exponential backoff)
- [ ] All `sendEmail()` calls replaced with `emailQueue.add()`
- [ ] `NotificationLog` status updated by worker (PENDING → SENT | FAILED)
- [ ] API endpoints return immediately (non-blocking)
- [ ] Worker processes emails from Redis queue
- [ ] Failed emails logged with error details

---

### STOR-101: Implement S3 Storage Adapter

**Priority:** P1 — High
**Sprint:** 2
**Estimate:** 5 story points

**Description:**
Replace S3 stubs in `StorageService` with actual AWS SDK implementation.

**Acceptance Criteria:**

- [ ] `@aws-sdk/client-s3` and `@aws-sdk/s3-request-presigner` installed
- [ ] `saveS3()` — PutObject with AES256 server-side encryption
- [ ] `getS3()` — GetObject with buffer conversion
- [ ] `deleteS3()` — DeleteObject
- [ ] `getSignedUrl()` — generates 15-minute presigned download URLs
- [ ] S3 key structure: `{tenantId}/{type}/{filename}`
- [ ] Environment variables: `AWS_S3_BUCKET`, `AWS_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`
- [ ] Health check includes S3 connectivity probe
- [ ] Integration test with localstack or S3

---

### MON-101: Integrate Sentry Error Monitoring

**Priority:** P1 — High
**Sprint:** 2
**Estimate:** 2 story points

**Description:**
Add Sentry SDK to backend and frontend for error tracking and performance monitoring.

**Acceptance Criteria:**

- [ ] `@sentry/nestjs` installed in backend
- [ ] Sentry initialized in `main.ts` before NestFactory.create
- [ ] `SentryGlobalFilter` registered as APP_FILTER
- [ ] Prisma and HTTP integrations enabled
- [ ] Frontend: `@sentry/react` installed
- [ ] Sentry initialized in `main.tsx`
- [ ] Environment: `SENTRY_DSN` env var
- [ ] Traces sample rate: 10% prod, 100% dev
- [ ] Verify errors appear in Sentry dashboard

---

### FE-101: Implement React Error Boundaries

**Priority:** P1 — High
**Sprint:** 2
**Estimate:** 2 story points

**Description:**
Create React ErrorBoundary component and wrap App. Add global unhandled rejection handler.

**Acceptance Criteria:**

- [ ] `ErrorBoundary` component created at `components/ErrorBoundary.tsx`
- [ ] Catches React rendering errors with fallback UI
- [ ] Reports errors to Sentry (when available)
- [ ] Refresh button to recover from errors
- [ ] Wraps top-level App component
- [ ] `unhandledrejection` event listener added in `main.tsx`
- [ ] 401 responses globally redirect to login
- [ ] 429 responses show rate limit warning

---

## Phase 2 — Core SaaS Infrastructure

### BILL-101: Implement Stripe Billing Integration

**Priority:** P0 — Critical
**Sprint:** 3-4
**Estimate:** 13 story points

**Description:**
Create billing module with Stripe integration. Handle subscription lifecycle via Stripe webhooks.

**Acceptance Criteria:**

- [ ] Database models: BillingPlan, Subscription, Invoice, UsageRecord
- [ ] Prisma migration created and applied
- [ ] `stripe` npm package installed
- [ ] BillingModule with service, controller, DTOs
- [ ] `POST /billing/checkout` — creates Stripe checkout session
- [ ] `POST /billing/portal` — opens Stripe customer portal
- [ ] `GET /billing/subscription` — returns current subscription
- [ ] `GET /billing/plans` — lists available plans
- [ ] `GET /billing/invoices` — lists tenant invoices
- [ ] `POST /billing/webhooks/stripe` — handles Stripe events (public, raw body)
- [ ] Webhook events handled: `checkout.session.completed`, `invoice.paid`, `invoice.payment_failed`, `customer.subscription.updated`, `customer.subscription.deleted`
- [ ] `checkout.session.completed` → activates tenant API keys
- [ ] `invoice.payment_failed` → marks subscription PAST_DUE
- [ ] `customer.subscription.deleted` → suspends API keys
- [ ] Stripe webhook signature verification
- [ ] Frontend billing settings page

---

### BILL-102: API Key Activation via Payment

**Priority:** P0 — Critical
**Sprint:** 4
**Estimate:** 3 story points

**Description:**
Connect billing system to API key status. New keys are INACTIVE until first payment.

**Acceptance Criteria:**

- [ ] New API keys created with `status: INACTIVE`
- [ ] `checkout.session.completed` handler activates all INACTIVE keys for tenant
- [ ] `invoice.payment_failed` handler suspends ACTIVE keys (after grace period)
- [ ] `customer.subscription.deleted` handler suspends all keys
- [ ] ApiKeyGuard rejects INACTIVE keys with message "Complete payment to activate"
- [ ] Frontend shows key status badge (Active/Inactive/Suspended)
- [ ] Frontend shows "Activate" button linking to billing page

---

### CACHE-101: Redis Caching + Distributed Rate Limiting

**Priority:** P1 — High
**Sprint:** 5
**Estimate:** 5 story points

**Acceptance Criteria:**

- [ ] `@nestjs/cache-manager` + `cache-manager-ioredis-yet` installed
- [ ] CacheModule registered globally with Redis connection
- [ ] Tenant config cached (5 min TTL)
- [ ] User permissions cached (5 min TTL)
- [ ] ThrottlerModule configured with Redis storage
- [ ] Rate limits survive across multiple server instances

---

### WH-102: Webhook Frontend - Edit, History, Test

**Priority:** P1 — High
**Sprint:** 5
**Estimate:** 5 story points

**Acceptance Criteria:**

- [ ] Edit webhook form (URL, events, description, active toggle)
- [ ] Webhook detail page with delivery history table
- [ ] Test delivery button (calls `POST /webhooks/:id/test`)
- [ ] Retry button on failed deliveries (calls `POST /webhooks/:id/deliveries/:did/retry`)
- [ ] Delivery status badges (delivered, failed, pending retry)
- [ ] API methods added: `webhooksApi.test()`, `webhooksApi.getDeliveries()`, `webhooksApi.retry()`

---

### EXP-101: Data Export (CSV)

**Priority:** P2 — Medium
**Sprint:** 5
**Estimate:** 3 story points

**Acceptance Criteria:**

- [ ] `GET /audit/export?format=csv` — exports audit log as CSV
- [ ] `GET /reports/envelope-stats/export?format=csv` — exports report
- [ ] CSV streaming (not loading entire dataset into memory)
- [ ] Respects existing filters (action, date range, resource)
- [ ] Frontend download buttons on audit page and reports page

---

## Phase 3 — Missing Platform Features

### SSO-101: Google/Microsoft OAuth

**Estimate:** 8 points | **Sprint:** 6-7

### GDPR-101: Data Export and Erasure

**Estimate:** 8 points | **Sprint:** 7

### SEARCH-101: PostgreSQL Full-Text Search

**Estimate:** 5 points | **Sprint:** 8

### BULK-101: Bulk Envelope Operations

**Estimate:** 5 points | **Sprint:** 8

### REPORT-101: Advanced Analytics Dashboard

**Estimate:** 8 points | **Sprint:** 9

### DNS-101: DNS Verification + SSL Provisioning

**Estimate:** 5 points | **Sprint:** 9

---

## Phase 4 — Enterprise Improvements

### I18N-101: Internationalization Framework

**Estimate:** 13 points | **Sprint:** 10-11

### FF-101: Feature Flag System

**Estimate:** 5 points | **Sprint:** 11

### OTEL-101: OpenTelemetry Distributed Tracing

**Estimate:** 5 points | **Sprint:** 12

### TEST-101: E2E Signing Flow Test Suite

**Estimate:** 8 points | **Sprint:** 12

### SEC-101: SMS Signer Authentication

**Estimate:** 5 points | **Sprint:** 13

### PERF-101: k6 Load Testing Suite

**Estimate:** 5 points | **Sprint:** 13

---

# STEP 15 — FINAL DEVELOPMENT CHECKLIST

## Phase 1 — Production Blockers

- [ ] `AUTH-101` — API key authentication guard
- [ ] `AUTH-102` — Add ApiKeyStatus to schema + migration
- [ ] `WH-101` — Wire webhook dispatch to domain events
- [ ] `ENV-101` — Envelope expiration cron + signing validation
- [ ] `EMAIL-101` — BullMQ email queue + worker
- [ ] `STOR-101` — S3 storage adapter
- [ ] `MON-101` — Sentry error monitoring (backend + frontend)
- [ ] `FE-101` — React error boundaries + global error handling

## Phase 2 — Core SaaS Infrastructure

- [ ] `BILL-101` — Stripe billing integration (checkout, portal, webhooks)
- [ ] `BILL-102` — API key activation via payment
- [ ] `CACHE-101` — Redis caching + distributed rate limiting
- [ ] `WH-102` — Webhook frontend (edit, history, test, retry)
- [ ] `EXP-101` — Data export (CSV for audit + reports)

## Phase 3 — Missing Platform Features

- [ ] `SSO-101` — Google/Microsoft OAuth
- [ ] `GDPR-101` — Data export and right-to-erasure
- [ ] `SEARCH-101` — PostgreSQL full-text search
- [ ] `BULK-101` — Bulk envelope operations
- [ ] `REPORT-101` — Advanced analytics dashboard
- [ ] `DNS-101` — DNS verification + SSL provisioning

## Phase 4 — Enterprise Improvements

- [ ] `I18N-101` — Internationalization framework
- [ ] `FF-101` — Feature flag system
- [ ] `OTEL-101` — OpenTelemetry distributed tracing
- [ ] `TEST-101` — E2E signing flow test suite
- [ ] `SEC-101` — SMS signer authentication
- [ ] `PERF-101` — k6 load testing suite

---

## Dependencies

```
npm install packages needed per phase:

Phase 1:
  @nestjs/event-emitter          # Webhook event wiring
  @nestjs/schedule               # Envelope expiration cron
  @sentry/nestjs                 # Error monitoring (backend)
  @sentry/react                  # Error monitoring (frontend)

Phase 2:
  stripe                         # Billing
  @aws-sdk/client-s3             # S3 storage
  @aws-sdk/s3-request-presigner  # Signed URLs
  @nestjs/cache-manager          # Redis caching
  cache-manager-ioredis-yet      # Redis cache store

Phase 3:
  passport-google-oauth20        # Google OAuth
  passport-microsoft             # Microsoft OAuth

Already installed (unused):
  @nestjs/bullmq                 # Queue (wire in Phase 1)
  bullmq                         # Queue workers
  ioredis                        # Redis client
```

---

## Environment Variables to Add

```env
# Phase 1
SENTRY_DSN=https://xxx@sentry.io/xxx
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=

# Phase 2
STRIPE_SECRET_KEY=sk_xxx
STRIPE_WEBHOOK_SECRET=whsec_xxx
STRIPE_PUBLISHABLE_KEY=pk_xxx
AWS_S3_BUCKET=authentisign-documents
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=xxx
AWS_SECRET_ACCESS_KEY=xxx

# Phase 3
GOOGLE_CLIENT_ID=xxx
GOOGLE_CLIENT_SECRET=xxx
MICROSOFT_CLIENT_ID=xxx
MICROSOFT_CLIENT_SECRET=xxx
```

---

_End of Production Readiness Plan_
