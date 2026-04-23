# AuthentiSign Platform — Comprehensive Feature Audit

> **Generated:** June 2025 | **Scope:** Full codebase analysis | **Role:** Senior Product Architect

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [Implemented Features](#2--implemented-features)
3. [Partially Implemented Features](#3-️-partially-implemented-features)
4. [Missing Features](#4--missing-features)
5. [Recommended Features for Production](#5--recommended-features-for-production)
6. [Development Checklist](#6--development-checklist)
7. [Architecture Suggestions](#7--architecture-suggestions)

---

## 1. Executive Summary

| Metric                       | Count                                    |
| ---------------------------- | ---------------------------------------- |
| **Fully Implemented**        | 18 feature areas                         |
| **Partially Implemented**    | 8 feature areas                          |
| **Missing / Not Started**    | 12 feature areas                         |
| **Production-Blocking Gaps** | 7 critical issues                        |
| **API Endpoints**            | 60+ routes across 16 modules             |
| **Database Models**          | 22+ tables                               |
| **Test Suites**              | 13 suites, 67 tests (backend + frontend) |

**Platform Maturity: ~65% toward production-ready MVP**

The core signing workflow (template → envelope → sign → complete) is functional. Multi-tenant isolation, RBAC, audit logging, and MFA are solid. Critical gaps exist in billing, API key authentication, webhook delivery wiring, background job processing, and cloud storage.

---

## 2. ✅ Implemented Features

### 2.1 Authentication & Authorization

| Feature                     | Status  | Details                                                                                                                                |
| --------------------------- | ------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Email/password registration | ✅ Done | `POST /auth/register` — creates user + tenant + 3 default roles (ADMIN, MEMBER, VIEWER) in a single transaction                        |
| Login with JWT              | ✅ Done | `POST /auth/login` — returns `accessToken` (15m) + `refreshToken` (7d), payload includes `userId`, `tenantId`, `role`, `permissions[]` |
| Token refresh               | ✅ Done | `POST /auth/refresh` — rotates refresh token                                                                                           |
| Global JWT guard            | ✅ Done | All routes require JWT by default; use `@Public()` to bypass                                                                           |
| Permission-based access     | ✅ Done | `@RequirePermissions('code')` decorator + `PermissionsGuard` as APP_GUARD                                                              |
| Password reset              | ✅ Done | Request + complete flow with email verification codes                                                                                  |

### 2.2 Multi-Tenant Architecture

| Feature                         | Status  | Details                                                                                                 |
| ------------------------------- | ------- | ------------------------------------------------------------------------------------------------------- |
| Tenant creation on registration | ✅ Done | Each registration creates an isolated tenant with default roles                                         |
| Tenant isolation                | ✅ Done | All queries filter by `tenantId` from JWT via `@CurrentTenantId()` decorator                            |
| Tenant admin panel              | ✅ Done | `GET/PATCH /tenants/current` — name, domain, settings, security policy                                  |
| Super-admin management          | ✅ Done | Cross-tenant operations: suspend, activate, delete tenants; manage users, API keys; `SuperAdminGuard`   |
| Tenant security policy          | ✅ Done | `TenantSecurityPolicy` model: password rules, session timeout, MFA requirements, IP whitelisting fields |
| Tenant status lifecycle         | ✅ Done | ACTIVE → SUSPENDED → DEACTIVATED (with super-admin controls)                                            |

### 2.3 Organization Branding

| Feature        | Status  | Details                                                                                                                                                               |
| -------------- | ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Branding model | ✅ Done | `TenantBranding` — 12+ fields: logoUrl, brandName, primaryColor, secondaryColor, accentColor, companyName, emailHeader/Banner/Footer, portalTitle/Subtitle, customCss |
| Branding API   | ✅ Done | `PATCH /tenants/current/branding` with file upload support                                                                                                            |
| Branding UI    | ✅ Done | `SettingsPage.tsx` — visual branding editor                                                                                                                           |

### 2.4 Custom Domain / DNS Routing

| Feature                  | Status  | Details                                                                                                                     |
| ------------------------ | ------- | --------------------------------------------------------------------------------------------------------------------------- |
| Tenant URL configuration | ✅ Done | `publicAppBaseUrl`, `signingRedirectBaseUrl`, `allowedSigningRedirectOrigin`, `defaultSigningPathTemplate` fields on Tenant |
| Signing URL routing      | ✅ Done | `signing-redirect.util.ts` validates origin + builds tenant-specific signing links                                          |
| Settings UI              | ✅ Done | `SettingsPage.tsx` allows editing all domain fields                                                                         |

### 2.5 RBAC (Role-Based Access Control)

| Feature                    | Status  | Details                                                                             |
| -------------------------- | ------- | ----------------------------------------------------------------------------------- |
| Role CRUD                  | ✅ Done | Per-tenant roles with `isSystem` flag for built-in roles (ADMIN, MEMBER, VIEWER)    |
| Permission model           | ✅ Done | Global permission codes (e.g., `audit.read`, `envelopes.create`, `webhooks.delete`) |
| Role-permission assignment | ✅ Done | `POST /roles/:id/permissions` — many-to-many junction                               |
| System role protection     | ✅ Done | Cannot delete/modify system roles                                                   |
| User role assignment       | ✅ Done | `UserTenantMembership` — user ↔ role per tenant                                     |
| Frontend route guards      | ✅ Done | `<ProtectedRoute>`, `<PermissionRoute>` components                                  |

### 2.6 User Management

| Feature                     | Status  | Details                                                         |
| --------------------------- | ------- | --------------------------------------------------------------- |
| User CRUD                   | ✅ Done | `GET/POST /users`, `GET/PATCH /users/:id` — tenant-scoped       |
| User invitation             | ✅ Done | `POST /users/invite` — sends email + creates pending membership |
| User disable/enable         | ✅ Done | Soft disable via status field                                   |
| Super-admin user management | ✅ Done | Promote/demote, cross-tenant user actions                       |

### 2.7 MFA / Two-Factor Authentication

| Feature                | Status  | Details                                                    |
| ---------------------- | ------- | ---------------------------------------------------------- |
| TOTP enrollment        | ✅ Done | `POST /mfa/enroll` generates QR code + secret              |
| TOTP verification      | ✅ Done | `POST /mfa/verify` validates code + activates MFA          |
| Recovery codes         | ✅ Done | Generated on enrollment, one-time use                      |
| MFA disable            | ✅ Done | `DELETE /mfa/disable`                                      |
| MFA status check       | ✅ Done | `GET /mfa/status`                                          |
| Tenant MFA enforcement | ✅ Done | `TenantSecurityPolicy.mfaRequired` + `mfaRequiredForAdmin` |
| Auth integration       | ✅ Done | Short-lived MFA challenge token if MFA enabled             |
| Settings UI            | ✅ Done | `MfaSettingsPage.tsx`                                      |

### 2.8 Template Management

| Feature                       | Status  | Details                                                                                                                  |
| ----------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------ |
| Template CRUD                 | ✅ Done | Create, read, update, delete (soft)                                                                                      |
| PDF overlay mode              | ✅ Done | Upload PDF, place fields on top                                                                                          |
| Builder mode                  | ✅ Done | HTML-based template builder                                                                                              |
| 14 field types                | ✅ Done | signature, initials, date_signed, text, checkbox, radio, dropdown, name, email, company, title, phone, attachment, stamp |
| Multi-signer field assignment | ✅ Done | Color-coded signer roles (signer_1 through signer_3, approver_1) with visual picker                                      |
| Versioning                    | ✅ Done | Auto-increment version numbers, version history                                                                          |
| Publishing workflow           | ✅ Done | Draft → Published (only one published version at a time)                                                                 |
| Archiving/Unarchiving         | ✅ Done | Soft archive with restore capability                                                                                     |
| Template cloning              | ✅ Done | `POST /templates/:id/clone`                                                                                              |
| Merge fields                  | ✅ Done | Template-level merge field definitions                                                                                   |
| Components                    | ✅ Done | Reusable field groups                                                                                                    |
| Normalized coordinates        | ✅ Done | Fields stored as percentages for resolution independence                                                                 |

### 2.9 Document Assets

| Feature               | Status  | Details                                                        |
| --------------------- | ------- | -------------------------------------------------------------- |
| PDF upload            | ✅ Done | `POST /document-assets/upload` — 25MB max, checksum validation |
| Page extraction       | ✅ Done | pdf-lib extracts page count + dimensions                       |
| Tenant-scoped storage | ✅ Done | Files stored at `{tenantId}/documents/{filename}`              |
| Asset listing         | ✅ Done | `GET /document-assets` — paginated                             |

### 2.10 Envelope Workflow

| Feature                | Status  | Details                                                                                          |
| ---------------------- | ------- | ------------------------------------------------------------------------------------------------ |
| Envelope creation      | ✅ Done | From template, with recipients, routing order, expiration date                                   |
| Recipient management   | ✅ Done | Types: SIGNER, APPROVER, CC, VIEWER; status tracking per recipient                               |
| Sequential routing     | ✅ Done | `routingOrder` field on recipients; enforced during signing                                      |
| Sending                | ✅ Done | `POST /envelopes/:id/send` — generates per-recipient tokens (72h TTL), sends email notifications |
| Status tracking        | ✅ Done | DRAFT → SENT → IN_PROGRESS → COMPLETED (transitions enforced)                                    |
| Voiding                | ✅ Done | `POST /envelopes/:id/void` with reason                                                           |
| Reminders              | ✅ Done | `POST /envelopes/:id/remind` — re-sends notification                                             |
| Timeline               | ✅ Done | `GET /envelopes/:id/timeline` — ordered event history                                            |
| Envelope listing       | ✅ Done | Paginated, filterable by status                                                                  |
| Per-recipient download | ✅ Done | `GET /envelopes/:id/download/:recipientId` — separate PDF per signer                             |
| Combined download      | ✅ Done | `GET /envelopes/:id/download` — all signatures on one document                                   |

### 2.11 Public Signing

| Feature              | Status  | Details                                                             |
| -------------------- | ------- | ------------------------------------------------------------------- |
| Token-based sessions | ✅ Done | `GET /signing/session/:token` — public, no JWT required             |
| Field rendering      | ✅ Done | Returns template fields filtered by signer's `recipientRole`        |
| Field submission     | ✅ Done | `POST /signing/session/:token/fields` — validates required fields   |
| Signature capture    | ✅ Done | Signature data encrypted AES-256-GCM at rest                        |
| Session completion   | ✅ Done | `POST /signing/session/:token/complete` — marks recipient as signed |
| Decline flow         | ✅ Done | `POST /signing/session/:token/decline` with reason                  |
| Auto-completion      | ✅ Done | When all required signers complete, envelope auto-completes         |

### 2.12 Embedded Signing

| Feature                  | Status  | Details                                                             |
| ------------------------ | ------- | ------------------------------------------------------------------- |
| Embed session creation   | ✅ Done | `POST /embed/sessions` — generates iframe-safe token (15min TTL)    |
| CSP configuration        | ✅ Done | Dynamic `frame-ancestors` per request                               |
| postMessage events       | ✅ Done | `POST /embed/sessions/:token/events` — client-to-host communication |
| Embed session validation | ✅ Done | `GET /embed/sessions/:token`                                        |

### 2.13 Certificate Generation

| Feature                 | Status  | Details                                                             |
| ----------------------- | ------- | ------------------------------------------------------------------- |
| Signing certificate PDF | ✅ Done | Generated PDF with signer evidence (names, emails, IPs, timestamps) |
| HMAC-SHA512 seal        | ✅ Done | Tamper-evident seal embedded in certificate                         |
| Audit trail inclusion   | ✅ Done | Certificate includes signing event history                          |

### 2.14 Email Notifications

| Feature                    | Status  | Details                                                         |
| -------------------------- | ------- | --------------------------------------------------------------- |
| SendGrid integration       | ✅ Done | `@sendgrid/mail` 8.1.6                                          |
| Signing invitation         | ✅ Done | `sendEnvelopeSentNotification()`                                |
| Reminder emails            | ✅ Done | `sendReminder()`                                                |
| User invitation            | ✅ Done | `sendInviteNotification()`                                      |
| Email verification         | ✅ Done | `sendVerificationEmail()` with codes                            |
| Notification logging       | ✅ Done | `NotificationLog` table — status tracking (pending/sent/failed) |
| Per-tenant email templates | ✅ Done | `EmailTemplate` model — customizable per tenant/category        |

### 2.15 Audit Logging

| Feature                 | Status  | Details                                                                                 |
| ----------------------- | ------- | --------------------------------------------------------------------------------------- |
| 48+ action types        | ✅ Done | User, Tenant, Template, Envelope, Document, Signing, Webhook, API Key, Approval actions |
| Immutable append-only   | ✅ Done | Events cannot be edited or deleted                                                      |
| Tenant-scoped queries   | ✅ Done | Filtered by JWT `tenantId`                                                              |
| Filterable API          | ✅ Done | Filter by action, resourceType, resourceId, date range                                  |
| IP + user agent capture | ✅ Done | Request metadata stored                                                                 |
| Correlation IDs         | ✅ Done | Cross-request tracing                                                                   |
| Frontend audit page     | ✅ Done | Search, filter, paginate with table view                                                |
| Indexed queries         | ✅ Done | Indexes on tenantId, action, resourceType, createdAt, correlationId                     |

### 2.16 Rate Limiting

| Feature                | Status  | Details                                                            |
| ---------------------- | ------- | ------------------------------------------------------------------ |
| Global throttle        | ✅ Done | `ThrottlerGuard` as APP_GUARD — 100 req/60s (configurable via env) |
| Per-route override     | ✅ Done | `@Throttle()` and `@SkipThrottle()` decorators                     |
| Health endpoint bypass | ✅ Done | Health routes skip throttling                                      |

### 2.17 API Documentation

| Feature                   | Status  | Details                                   |
| ------------------------- | ------- | ----------------------------------------- |
| Swagger/OpenAPI           | ✅ Done | Auto-generated at `/docs`                 |
| Bearer auth configured    | ✅ Done | JWT auth in Swagger UI                    |
| API key header configured | ✅ Done | `X-API-Key` in Swagger UI                 |
| Controller annotations    | ✅ Done | `@ApiTags`, `@ApiOperation` on all routes |

### 2.18 Reports / Analytics

| Feature          | Status  | Details                                               |
| ---------------- | ------- | ----------------------------------------------------- |
| Envelope stats   | ✅ Done | `GET /reports/envelope-stats` — count by status       |
| Signing activity | ✅ Done | `GET /reports/signing-activity` — 30-day daily trends |
| Template usage   | ✅ Done | `GET /reports/template-usage` — per-template counts   |

---

## 3. ⚠️ Partially Implemented Features

### 3.1 API Key Authentication — ⚠️ CRITICAL

**What exists:**

- Full CRUD: `POST/GET /api-keys`, `DELETE /api-keys/:id`
- Cryptographic generation (`sdak_` prefix, bcrypt hashed)
- Key rotation (atomic revoke + create)
- Tenant-scoped, audit logged
- `validateKey()` method in service

**What's missing:**

- **No `ApiKeyStrategy` or `ApiKeyAuthGuard`** — the `validateKey()` method exists but no guard/strategy calls it
- JWT is the ONLY authentication mechanism that actually works
- `X-API-Key` header is configured in Swagger but never processed by any guard
- Frontend missing rotation button (backend endpoint exists)

**Impact:** API keys can be generated and stored but **cannot authenticate any request**. This is the single largest functional gap.

---

### 3.2 Webhook Delivery — ⚠️ CRITICAL

**What exists:**

- Full CRUD for webhook subscriptions
- 13+ subscribable events (envelope._, recipient._, template._, approval._, signer.\*)
- HMAC-SHA256 signature computation with `X-Webhook-Signature`, `X-Webhook-Id` headers
- Retry worker with exponential backoff (1m, 5m, 15m, 1h, 4h — max 5 attempts)
- Test endpoint: `POST /webhooks/:id/test`
- WebhookDelivery model with full lifecycle tracking

**What's missing:**

- **`dispatch()` is NEVER CALLED** — the method is defined but zero modules invoke it
- Envelope, signing, template modules create audit events but never trigger webhook delivery
- No event listener or observer pattern wired between domain events and webhook dispatch

**Impact:** Webhooks can be configured and tested but will never fire for real events.

---

### 3.3 Background Job Processing — ⚠️

**What exists:**

- `@nestjs/bullmq` 10.1.0, `bullmq` 5.4.0, `ioredis` 5.3.2 installed
- Webhook retry uses `setInterval` polling (30s interval, in-process)

**What's missing:**

- No BullMQ queues registered in any module
- No job processors defined
- No queue dashboard (e.g., Bull Board)
- Email sending is synchronous (blocks API response)
- No scheduled/cron jobs

---

### 3.4 Envelope Expiration — ⚠️

**What exists:**

- `expiresAt` field on Envelope model
- UI date picker for envelope expiration
- `ENVELOPE_EXPIRED` audit action defined

**What's missing:**

- No cron job/scheduler to auto-expire envelopes past their deadline
- No validation prevents signing after `expiresAt` deadline
- Expiration is purely informational

---

### 3.5 Storage — ⚠️

**What exists:**

- `StorageService` abstraction layer with `STORAGE_DRIVER` config
- Local filesystem fully working (`{tenantId}/documents/{filename}`)

**What's missing:**

- S3 adapter logs "S3 storage not implemented yet"
- No Azure Blob, GCS, or other cloud storage
- No CDN integration
- No file lifecycle/retention policies

---

### 3.6 Health Checks — ⚠️

**What exists:**

- `GET /health` — static OK response
- `GET /health/ready` — DB connectivity check (`SELECT 1`)

**What's missing:**

- Redis connectivity probe
- Storage system check
- Queue/job processor health
- Memory/CPU metrics
- External dependency checks (SendGrid, etc.)

---

### 3.7 Webhook Frontend — ⚠️

**What exists:**

- Create webhook (modal form with event checkboxes)
- List webhooks (table view)
- Delete webhook

**What's missing:**

- Edit/update webhook UI
- View delivery history
- Test delivery button
- Retry delivery UI
- `test()` and `retry()` methods missing in frontend API wrapper

---

### 3.8 Reports / Analytics — ⚠️

**What exists:**

- 3 basic endpoints (envelope stats, signing activity, template usage)

**What's missing:**

- CSV/PDF export
- Custom date range parameters
- Advanced filtering/grouping
- Custom dashboards
- BI tool integration

---

## 4. ❌ Missing Features

### 4.1 Billing / Payments — ❌ CRITICAL

- No Stripe or any payment provider integration
- No `Subscription`, `BillingPlan`, `Invoice`, `Payment` database models
- No usage metering or consumption tracking
- No pricing tiers (Starter / Pro / Enterprise)
- No trial period management
- No payment method management
- Only manual tenant activation via super-admin

### 4.2 Error Monitoring — ❌

- No Sentry, Datadog, New Relic, or OpenTelemetry
- No centralized error aggregation
- No performance tracing/APM
- Only basic pino logging (JSON prod, pino-pretty dev)

### 4.3 SSO / OAuth — ❌

- No Google, Microsoft, Okta, or SAML integration
- Email/password only
- No social login
- No enterprise SSO federation

### 4.4 i18n / Localization — ❌

- All strings hardcoded in English
- No i18n framework (react-intl, i18next, etc.)
- No locale-aware date/number formatting
- Email templates are English only

### 4.5 GDPR / Privacy Compliance — ❌

- No data export (right of access)
- No right-to-erasure (data deletion workflow)
- No consent tracking
- No data processing agreements
- No cookie consent management

### 4.6 Full-Text Search — ❌

- Simple `LIKE` via Prisma `contains`
- No PostgreSQL `tsvector`/`tsquery`
- No Elasticsearch, Meilisearch, or Typesense

### 4.7 Bulk Operations — ❌

- No bulk envelope send/void
- No bulk template actions
- No batch user operations

### 4.8 Data Export — ❌

- No CSV export for audit logs, reports, or envelope lists
- No PDF report generation
- No scheduled report delivery

### 4.9 Frontend Error Boundary — ❌

- No React Error Boundary for crash recovery
- No error reporting to backend
- Unhandled promise rejections can crash SPA

### 4.10 Load / Contract Testing — ❌

- No k6, Artillery, or similar load testing
- No Pact or contract testing
- No E2E for full signing flow (template → send → sign → complete)

### 4.11 Feature Flags — ❌

- No LaunchDarkly, Flagsmith, or custom flag system
- No gradual rollout capability
- No A/B testing infrastructure

### 4.12 Redis Caching — ❌

- Redis config exists (`REDIS_HOST/PORT`)
- No `CacheModule` registered
- No session cache, no query cache
- Rate limiter uses in-memory store only

---

## 5. 🚀 Recommended Features for Production

### Priority 1 — Production Blockers (Must fix before launch)

| #   | Feature                               | Why                                                                    | Effort   |
| --- | ------------------------------------- | ---------------------------------------------------------------------- | -------- |
| 1   | **Wire API key authentication guard** | Keys exist but can't authenticate — false security promise             | 2-3 days |
| 2   | **Wire webhook dispatch calls**       | Webhooks configured but never fire — breaking integration contracts    | 2-3 days |
| 3   | **Implement envelope expiration**     | `expiresAt` stored but never enforced — signers can sign past deadline | 1-2 days |
| 4   | **Move email to async queue**         | Synchronous SMTP blocks API responses; timeouts risk                   | 2-3 days |
| 5   | **Implement S3 storage**              | Local filesystem won't survive container restarts or scale             | 3-5 days |
| 6   | **Add error monitoring (Sentry)**     | Zero visibility into production errors                                 | 1-2 days |
| 7   | **Frontend error boundaries**         | SPA crashes with no recovery or reporting                              | 1 day    |

### Priority 2 — Business Critical (Within first quarter)

| #   | Feature                               | Why                                                                   | Effort    |
| --- | ------------------------------------- | --------------------------------------------------------------------- | --------- |
| 8   | **Billing / Stripe integration**      | No revenue collection without it                                      | 2-3 weeks |
| 9   | **SSO / OAuth (Google, Microsoft)**   | Enterprise customers require it                                       | 1-2 weeks |
| 10  | **Distributed rate limiting (Redis)** | In-memory throttler won't work with multiple instances                | 2-3 days  |
| 11  | **Redis caching layer**               | Reduce DB load for frequent queries (user permissions, tenant config) | 3-5 days  |
| 12  | **Webhook frontend completion**       | Edit, delivery history, test, retry UI                                | 3-5 days  |
| 13  | **Data export (CSV/PDF)**             | Compliance + admin usability                                          | 3-5 days  |
| 14  | **E2E test suite**                    | No test coverage for full signing workflow                            | 1-2 weeks |

### Priority 3 — Enterprise Features (Roadmap)

| #   | Feature                 | Why                                          | Effort    |
| --- | ----------------------- | -------------------------------------------- | --------- |
| 15  | **GDPR compliance**     | Required for EU customers                    | 2-3 weeks |
| 16  | **i18n / Localization** | Multi-language support for global deployment | 2-3 weeks |
| 17  | **Full-text search**    | Better UX for finding envelopes/templates    | 1 week    |
| 18  | **Bulk operations**     | Admin productivity for high-volume tenants   | 1-2 weeks |
| 19  | **Feature flags**       | Safe gradual rollout, A/B testing            | 1 week    |
| 20  | **Advanced analytics**  | Custom dashboards, trend analysis, BI export | 2-3 weeks |

---

## 6. 📋 Development Checklist

### Authentication & Security

- [x] Email/password registration
- [x] JWT login + refresh tokens
- [x] Global JWT guard
- [x] Permission-based access control (RBAC)
- [x] Password reset flow
- [x] MFA / TOTP enrollment + enforcement
- [x] Recovery codes
- [x] Rate limiting (in-memory)
- [ ] API key authentication guard (keys exist, guard missing)
- [ ] Redis-backed rate limiting
- [ ] SSO / OAuth (Google, Microsoft, SAML)
- [ ] IP whitelisting enforcement (fields exist, logic missing)
- [ ] Session management / device tracking

### Multi-Tenancy

- [x] Tenant creation on registration
- [x] Tenant isolation (all queries filter by tenantId)
- [x] Tenant admin panel (settings, security policy)
- [x] Super-admin cross-tenant management
- [x] Organization branding (12+ fields)
- [x] Custom domain / signing URL routing
- [x] Tenant security policy
- [x] Tenant status lifecycle (ACTIVE/SUSPENDED/DEACTIVATED)
- [ ] Billing / subscription per tenant
- [ ] Usage metering per tenant
- [ ] Tenant data export
- [ ] Tenant deletion with data cleanup

### Templates

- [x] Template CRUD
- [x] PDF overlay mode
- [x] Builder mode (HTML)
- [x] 14 field types
- [x] Multi-signer field assignment (color-coded)
- [x] Versioning + publishing workflow
- [x] Archiving / unarchiving
- [x] Template cloning
- [x] Merge fields + components
- [x] Normalized coordinates (resolution independent)
- [ ] Template categories / tags
- [ ] Template sharing between tenants
- [ ] Template import/export

### Envelopes & Signing

- [x] Envelope creation from template
- [x] Multi-recipient with routing order
- [x] Sending with per-recipient tokens
- [x] Public signing sessions (token-based)
- [x] Field submission + validation
- [x] Signature capture (AES-256-GCM encrypted)
- [x] Envelope status tracking + transitions
- [x] Auto-completion when all signers done
- [x] Voiding with reason
- [x] Reminder emails
- [x] Timeline / event history
- [x] Per-recipient PDF download
- [x] Combined document download
- [x] Decline flow with reason
- [x] Signing certificate with HMAC seal
- [x] Embedded signing (iframe, postMessage)
- [ ] Envelope expiration enforcement
- [ ] Auto-expiration cron job
- [ ] Seal verification endpoint
- [ ] Bulk send / void
- [ ] Envelope forwarding / reassignment
- [ ] Sequential dependency enforcement (approver before signer)

### Webhooks & Events

- [x] Webhook CRUD (create, list, update, delete)
- [x] 13+ subscribable event types
- [x] HMAC-SHA256 signature computation
- [x] Webhook test endpoint
- [x] Retry worker with exponential backoff
- [x] WebhookDelivery lifecycle tracking
- [ ] **Wire dispatch() to domain events** (CRITICAL)
- [ ] Webhook delivery history UI
- [ ] Webhook edit UI
- [ ] Webhook test button in UI
- [ ] Retry UI
- [ ] Event logs / real-time stream

### Audit & Compliance

- [x] 48+ audit action types
- [x] Immutable append-only log
- [x] Tenant-scoped queries
- [x] Filter by action, resource, date
- [x] IP + user agent capture
- [x] Correlation IDs
- [x] Frontend audit page (search, filter, paginate)
- [ ] Audit log export (CSV/PDF)
- [ ] Audit log retention policies
- [ ] GDPR data export / erasure

### Notifications

- [x] SendGrid email integration
- [x] Signing invitation emails
- [x] Reminder emails
- [x] User invitation emails
- [x] Email verification
- [x] Notification logging (status tracking)
- [x] Per-tenant email templates (DB model)
- [ ] Async email queue (BullMQ)
- [ ] Rich email templates (Handlebars/MJML)
- [ ] SMS notifications
- [ ] In-app notification center
- [ ] Notification preferences per user

### Infrastructure & DevOps

- [x] Docker Compose setup
- [x] Nginx reverse proxy
- [x] GitHub Actions CI
- [x] Swagger/OpenAPI docs
- [x] Prisma migrations
- [x] Dev seed data
- [x] nestjs-pino logging (JSON prod)
- [ ] S3 / cloud storage implementation
- [ ] Error monitoring (Sentry)
- [ ] BullMQ queue processing
- [ ] Redis caching
- [ ] Health check depth (Redis, storage, queues)
- [ ] OpenTelemetry tracing
- [ ] Kubernetes manifests
- [ ] Auto-scaling configuration
- [ ] CI/CD with staging environment

### Frontend

- [x] React SPA with Vite
- [x] TanStack Query for server state
- [x] Auth context + token management
- [x] Protected routes + permission routes
- [x] Dashboard layout
- [x] 11 reusable UI components
- [x] Template editor with field placement
- [x] Envelope creation + detail views
- [x] Signing page (public)
- [x] Settings page with branding
- [x] Audit page
- [x] Reports page
- [x] Webhook management page
- [x] API key management page
- [x] User management page
- [x] Role management page
- [ ] React Error Boundaries
- [ ] Offline/retry handling
- [ ] i18n support
- [ ] Dark mode
- [ ] Accessibility (WCAG 2.1)
- [ ] Mobile responsive optimization

---

## 7. 🧠 Architecture Suggestions

### 7.1 Event-Driven Architecture for Webhook Dispatch

**Problem:** Webhook dispatch exists but is never called because domain services don't know about webhooks.

**Solution:** Implement NestJS EventEmitter pattern:

```
┌─────────────────┐    emit()     ┌──────────────────┐    dispatch()   ┌──────────────┐
│ EnvelopeService │──────────────▶│  EventEmitter2   │───────────────▶│ WebhookService│
│ SigningService   │              │  (NestJS Events)  │               │  .dispatch()  │
│ TemplateService  │              └──────────────────┘               └──────────────┘
└─────────────────┘
```

- Install `@nestjs/event-emitter`
- Emit domain events from services (e.g., `envelope.sent`, `recipient.completed`)
- WebhooksModule listens via `@OnEvent('envelope.sent')` and calls `dispatch()`
- Zero coupling between domain modules and webhook delivery

### 7.2 Background Job Architecture

**Problem:** Email sending blocks API, webhook retries use `setInterval`, no envelope expiration.

**Solution:** Wire the already-installed BullMQ:

```
┌──────────────┐     add job     ┌──────────────┐     process      ┌──────────────┐
│ API Handler  │────────────────▶│  BullMQ Queue │────────────────▶│  Processor   │
└──────────────┘                 │  (Redis)      │                 │  (Worker)    │
                                 └──────────────┘                 └──────────────┘

Queues needed:
├── email-queue          → Send emails async
├── webhook-queue        → Deliver webhooks async
├── envelope-expiration  → Cron: check/expire envelopes
└── document-processing  → PDF flattening, certificate gen
```

### 7.3 API Key Auth Strategy

**Problem:** `validateKey()` exists but no Passport strategy calls it.

**Solution:** Implement a custom NestJS guard:

```
Request with X-API-Key header
       │
       ▼
┌─────────────────┐    No key?    ┌──────────────┐
│ ApiKeyAuthGuard │──────────────▶│ Fall through  │
│                  │              │ to JwtGuard   │
│  Has key? ───────┐             └──────────────┘
└─────────────────┘│
                    ▼
┌─────────────────────────┐
│ ApiKeysService          │
│  .validateKey(key)      │
│  → bcrypt compare       │
│  → return tenant context│
└─────────────────────────┘
```

- Create `ApiKeyStrategy` implementing Passport custom strategy, or a simpler `ApiKeyGuard`
- Register as a hybrid guard alongside JWT (try API key first, fall back to JWT)
- Populate request with tenantId from validated key

### 7.4 Storage Abstraction

**Problem:** Only local filesystem works; S3 is stubbed.

**Solution:**

```
┌──────────────────┐
│  StorageService  │ ◄── Interface (save, get, delete, getUrl)
├──────────────────┤
│  LocalAdapter    │ ✅ (current)
│  S3Adapter       │ 🔨 (implement with @aws-sdk/client-s3)
│  AzureBlobAdapter│ 🔨 (future)
└──────────────────┘

Config: STORAGE_DRIVER=s3
        AWS_BUCKET=signdoc-uploads
        AWS_REGION=us-east-1
```

### 7.5 Distributed Infrastructure

**Current (single-instance):**

```
[Client] → [Nginx] → [NestJS :3001] → [PostgreSQL]
                          │
                          └── [Local FS Storage]
```

**Recommended (production-ready):**

```
[Client] → [CDN/WAF] → [Load Balancer]
                              │
                    ┌─────────┼─────────┐
                    ▼         ▼         ▼
              [NestJS-1] [NestJS-2] [NestJS-3]
                    │         │         │
                    └────┬────┘─────────┘
                         │
              ┌──────────┼──────────┐
              ▼          ▼          ▼
         [PostgreSQL] [Redis]  [S3 Storage]
         (primary+    (cache,  (documents,
          replica)    queues,   signatures)
                      sessions)
```

---

## Appendix: API Endpoint Inventory

| Module        | Method | Route                                  | Auth   | Notes                   |
| ------------- | ------ | -------------------------------------- | ------ | ----------------------- |
| Health        | GET    | `/health`                              | Public | Static OK               |
| Health        | GET    | `/health/ready`                        | Public | DB probe                |
| Auth          | POST   | `/auth/register`                       | Public | Creates tenant + user   |
| Auth          | POST   | `/auth/login`                          | Public | Returns JWT pair        |
| Auth          | POST   | `/auth/refresh`                        | Public | Rotates refresh token   |
| Auth          | POST   | `/auth/forgot-password`                | Public | Sends reset email       |
| Auth          | POST   | `/auth/reset-password`                 | Public | Completes reset         |
| Users         | GET    | `/users`                               | JWT    | Paginated list          |
| Users         | POST   | `/users`                               | JWT    | Create user             |
| Users         | GET    | `/users/:id`                           | JWT    | Get user                |
| Users         | PATCH  | `/users/:id`                           | JWT    | Update user             |
| Users         | POST   | `/users/invite`                        | JWT    | Send invitation         |
| Tenants       | GET    | `/tenants/current`                     | JWT    | Get own tenant          |
| Tenants       | PATCH  | `/tenants/current`                     | JWT    | Update tenant           |
| Tenants       | PATCH  | `/tenants/current/branding`            | JWT    | Update branding         |
| Roles         | GET    | `/roles`                               | JWT    | List roles              |
| Roles         | POST   | `/roles`                               | JWT    | Create role             |
| Roles         | GET    | `/roles/:id`                           | JWT    | Get role                |
| Roles         | PATCH  | `/roles/:id`                           | JWT    | Update role             |
| Roles         | DELETE | `/roles/:id`                           | JWT    | Delete role             |
| Roles         | POST   | `/roles/:id/permissions`               | JWT    | Assign permissions      |
| Templates     | GET    | `/templates`                           | JWT    | Paginated list          |
| Templates     | POST   | `/templates`                           | JWT    | Create template         |
| Templates     | GET    | `/templates/:id`                       | JWT    | Get template            |
| Templates     | PATCH  | `/templates/:id`                       | JWT    | Update template         |
| Templates     | DELETE | `/templates/:id`                       | JWT    | Soft delete             |
| Templates     | POST   | `/templates/:id/publish`               | JWT    | Publish version         |
| Templates     | POST   | `/templates/:id/archive`               | JWT    | Archive                 |
| Templates     | POST   | `/templates/:id/unarchive`             | JWT    | Unarchive               |
| Templates     | POST   | `/templates/:id/clone`                 | JWT    | Clone template          |
| Doc Assets    | POST   | `/document-assets/upload`              | JWT    | Upload PDF              |
| Doc Assets    | GET    | `/document-assets`                     | JWT    | List assets             |
| Envelopes     | GET    | `/envelopes`                           | JWT    | Paginated list          |
| Envelopes     | POST   | `/envelopes`                           | JWT    | Create envelope         |
| Envelopes     | GET    | `/envelopes/:id`                       | JWT    | Get envelope            |
| Envelopes     | PATCH  | `/envelopes/:id`                       | JWT    | Update envelope         |
| Envelopes     | POST   | `/envelopes/:id/send`                  | JWT    | Send for signing        |
| Envelopes     | POST   | `/envelopes/:id/void`                  | JWT    | Void envelope           |
| Envelopes     | POST   | `/envelopes/:id/remind`                | JWT    | Send reminder           |
| Envelopes     | GET    | `/envelopes/:id/timeline`              | JWT    | Event timeline          |
| Envelopes     | GET    | `/envelopes/:id/download`              | JWT    | Download combined PDF   |
| Envelopes     | GET    | `/envelopes/:id/download/:recipientId` | JWT    | Download per-signer PDF |
| Recipients    | GET    | `/recipients/envelope/:id`             | JWT    | List recipients         |
| Recipients    | GET    | `/recipients/:id`                      | JWT    | Get recipient           |
| Signing       | GET    | `/signing/session/:token`              | Public | Start session           |
| Signing       | POST   | `/signing/session/:token/fields`       | Public | Submit fields           |
| Signing       | POST   | `/signing/session/:token/complete`     | Public | Complete signing        |
| Signing       | POST   | `/signing/session/:token/decline`      | Public | Decline signing         |
| Embed         | POST   | `/embed/sessions`                      | JWT    | Create embed session    |
| Embed         | GET    | `/embed/sessions/:token`               | Public | Validate session        |
| Embed         | POST   | `/embed/sessions/:token/events`        | Public | Post events             |
| Audit         | GET    | `/audit`                               | JWT    | Query audit events      |
| Webhooks      | GET    | `/webhooks`                            | JWT    | List webhooks           |
| Webhooks      | POST   | `/webhooks`                            | JWT    | Create webhook          |
| Webhooks      | GET    | `/webhooks/:id`                        | JWT    | Get webhook             |
| Webhooks      | PATCH  | `/webhooks/:id`                        | JWT    | Update webhook          |
| Webhooks      | DELETE | `/webhooks/:id`                        | JWT    | Delete webhook          |
| Webhooks      | POST   | `/webhooks/:id/test`                   | JWT    | Test delivery           |
| API Keys      | POST   | `/api-keys`                            | JWT    | Create key              |
| API Keys      | GET    | `/api-keys`                            | JWT    | List keys               |
| API Keys      | DELETE | `/api-keys/:id`                        | JWT    | Revoke key              |
| MFA           | POST   | `/mfa/enroll`                          | JWT    | Start enrollment        |
| MFA           | POST   | `/mfa/verify`                          | JWT    | Verify code             |
| MFA           | DELETE | `/mfa/disable`                         | JWT    | Disable MFA             |
| MFA           | GET    | `/mfa/status`                          | JWT    | Check status            |
| Notifications | GET    | `/notifications/logs`                  | JWT    | List logs               |
| Reports       | GET    | `/reports/envelope-stats`              | JWT    | Envelope counts         |
| Reports       | GET    | `/reports/signing-activity`            | JWT    | Activity trends         |
| Reports       | GET    | `/reports/template-usage`              | JWT    | Template usage          |

---

_End of Feature Audit_
