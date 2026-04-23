# Authentisign Platform Developer Documentation

Version: 2.0
Last Updated: March 27, 2026
Document Owner: Engineering

## 1. Document Title

Authentisign Platform Developer Documentation

## 2. Objective

This document provides a complete developer-facing understanding of the Authentisign platform, a multi-tenant document-signing system comparable to DocuSign. It is intended to let engineers, architects, QA, DevOps, and product stakeholders understand the product purpose, domain model, architecture, module boundaries, operating model, user flows, and extension points without relying on tribal knowledge.

The document also distinguishes between:

- current implemented behavior verified from the codebase
- product-level intended behavior called out in requirements
- known gaps between the two

## 3. Audience

This document is written for:

- frontend engineers
- backend engineers
- QA engineers
- DevOps engineers
- solution architects
- engineering managers
- product managers
- new engineering team members

## 4. Scope

This document covers the platform end to end, including:

- product purpose and business framing
- backend and frontend architecture
- database and entity model
- authentication and authorization
- tenant isolation model
- branding and settings behavior
- templates, document assets, overlay fields, and merge content
- envelopes and signing workflows
- hosted signing and embedded signing
- notifications, API keys, webhooks, and reporting
- local development and operational setup
- testing, QA collaboration, security, and extensibility

## 5. Out of Scope

This document does not attempt to provide:

- legal advice on enforceability of electronic signatures
- infrastructure-specific production runbooks for a single cloud vendor
- detailed UI design specifications for every component state
- a full endpoint-by-endpoint OpenAPI replacement
- a vendor integration guide beyond currently implemented webhook and API key capability
- guarantees for features that are described in the product brief but are not yet implemented in code

## 6. Product Overview

Authentisign is an enterprise-grade multi-tenant document-signing platform that enables organizations to:

- onboard a tenant organization
- manage tenant-scoped users and roles
- upload source PDF documents
- build signing templates on top of PDFs using overlay fields
- create envelopes from templates
- send envelopes to recipients for review, approval, or signature
- capture signatures and form values through hosted and embedded signing flows
- maintain audit events for critical actions
- notify users through email
- expose downstream events through webhooks
- issue tenant-scoped API keys
- report on template and envelope activity

At a system level, the platform is split into:

- a React single-page application for tenant-facing administration and public signing flows
- a NestJS REST API that owns business logic and persistence
- a PostgreSQL database modeled around tenants, templates, envelopes, recipients, and audit history
- local or future S3-backed storage abstractions for document files

## 7. Business Context

### 7.1 Why the Product Exists

The platform solves a common enterprise workflow problem: business documents need to be distributed, completed, signed, tracked, and archived in a way that is auditable, branded, secure, and tenant-isolated.

### 7.2 Core Business Drivers

The platform exists to support:

- tenant-specific branding and white-label behavior
- secure internal dashboard access for administrative users
- controlled recipient signing experiences
- repeatable document workflows through reusable templates
- measurable business operations through audit logs and reporting
- integration with external systems through webhooks and API keys

### 7.3 Product Positioning

The current codebase positions Authentisign as a DocuSign-like SaaS foundation with tenant administration, template composition, envelope dispatch, and signer completion. It already supports core signing workflows, but some higher-order enterprise controls in the product brief are only partially implemented or not yet implemented.

Examples of product requirements that are not yet fully implemented include:

- enforced MFA for dashboard users
- forgot password and reset password flows
- platform-level super-admin governance model
- richer approval routing orchestration
- branded email theming beyond basic notification composition
- signed PDF flattening and downloadable certificate package generation

These are documented in this file as product expectations and roadmap-sensitive extension areas.

## 8. Core User Types and Roles

### 8.1 Role Model Summary

The current implementation is tenant-centric. The database supports tenant-scoped roles and permissions. Seeded system roles are:

- Admin
- Editor
- Viewer

The product brief expects richer personas. The table below maps requested personas to current platform support.

| Role                                   | Current Status                                         | Purpose                                             | Boundaries                                         |
| -------------------------------------- | ------------------------------------------------------ | --------------------------------------------------- | -------------------------------------------------- |
| Super Admin                            | Not a first-class built-in role in current code        | Cross-tenant platform governance                    | Not explicitly modeled in JWT or permissions       |
| Platform Admin                         | Not a first-class built-in role in current code        | Operations across tenants                           | Not explicitly modeled                             |
| Tenant Admin                           | Supported via tenant Admin role                        | Full tenant administration                          | Tenant-scoped only                                 |
| Tenant Manager                         | Partially supported through custom roles               | Manage tenant data without full control             | Depends on assigned permissions                    |
| Template Manager                       | Partially supported through Editor or custom role      | Manage templates and template versions              | Tenant-scoped only                                 |
| Sender                                 | Supported through envelope create and send permissions | Create and send envelopes                           | Tenant-scoped only                                 |
| Reviewer / Approver                    | Conceptually supported through recipient type APPROVER | Participate in recipient workflow                   | Public recipient context, not dashboard governance |
| Viewer / Auditor                       | Supported via Viewer or custom read-only role          | Read-only visibility into tenant records            | No write privileges expected                       |
| External Signer                        | Supported                                              | Complete signing actions via tokenized public route | No dashboard access                                |
| Embedded End User / Hosted Signer User | Supported                                              | Sign inside hosted page or iframe                   | Token-limited access only                          |

### 8.2 Requested Role Explanations

#### Super Admin

Purpose:

- govern the platform across all tenants

Permissions:

- not explicitly implemented as a platform-level role

Boundaries:

- current codebase does not provide a dedicated global role or claims model for cross-tenant authority

Typical Actions:

- would typically create, suspend, reactivate, or inspect tenants across the fleet

System Restrictions:

- current implementation does not safely isolate a true platform role from tenant roles

#### Platform Admin

Purpose:

- operational administration of the SaaS platform

Permissions:

- not explicitly implemented

Boundaries:

- no distinct platform administration surface is defined in frontend routes

Typical Actions:

- would usually inspect health, tenant posture, and integrations globally

System Restrictions:

- not modeled as a first-class actor today

#### Tenant Admin

Purpose:

- own configuration and management of one tenant organization

Permissions:

- current Admin role is seeded with all known tenant-scoped permissions

Boundaries:

- all actions should remain constrained to one tenant

Typical Actions:

- update tenant settings
- update branding
- create and invite users
- manage roles
- create templates
- create and send envelopes
- inspect reporting, audit, API keys, and webhooks

System Restrictions:

- should not read or write another tenant's data

#### Tenant Manager

Purpose:

- operate tenant workflows without owning all administrative functions

Permissions:

- implemented through custom roles and assigned permissions

Boundaries:

- restricted by role definition and intended workflow boundaries

Typical Actions:

- manage users, templates, or envelopes depending on role permissions

System Restrictions:

- cannot rely on separate dedicated manager-specific backend logic today

#### Template Manager

Purpose:

- build and maintain reusable signing templates

Permissions:

- typically `templates.read`, `templates.create`, `templates.update`, `templates.publish`

Boundaries:

- template scope is tenant-specific

Typical Actions:

- upload PDFs
- define fields
- define components and merge fields
- publish new template versions

System Restrictions:

- cannot affect another tenant's templates

#### Sender

Purpose:

- create and dispatch envelopes

Permissions:

- typically `envelopes.read`, `envelopes.create`, `envelopes.send`, `envelopes.download`

Boundaries:

- envelope work is tenant-scoped

Typical Actions:

- select a template
- assign recipients
- send reminders
- inspect progress

System Restrictions:

- should not alter tenant settings or security-related configuration without additional privileges

#### Reviewer / Approver

Purpose:

- act on a document as part of the recipient chain

Permissions:

- public tokenized access rather than dashboard permissions

Boundaries:

- limited to envelope recipient context

Typical Actions:

- open a signing session
- review assigned fields
- approve or sign according to assigned role semantics

System Restrictions:

- no tenant dashboard access

#### Viewer / Auditor

Purpose:

- observe records without mutation

Permissions:

- current Viewer system role includes read-oriented access to templates, envelopes, audit, and reports

Boundaries:

- tenant-only visibility

Typical Actions:

- inspect audit history
- review reporting dashboards
- inspect envelope status

System Restrictions:

- should not create, update, delete, or send artifacts

#### External Signer

Purpose:

- complete required fields and submit signature data

Permissions:

- token-scoped access via `/sign/:token`

Boundaries:

- can only access the envelope recipient context tied to the token

Typical Actions:

- open hosted signing session
- fill fields
- provide drawn, typed, or uploaded signature input
- complete the session

System Restrictions:

- cannot access tenant dashboard routes or unrelated documents

#### Embedded End User / Hosted Signer User

Purpose:

- sign inside a host application iframe or through Authentisign-hosted signer page

Permissions:

- embed token or signer token only

Boundaries:

- no direct admin access

Typical Actions:

- load session in iframe
- complete required field overlays
- signal state back to host app through postMessage in embed mode

System Restrictions:

- token expiration, voided envelopes, completed sessions, and declined sessions all block further action

## 9. Key Product Capabilities

The platform currently supports or is designed to support the following capabilities:

- tenant onboarding through self-registration
- tenant-scoped dashboard access
- fixed sign-in and sign-up experience shared across tenants
- user invitation and acceptance
- tenant-scoped roles and permissions
- tenant branding settings
- PDF document upload and page metadata extraction
- template authoring with versioning
- field overlays with normalized coordinates
- component-based template composition including headers, footers, text blocks, image blocks, legal blocks, recipient blocks, and merge field groups
- envelope creation with multiple recipients and routing order
- hosted signer flow
- embedded signer flow and demo app
- audit logging
- notification logging and SendGrid-backed delivery
- webhook subscription and delivery with HMAC signatures
- API key lifecycle
- reporting over tenant data

## 10. End-to-End System Overview

### 10.1 Business Flow Narrative

The platform lifecycle can be summarized as:

1. A user registers and a default tenant is created.
2. The user receives a tenant-scoped Admin role.
3. Tenant admins configure branding and core tenant settings.
4. Tenant admins create roles and invite additional users.
5. Template managers upload a PDF and create a template with fields and reusable components.
6. The template is published and becomes usable for envelopes.
7. A sender creates an envelope from a template and assigns recipients.
8. The sender sends the envelope, generating recipient access tokens and notifications.
9. Recipients open hosted or embedded signing sessions.
10. Field values and signature artifacts are captured.
11. When all actionable recipients complete, the envelope is marked completed and a document seal is recorded in the audit trail.
12. Downstream parties can inspect audit logs, notification logs, webhook deliveries, reports, and API configurations.

### 10.2 System Flow Diagram

```text
Dashboard User
  -> React SPA
  -> Auth API
  -> JWT issued with tenantId, role, permissions
  -> Tenant dashboard modules
  -> Templates / Envelopes / Settings / Reports / Audit

Recipient
  -> Hosted signer link or embed session URL
  -> Public signer or embed route
  -> Signing API validates token
  -> Field values and signature artifacts stored
  -> Envelope state updated
  -> Audit events recorded
  -> Notifications and webhooks emitted where applicable
```

## 11. High-Level Architecture

### 11.1 Monorepo Structure

The system is implemented as an npm workspaces monorepo with three primary packages:

- `apps/backend`: NestJS REST API
- `apps/web`: React and Vite single-page application
- `packages/shared`: shared enums, interfaces, constants, and cross-layer contract types

### 11.2 Runtime Components

| Component         | Purpose                                                                                       |
| ----------------- | --------------------------------------------------------------------------------------------- |
| React SPA         | Admin dashboard, public signing pages, demo embed host, embed signing page                    |
| NestJS API        | Authentication, tenant logic, template logic, envelope orchestration, signer session handling |
| PostgreSQL        | Source of truth for business state                                                            |
| Storage service   | Binary storage for uploaded documents                                                         |
| SendGrid          | Email delivery when configured                                                                |
| Webhook consumers | External systems notified of business events                                                  |

### 11.3 Backend Global Concerns

The backend applies the following globally:

- config validation through `ConfigModule.forRoot`
- request logging via `nestjs-pino`
- throttling via `ThrottlerGuard`
- JWT authentication via `JwtAuthGuard`
- permission guard via `PermissionsGuard`
- correlation ID middleware across all routes

Important current-state note:

- the permission guard is globally registered, but route handlers currently do not declare `RequirePermissions(...)` metadata, so backend authorization is primarily authentication-based today; frontend navigation uses permission strings, but backend permission enforcement is not yet comprehensively wired

## 12. Frontend Architecture

### 12.1 Framework and Libraries

The frontend uses:

- React 18
- React Router v6
- TanStack Query for server state
- Axios for HTTP
- React Hook Form with Zod for admin forms
- Tailwind CSS for styling
- PDF.js for rendering PDFs in template edit and signing experiences

### 12.2 Route Model

Public routes:

- `/login`
- `/register`
- `/signup`
- `/accept-invite`
- `/sign/:token`
- `/embed/sign/:token`
- `/demo`
- `/demo/sign/:sessionId`
- `/demo/embed-example`
- `/demo/completed`

Protected routes under dashboard layout:

- `/`
- `/templates`
- `/templates/new`
- `/templates/:id`
- `/templates/:id/edit`
- `/envelopes`
- `/envelopes/new`
- `/envelopes/:id`
- `/users`
- `/roles`
- `/audit`
- `/notifications`
- `/reports`
- `/settings`
- `/settings/branding`
- `/webhooks`
- `/api-keys`

### 12.3 Auth Handling

The `AuthContext` manages:

- access token persistence
- refresh token persistence
- current user persistence
- tenant ID persistence
- automatic token refresh before expiration
- permission checks for UI visibility

### 12.4 Fixed Authentication Page Design

The login and tenant self-sign-up experiences are rendered through a shared `SignInPage` component. This is a product and design decision that currently results in:

- a fixed authentication UI for admin access
- no tenant-specific white-label customization for login and signup pages
- a consistent pre-authentication brand experience across tenants

This should be treated as intentional current behavior, not an omission in branding settings.

## 13. Backend Architecture

### 13.1 Framework Model

The backend follows NestJS modular architecture. Each feature area is generally organized into:

- module
- controller
- service
- DTOs

### 13.2 Infrastructure Services

Core backend infrastructure includes:

- Prisma module for data access
- config validation schema
- health module
- correlation ID middleware
- auth guard and JWT strategy
- permission guard
- notification integration service
- storage abstraction

### 13.3 Feature Modules

Implemented modules:

- auth
- tenants
- users
- roles
- templates
- document-assets
- envelopes
- recipients
- signing
- embed
- notifications
- webhooks
- api-keys
- reports
- audit
- storage

## 14. Multi-Tenancy Model

### 14.1 Tenant as Root Business Boundary

Most business entities are directly or indirectly owned by `Tenant`. Key tenant-owned data includes:

- branding
- roles
- memberships
- templates
- envelopes
- document assets
- audit events
- notification logs
- webhook subscriptions
- API keys

### 14.2 Tenant Resolution

Tenant context is primarily derived from:

- `tenantId` in JWT claims for dashboard users
- recipient token to envelope to tenant relationships for signers

The frontend also stores `tenantId` in local storage and sends it in `x-tenant-id`, but server-side trust should be based on authenticated context and relationship lookups, not client-supplied tenant identifiers.

### 14.3 Tenant Isolation Enforcement Pattern

Typical backend queries filter by tenant using `findFirst` or `findMany` conditions such as:

- `where: { tenantId, deletedAt: null }`
- `memberships: { some: { tenantId } }`

### 14.4 Isolation Guarantees

The design intent is:

- no tenant should see another tenant's templates, envelopes, roles, users, document assets, webhooks, or API keys
- signer access should only expose the document and fields associated with the specific recipient token
- embed tokens should only expose the specific envelope-recipient context

### 14.5 Authorization Status

Route-level `@RequirePermissions` decorators are now applied to ALL 10 backend controllers. Every protected route enforces permission checks via the global `PermissionsGuard`. Tenant scoping is enforced in service queries. The authorization model matches product expectations.

## 15. Authentication and Authorization Model

### 15.1 Authentication Model

Dashboard authentication is JWT-based.

Login flow:

1. User submits email and password.
2. Backend looks up the user and memberships.
3. Password is validated with bcrypt.
4. User status must be `ACTIVE`.
5. Default membership or first membership determines tenant context.
6. Access and refresh tokens are generated containing `sub`, `email`, `tenantId`, `role`, and `permissions`.

### 15.2 Registration Model

Registration currently creates:

- a new user
- a default tenant
- a default Admin role for that tenant
- a default membership
- an audit event for user creation

This effectively doubles as tenant onboarding for self-serve first-user creation.

### 15.3 Invitation Acceptance Model

The invitation flow uses:

- email-based invite creation
- an HMAC-signed invite token generated from email, tenant ID, and expiration
- `accept-invite` API to set password and activate invited account

### 15.4 Verification Code Model

There is a verification code subsystem that:

- generates a 6-digit code
- stores it in memory with TTL and attempt counters
- sends it through email
- verifies the submitted code

Current-state note:

- this is not currently wired as a fully enforced MFA flow for dashboard login
- codes are stored in process memory, so they are not durable across restarts or horizontally scaled nodes

### 15.5 Authorization Model

Authorization has two layers:

- tenant membership and JWT authentication
- permission strings carried on the user object and JWT payload

Seeded permission domains include:

- tenant
- users
- roles
- templates
- envelopes
- audit
- webhooks
- apikeys
- reports
- settings

### 15.6 Authorization Implementation Status

All 10 backend controllers now have `@RequirePermissions(...)` decorators on every protected route. The global `PermissionsGuard` enforces these at request time. Both frontend nav visibility and backend enforcement are aligned.

Additionally, MFA support has been added to the login flow. When a user has MFA enabled, the login endpoint returns an `mfaChallengeToken` instead of full access tokens. The user must complete MFA verification via `/auth/verify-mfa` before receiving tokens.

## 16. Tenant Branding and Personalization Model

### 16.1 Branding Entity

Tenant branding is stored in `TenantBranding` and includes:

- `logoUrl`
- `brandName`
- `companyName`
- `primaryColor`
- `secondaryColor`
- `accentColor`
- `emailHeader`
- `emailBannerUrl`
- `emailFooter`
- `portalTitle`
- `portalSubtitle`
- `customCss`

### 16.2 Branding Surfaces

Branding is intended to influence:

- dashboard identity
- signer experience identity
- email copy and visuals
- embedded signing visuals

### 16.3 Current Implementation Status

Implemented today:

- tenant branding CRUD through settings branding page and tenant branding API
- persistence of brand settings in the database

Partially implemented or not consistently applied:

- branded emails beyond generic notification HTML
- login and signup experience customization
- publish/revert branding workflow
- dedicated asset lifecycle for logos rather than URL-driven configuration

### 16.4 Tenant Isolation for Branding

Branding records are keyed by tenant and accessed only through tenant-scoped endpoints.

## 17. Tenant Settings and Security Model

### 17.1 Current Settings Surface

The settings page currently manages tenant profile and defaults such as:

- organization name
- legal name
- support email
- support phone
- website URL
- default locale
- default timezone
- date format
- reply-to email

### 17.2 Product Requirement vs Current Implementation

Requested security-related settings include:

- MFA policy
- session policy
- compliance defaults
- notification defaults
- signing workflow defaults

Current-state note:

- these are not yet modeled as dedicated tenant security entities or full settings modules
- settings changes that do occur are audited as `TENANT_UPDATED`

### 17.3 Security Policy Status

Implemented security configuration is environment-driven rather than tenant-policy-driven for:

- JWT secret configuration
- token expiration
- rate limiting
- CORS origins
- storage driver

## 18. Template System Overview

### 18.1 Core Entities

The template subsystem uses:

- `Template`
- `TemplateVersion`
- `TemplateField`
- `TemplateComponent`
- `TemplateMergeField`
- `DocumentAsset`

### 18.2 Template Purpose

Templates provide reusable signing blueprints that combine:

- a source document
- versioned overlay fields
- optional header and footer configuration
- richer layout and reusable component metadata
- merge field definitions for future or runtime token substitution

### 18.3 Template Lifecycle

1. Create template with initial source document and version 1.
2. Add fields, components, and merge fields to the version.
3. Update version configuration.
4. Publish latest version.
5. Clone if needed for derivative workflows.
6. Archive template when no longer active.

## 19. PDF Import and Overlay Rendering Model

### 19.1 Upload Model

Document assets are uploaded through the document-assets module.

At upload time, the service:

- computes a SHA-256 checksum
- attempts to parse the file with `pdf-lib`
- extracts page count
- extracts page width and height metadata for each page
- stores the binary file through the storage service
- creates a `DocumentAsset` record

### 19.2 Overlay Coordinate Model

Template fields store both absolute and normalized coordinates:

- `x`, `y`, `width`, `height`
- `normalizedX`, `normalizedY`, `normalizedWidth`, `normalizedHeight`

This lets the frontend render overlay fields accurately against varying viewport sizes while preserving document-relative placement.

### 19.3 Rendering Modes

The shared and Prisma models support:

- `PDF_OVERLAY`
- `COMPOSITE_LAYOUT`

Current implementation is primarily centered on the PDF overlay approach.

### 19.4 Validation Behavior

Current implementation:

- attempts PDF parsing during upload
- stores defaults if parsing fails

Known limitation:

- invalid PDFs are not aggressively rejected by a dedicated validation error path in the service shown; failed parsing may still result in a saved asset with minimal metadata if upstream validation does not stop the upload

## 20. Template Composition Features

### 20.1 Field Types

Supported field types include:

- signature
- initials
- date signed
- full name
- email
- company
- title
- text
- multiline text
- checkbox
- radio
- dropdown
- number
- readonly

### 20.2 Components

Supported template component types include:

- header
- footer
- text block
- image block
- recipient block
- merge field group
- legal block

### 20.3 Merge Field Scopes

Supported merge field scopes include:

- tenant
- sender
- recipient
- envelope
- system
- custom

### 20.4 Current Composition Behavior

The template edit page shows support for:

- page navigation
- zoom
- PDF canvas rendering
- component editing
- merge field editing
- rendering mode selection
- field placement configuration

Known current-state note:

- the backend persists composition metadata, but downstream runtime substitution and final document composition behavior are not yet fully realized for every component type described by the product brief

## 21. Envelope / Document Workflow Model

### 21.1 Envelope Purpose

An envelope is the execution instance of a signing workflow. It binds a template or source document to one or more recipients.

### 21.2 Envelope Creation

Envelope creation currently supports:

- subject
- message
- optional template ID
- optional expiration timestamp
- recipient list with recipient type, role mapping, and routing order

### 21.3 Envelope Sending

When an envelope is sent:

1. Status transition from `DRAFT` to `SENT` is validated.
2. Every recipient receives a random access token.
3. Recipient token expiration is computed from signer token expiration settings.
4. Recipient status becomes `SENT`.
5. Envelope `sentAt` is set.
6. Audit event `ENVELOPE_SENT` is recorded.
7. Notification records are created and emails are attempted.

### 21.4 Voiding

Void flow:

1. Transition is validated.
2. Envelope becomes `VOIDED`.
3. Active recipients not already terminal become `VOIDED`.
4. Void reason is stored.
5. Audit event is written.

### 21.5 Reminders

Reminder flow:

1. Envelope status must be `SENT`, `DELIVERED`, or `IN_PROGRESS`.
2. Pending recipients excluding completed, declined, and voided are selected.
3. Reminder notifications are sent.

### 21.6 Completion

The envelopes service exposes manual completion, but the canonical completion path is usually driven through the signing service when recipients complete their sessions.

### 21.7 Timeline

Envelope timeline reads audit events for the envelope resource and presents them in created order.

## 22. Signing Experience Model

### 22.1 Hosted Signer Flow

The hosted signer route is `/sign/:token`.

Main flow:

1. Signer token is validated.
2. Recipient and envelope state are checked.
3. Document and field payload is returned.
4. First access marks recipient as viewed.
5. Starting session creates a `SigningSession` and may set envelope status to `IN_PROGRESS`.
6. Field values are submitted.
7. Signature artifacts are encrypted and stored.
8. Session completion marks recipient `COMPLETED`.
9. If all actionable recipients are terminal, the envelope becomes `COMPLETED`.
10. A document seal is generated and stored in audit metadata.

### 22.2 Signer Validation Rules

The signing service currently blocks access when:

- token is invalid
- token is expired
- recipient is already completed
- recipient already declined
- envelope is voided

### 22.3 Signature Capture

Supported signature types:

- drawn
- typed
- uploaded

Signature payloads are encrypted using AES-256-GCM before storage.

### 22.4 Current Limitations

- field submission currently writes `fieldType: SIGNATURE` and placeholder coordinates in the signing service rather than fully reconstructing field geometry from the template field definition for every field type
- signer decline flow is described by states and UI expectations, but a dedicated decline API path is not visible in the currently reviewed signing controller
- already completed and declined guards exist, but sequential routing enforcement is not fully expressed in the current signing service

## 23. Embedded Signing / Demo App Model

### 23.1 Purpose

The embed subsystem allows a host application to create a short-lived signer session that can be rendered in an iframe.

### 23.2 Backend Embed Flow

Embed session creation:

1. Authenticated tenant user calls `POST /embed/sessions`.
2. Envelope must belong to the tenant.
3. Envelope status must be `SENT`, `DELIVERED`, or `IN_PROGRESS`.
4. Recipient must belong to the envelope.
5. Recipient cannot already be completed, declined, or voided.
6. An `emb_...` token is created with a 15-minute expiration.
7. Recipient access token and expiry are updated.
8. Audit event is written.
9. Response returns token, URL, expiration, and recipient details.

### 23.3 Frontend Embed Flow

The embed signing page:

- validates session via embed API
- loads PDF through a tokenized content URL
- posts lifecycle events to the parent window
- starts a signing session using the signing API
- manages completion, voided, declined, expired, and error states

### 23.4 postMessage Contract

Events sent to host include:

- `signdoc:ready`
- `signdoc:sessionLoaded`
- `signdoc:fieldChanged`
- `signdoc:completionStarted`
- `signdoc:completed`
- `signdoc:declined`
- `signdoc:error`
- `signdoc:sessionExpired`

Important security note:

- origin can be restricted through `setAllowedOrigin`
- if no allowed origin is set, postMessage falls back to `*`, which is less strict and should be hardened in production integrations

### 23.5 Demo App Model

The public demo pages simulate:

- tenant-side authentication
- embed session creation
- iframe embedding
- host-to-embed communication and status display

This is intended as a reference integration pattern rather than a production tenant SDK.

## 24. Notification and Email Model

### 24.1 Notification Purpose

Notifications provide traceable user communication around:

- tenant invitations
- envelope sent events
- reminder events
- generic email notifications
- verification code delivery

### 24.2 Delivery Model

Notifications are logged to `NotificationLog` regardless of SendGrid availability.

If SendGrid is configured:

- the email is sent
- provider metadata is written back to the notification log

If SendGrid is not configured:

- the notification log is marked failed with a clear reason

### 24.3 Branding Behavior

Current implementation supports configurable email header/footer fields at the tenant brand record level, but the notification service currently uses generic HTML templates and does not appear to render tenant branding dynamically in a full white-labeled manner.

### 24.4 Duplicate Prevention

There is no explicit deduplication layer for reminders or notifications beyond the calling workflow.

## 25. Webhooks / API Keys / Integration Model

### 25.1 Webhook Subscriptions

Webhook subscriptions are tenant-owned and store:

- target URL
- secret
- event list
- active flag
- description

### 25.2 Webhook Delivery

Delivery flow:

1. Matching active subscriptions are found for a tenant and event.
2. `WebhookDelivery` records are created.
3. A signed HTTP POST is sent.
4. Signature format is `X-Webhook-Signature: t=<timestamp>,v1=<hmac>`.
5. On success, delivery status is updated with response status and timestamp.
6. On failure, delivery stores fail reason and schedules retry metadata.

### 25.3 Retry Model

Manual retry is supported through a retry endpoint. Automatic delayed workers are not currently wired through BullMQ even though queue dependencies exist in the project.

### 25.4 API Keys

API keys are tenant-owned and store:

- hashed key value
- key prefix
- revocation state
- expiration state
- last used timestamp

### 25.5 Integration Isolation

Webhooks and API keys are tenant-specific. External systems should be treated as operating only within the tenant that issued the secret or key.

## 26. Reporting and Dashboard Model

### 26.1 Dashboard Purpose

The dashboard aggregates tenant activity into operational views.

### 26.2 Reporting Endpoints

Implemented report categories include:

- envelope stats
- signing activity over time
- template usage

### 26.3 Data Scope

All reporting is tenant-filtered and intended to reflect only non-deleted tenant records.

### 26.4 Reporting Caveats

Current reports are operational summaries, not a warehouse-grade analytics model. They are suitable for dashboard visibility but not yet a full BI/export subsystem.

## 27. Audit and Compliance Model

### 27.1 Audit Purpose

The audit system records critical state changes and security-relevant operations.

### 27.2 Audit Data Captured

Audit events can capture:

- tenant ID
- user ID
- action enum
- resource type and ID
- metadata JSON
- IP address
- user agent
- correlation ID
- timestamp

### 27.3 Example Audited Events

Examples include:

- user login
- user creation and disablement
- tenant update
- template create, publish, archive, clone
- envelope sent, completed, reminded, voided, expired
- document upload and download
- signing session creation and completion
- webhook create, delete, delivered, failed
- API key create and revoke

### 27.4 Compliance Position

The platform is structured to support compliance-related traceability, but compliance claims should depend on additional operational controls such as retention, backup, monitoring, production key management, and immutable storage strategy.

## 28. State Transition Model

### 28.1 Envelope States

Current states:

- `DRAFT`
- `SENT`
- `DELIVERED`
- `IN_PROGRESS`
- `COMPLETED`
- `DECLINED`
- `VOIDED`
- `EXPIRED`

Allowed transitions currently enforced in code:

| From        | Allowed To                           |
| ----------- | ------------------------------------ |
| DRAFT       | SENT, VOIDED                         |
| SENT        | DELIVERED, VOIDED, EXPIRED           |
| DELIVERED   | IN_PROGRESS, VOIDED, EXPIRED         |
| IN_PROGRESS | COMPLETED, DECLINED, VOIDED, EXPIRED |
| COMPLETED   | none                                 |
| DECLINED    | none                                 |
| VOIDED      | none                                 |
| EXPIRED     | none                                 |

### 28.2 Template States

States:

- `DRAFT`
- `PUBLISHED`
- `ARCHIVED`

Observed transitions:

- create -> `DRAFT`
- publish latest version -> `PUBLISHED`
- archive -> `ARCHIVED`

### 28.3 User States

States:

- `INVITED`
- `ACTIVE`
- `DISABLED`

Observed transitions:

- invite without password -> `INVITED`
- invite acceptance -> `ACTIVE`
- admin disable/remove with owned records -> `DISABLED`

### 28.4 Recipient States

States:

- `PENDING`
- `SENT`
- `DELIVERED`
- `COMPLETED`
- `DECLINED`
- `VOIDED`

Observed transitions are spread across envelope send, viewing, signing completion, and void logic.

### 28.5 MFA States

Requested product states:

- not enrolled
- pending enrollment
- enrolled
- recovery or reset state

Current-state note:

- no dedicated persisted MFA state model exists in the reviewed schema
- verification code flow exists, but not as a full MFA enrollment and enforcement subsystem

## 29. Data Model / Entity Overview

### 29.1 Tenant

Purpose:

- root organizational container

Relationships:

- branding, memberships, roles, templates, envelopes, document assets, audit, webhooks, API keys

Ownership:

- top-level tenant entity

Lifecycle:

- created at registration or seeding, updatable, can be deactivated conceptually

### 29.2 TenantBrandingConfig

Current schema name is `TenantBranding`.

Purpose:

- store tenant visual identity and textual customization data

### 29.3 TenantBrandingAsset

Not modeled as a dedicated separate entity today.

Current behavior:

- branding uses URL fields such as `logoUrl` and `emailBannerUrl`

### 29.4 TenantSecuritySettings

Not modeled as a standalone entity in the current schema.

### 29.5 TenantMfaPolicy

Not modeled as a standalone entity in the current schema.

### 29.6 User

Purpose:

- identity principal for dashboard users

Important relationships:

- memberships, uploaded assets, created templates, created envelopes

Constraints:

- unique email

Lifecycle:

- invited, active, disabled, soft-deleted when necessary

### 29.7 Role

Purpose:

- tenant-scoped RBAC grouping

Constraints:

- unique `(tenantId, name)`

### 29.8 Permission

Purpose:

- reusable permission code catalog

Constraints:

- unique code across the platform

### 29.9 UserTenantMembership

Purpose:

- join user to tenant and role

Constraints:

- unique `(userId, tenantId)`

### 29.10 Template

Purpose:

- business-level reusable signing asset

Lifecycle:

- draft, published, archived

### 29.11 TemplateVersion

Purpose:

- immutable-ish version container for a source document and its field/component configuration

Constraints:

- unique `(templateId, version)`

### 29.12 TemplateField

Purpose:

- recipient-assigned overlay field definition

Constraints:

- bound to one template version and page

### 29.13 TemplateHeaderFooterConfig

Current representation:

- stored in `headerConfig` and `footerConfig` JSON on `TemplateVersion`

### 29.14 TemplateComponent

Purpose:

- non-field layout and reusable content block metadata

### 29.15 TemplateMergeFieldDefinition

Current schema name is `TemplateMergeField`.

Purpose:

- define dynamic substitution variables and scope

### 29.16 DocumentAsset

Purpose:

- uploaded PDF source file with metadata and storage path

### 29.17 Envelope

Purpose:

- execution instance of a signing workflow

### 29.18 EnvelopeDocument

Purpose:

- bind envelope to source asset and template version

### 29.19 EnvelopeRecipient

Purpose:

- recipient participant with routing and tokenized access

### 29.20 EnvelopeStep

Not modeled as a dedicated schema entity today.

Current approximation:

- workflow order is represented through recipient `routingOrder`

### 29.21 SigningSession

Purpose:

- auditable signer interaction session

### 29.22 SignatureArtifact

Purpose:

- encrypted signature representation linked to a signing session

### 29.23 AuditEvent

Purpose:

- immutable-ish event record for business and security actions

### 29.24 NotificationLog

Purpose:

- audit-style operational log for outbound email notifications

### 29.25 WebhookSubscription

Purpose:

- tenant-owned event delivery configuration

### 29.26 WebhookDelivery

Purpose:

- attempt record for a webhook dispatch

### 29.27 ApiKey

Purpose:

- tenant-issued machine credential representation

### 29.28 Usage and Reporting Basis Entities

Reporting today is derived primarily from:

- envelopes
- templates
- audit events

## 30. API Overview

### 30.1 API Style

The API is versioned with URI versioning and a global prefix. Effective routes are under `/api/v1`.

Swagger is exposed at `/docs` when the backend is running.

### 30.2 Auth APIs

Purpose:

- registration, login, refresh, invite acceptance, verification code send and verify

Actors:

- unauthenticated users, invited users, dashboard users

Auth expectation:

- mostly public endpoints

### 30.3 Tenant APIs

Purpose:

- read current tenant, update tenant, update branding, list tenants

Actors:

- dashboard users

### 30.4 User and Role APIs

Purpose:

- manage tenant users and roles

Actors:

- tenant administrative users

### 30.5 Branding and Settings APIs

Purpose:

- update tenant profile and branding

Actors:

- tenant admins or managers

### 30.6 Template APIs

Purpose:

- create templates, list templates, publish, archive, clone, access versions, add fields, update version config

### 30.7 PDF Asset APIs

Purpose:

- upload, list, inspect, download, and token-authorized content access for documents

### 30.8 Envelope APIs

Purpose:

- create, list, inspect, send, void, remind, complete, and read timeline

### 30.9 Signer APIs

Purpose:

- validate signer token, start session, submit fields, complete session

Actors:

- external signers and embedded signers

### 30.10 Embed Session APIs

Purpose:

- create embed session, get session data, report embed events

### 30.11 Webhook and API Key APIs

Purpose:

- manage subscriptions, inspect deliveries, retry deliveries, issue or revoke API keys

### 30.12 Report and Audit APIs

Purpose:

- retrieve audit history and reporting summaries

### 30.13 Common Validation and Error Patterns

Typical errors include:

- invalid credentials
- invalid or expired invite links
- invalid or expired signer or embed tokens
- missing tenant membership
- invalid state transitions
- missing document or recipient linkage

The shared error model expects fields such as status code, message, error, timestamp, and optional correlation ID.

## 31. Core User Flows

### 31.1 Tenant Onboarding Flow

1. User accesses fixed signup page.
2. User submits registration form.
3. Backend creates user, default tenant, default Admin role, and membership.
4. JWTs are issued.
5. User lands in dashboard as initial tenant admin.

### 31.2 Tenant Admin First Login and MFA Enrollment Flow

Desired product flow:

1. Tenant admin signs in.
2. System checks tenant MFA policy.
3. System prompts for enrollment if required.
4. Enrollment completes before dashboard access.

Current implementation note:

- first login works
- MFA enrollment is not fully implemented as a persisted or enforced flow

### 31.3 Branding Setup Flow

1. Tenant admin opens branding settings.
2. Admin enters brand text, colors, URLs, portal values, and custom CSS.
3. Backend upserts tenant branding.
4. Audit event is recorded.

### 31.4 User Invitation and Role Assignment Flow

1. Admin or manager opens users area.
2. User is invited or created.
3. Membership is created or updated.
4. Invite email is sent.
5. Invitee accepts invite through signed URL.
6. Password is set and account becomes active.

### 31.5 Template Creation from PDF Flow

1. User uploads PDF asset.
2. Backend stores file and extracts page metadata.
3. User creates template referencing the document asset.
4. Initial template version is created.
5. User adds fields, components, and merge fields.

### 31.6 Template Publishing Flow

1. Latest template version is selected.
2. Publish request unpublishes prior versions.
3. Latest version becomes published.
4. Template status becomes `PUBLISHED`.
5. Audit event is recorded.

### 31.7 Envelope Creation and Send Flow

1. Sender creates envelope with template and recipients.
2. Envelope remains `DRAFT`.
3. Sender sends envelope.
4. Tokens and expirations are created for recipients.
5. Envelope status becomes `SENT`.
6. Notification emails are attempted.

### 31.8 Multi-Recipient Signing Flow

1. Multiple recipients receive or share envelope context.
2. Each recipient gets a token.
3. Recipients open signing session.
4. Envelope moves to `IN_PROGRESS` once a signer session starts.
5. Each recipient completes independently.
6. Final actionable recipient completion marks the envelope completed.

Current limitation:

- routing order exists on recipients, but strict sequential enforcement is not fully expressed in the reviewed signing service

### 31.9 Approval-Before-Signing Flow

Product intent:

- approvers may act before signers based on recipient type and routing order

Current implementation:

- recipient type includes `APPROVER`, but dedicated approval-specific behavior is not strongly differentiated in backend service flow

### 31.10 Hosted Signer Completion Flow

1. Signer opens tokenized route.
2. Session is validated.
3. PDF renders.
4. Required fields are completed.
5. Field payloads and signature artifacts are submitted.
6. Session is completed.
7. Success screen is shown.

### 31.11 Embedded Signer Completion Flow

1. Host app creates embed session.
2. Iframe loads embed URL.
3. Embed page validates token and loads session.
4. Signing session starts.
5. Signer completes required fields.
6. Completion state is posted to host.

### 31.12 Decline, Void, and Expire Flow

Current implementation clearly supports:

- void
- expiry as a status concept
- completed and declined blocking states during signing validation

Current gap:

- explicit decline endpoint and expiry scheduler behavior are not fully visible in reviewed service code

### 31.13 Signed PDF Download and Audit Verification Flow

Product intent:

- completed documents should be downloadable together with an audit package or certificate

Current implementation:

- document integrity is supported through a generated audit document seal
- final signed PDF flattening and certificate package generation are not yet fully realized in reviewed code

### 31.14 Tenant Settings and Security Policy Change Flow

1. Tenant user edits settings or branding.
2. Backend persists changes.
3. Audit event is recorded.

### 31.15 API and Webhook Configuration Flow

1. Tenant user creates webhook or API key.
2. Secret or key metadata is stored tenant-scoped.
3. Audit event is written.
4. Webhook deliveries or API-based integrations can proceed.

### 31.16 Cross-Tenant Isolation Validation Flow

1. Request is authenticated with tenant-scoped identity.
2. Service query filters by tenant.
3. If a resource is outside the tenant, lookup returns not found or unauthorized.
4. Recipient routes validate through token-to-envelope relationships instead of direct tenant claims.

## 32. Functional Flow Breakdown by Module

### 32.1 Authentication and Access

Purpose:

- onboard users, authenticate them, activate invites, verify codes, and manage refresh tokens

Actors:

- public users, invited users, dashboard users

Trigger:

- login, register, invite acceptance, verification request

Main Flow:

- validate identity -> issue or refresh tokens -> persist client auth context

Alternate Flow:

- invite flow activates existing or newly invited user

Failure Flow:

- invalid credentials, inactive account, invalid invite, expired code

Validation Rules:

- unique email
- active status for login
- signed invite token validity
- code TTL and attempt limit

Permissions Involved:

- public endpoints, membership-derived post-login permissions

Data Touched:

- user, tenant, membership, role, audit event

Audit Implications:

- login and user creation events recorded

Current gaps:

- forgot password and reset password are not implemented
- session timeout policy is token-expiration-based, not tenant-policy-based
- MFA enforcement is not implemented

### 32.2 Tenant Management

Purpose:

- manage tenant profile and branding

Actors:

- tenant admins and managers

Main Flow:

- fetch current tenant -> update profile -> update branding

Failure Flow:

- tenant not found

Audit Implications:

- tenant updates recorded

### 32.3 Branding

Purpose:

- configure tenant identity across customer-facing surfaces

Current Gaps:

- no preview/publish/revert lifecycle
- no dedicated asset upload management for branding files
- login page not tenant-customizable

### 32.4 User and Role Management

Purpose:

- create, update, invite, disable, and role-assign tenant users

Alternate Flow:

- re-invite or reactivate soft-deleted user if email already exists

Failure Flow:

- duplicate membership
- self-delete blocked
- system role modification blocked

Audit Implications:

- user disablement and invitation-related changes should be reflected in audit trail

### 32.5 Settings

Purpose:

- update tenant metadata and defaults

Current Gaps:

- no dedicated MFA, session, compliance, or notification policy entities

### 32.6 Template Management

Purpose:

- define reusable signing blueprints

Main Flow:

- create template -> attach version -> add fields/components/merge fields -> publish -> archive or clone

Failure Flow:

- missing template
- missing version

### 32.7 PDF Import and Overlay Rendering

Purpose:

- import source PDFs and preserve page-relative positioning for overlays

Validation Rules:

- intended PDF-only input, though current service behavior around parse failures should be hardened

### 32.8 Template Composition Flexibility

Purpose:

- support richer authored content beyond pure signing fields

Current Gaps:

- runtime component rendering and final document materialization are not fully product-complete for every component type

### 32.9 Envelope and Document Workflow

Purpose:

- operationalize a template for recipients

Main Flow:

- create -> send -> remind -> complete or void

Validation Rules:

- status transition validation
- at least one recipient required before send

### 32.10 Signing Experience

Purpose:

- public signer capture workflow

Failure Flow:

- invalid token
- expired token
- completed session
- declined or voided state

### 32.11 Embedded End-User Demo App

Purpose:

- demonstrate tenant-side embedded signing integration

Important Behavior:

- uses local auth in the demo app to create embed sessions
- forwards events between iframe and host UI

### 32.12 Notifications and Emails

Purpose:

- user communication with auditability

Failure Flow:

- SendGrid missing or failure leads to failed notification log state

### 32.13 Webhooks, API Keys, and Integrations

Purpose:

- support machine-to-machine integration and outbound event delivery

Failure Flow:

- failed webhook deliveries preserve failure reason and retry metadata

### 32.14 Reporting and Dashboard

Purpose:

- tenant operational visibility

### 32.15 Audit and Compliance

Purpose:

- preserve traceability over critical actions

Current Gap:

- immutability is logical rather than guaranteed through external WORM storage or append-only infrastructure

## 33. Validation and Error Handling Philosophy

The system generally follows these patterns:

- validate DTOs at the Nest global pipe layer
- reject unknown input through whitelist and forbidNonWhitelisted
- validate business state transitions in services
- validate entity ownership and tenant scope in services
- return typed API error objects with consistent fields where possible

Notable error classes used include:

- `BadRequestException`
- `UnauthorizedException`
- `ForbiddenException`
- `NotFoundException`
- `ConflictException`

## 34. Security Considerations

### 34.1 Strong Areas

- JWT-based dashboard authentication
- bcrypt password hashing
- HMAC-signed invite tokens
- signer and embed token expiry handling
- AES-256-GCM encryption for stored signature payloads
- HMAC signing for outgoing webhooks
- global rate limiter
- structured logging and correlation IDs
- public signer document access checked against recipient token relationship

### 34.2 Required Hardening Areas

- backend route-level permission enforcement is incomplete
- verification code MFA is not persisted or enforced
- invite and verification codes use in-memory state that is not horizontally scalable
- embed postMessage origin fallback to `*` should be avoided in hardened production mode
- final signed document generation and long-term integrity workflow need clearer operational hardening

### 34.3 Abuse Prevention Examples

Lower role attempts privileged action:

- intended response is permission denial, but backend enforcement is incomplete until route decorators are added

Tenant user attempts cross-tenant access:

- service-level tenant filters should block access

Signer tries to access dashboard features:

- signer only receives public tokenized routes and has no JWT dashboard session

Viewer or auditor tries to edit data:

- UI should block actions; backend must be strengthened to enforce permission checks explicitly

Sender tries to change restricted tenant settings:

- intended behavior is restriction by permission or role, but this needs backend route metadata to be fully reliable

## 35. Environment and Configuration

### 35.1 Core Environment Variables

The platform uses environment variables for:

- runtime mode and port
- API prefix and CORS origins
- database connection
- Redis host and port
- JWT and refresh secrets
- signer token secret and expiration
- storage driver and local path
- SendGrid configuration
- application web URL
- logging level and format
- rate limiting

### 35.2 Conceptual Categories

| Category        | Examples                                                        |
| --------------- | --------------------------------------------------------------- |
| App runtime     | `NODE_ENV`, `PORT`, `API_PREFIX`                                |
| Database        | `DATABASE_URL`                                                  |
| Redis           | `REDIS_HOST`, `REDIS_PORT`                                      |
| Auth            | `JWT_SECRET`, `JWT_REFRESH_SECRET`                              |
| Signer security | `SIGNER_TOKEN_SECRET`, `SIGNER_TOKEN_EXPIRATION`                |
| Storage         | `STORAGE_DRIVER`, `STORAGE_LOCAL_PATH`                          |
| Email           | `SENDGRID_API_KEY`, `SENDGRID_FROM_EMAIL`, `SENDGRID_FROM_NAME` |
| Frontend URL    | `APP_WEB_URL`                                                   |

## 36. Local Development Setup

### 36.1 Prerequisites

- Node.js 20+
- npm 10+
- PostgreSQL access or Docker-based local database
- Redis access or Docker-based local Redis

### 36.2 Workspace Setup

Known working setup sequence:

1. Run `npm install` at repo root.
2. Build the shared package.
3. Generate Prisma client.
4. Run migrations if needed.
5. Seed local demo data if desired.
6. Start backend.
7. Start frontend.

### 36.3 Windows Note

If `node_modules` originated from macOS or Linux, Windows shims can be incorrect. Running `npm install` at repo root regenerates local command shims correctly.

### 36.4 Prisma Note

If the Prisma client was generated on another OS, regenerate it on the local machine with `npx prisma generate` inside `apps/backend`.

## 37. Project Structure / Folder Structure

```text
Pilot/
  apps/
    backend/
      prisma/
      src/
        common/
        config/
        health/
        modules/
        prisma/
      test/
    web/
      src/
        components/
        contexts/
        hooks/
        layouts/
        lib/
        pages/
  packages/
    shared/
      src/
  docs/
  docker/
  storage/
```

## 38. Build / Run / Migration / Seed Commands

Verified commands from workspace scripts:

```bash
npm run shared:build
npm run backend:dev
npm run backend:build
npm run backend:start
npm run web:dev
npm run web:build
npm run db:generate
npm run db:migrate
npm run db:seed
npm run lint
npm run typecheck
npm run test
npm run docker:up
npm run docker:down
```

Backend-local commands also include:

```bash
npx prisma generate
npx prisma migrate dev
ts-node prisma/seed.ts
```

Current operational note:

- Docker daemon must be running for compose-based infrastructure startup

## 39. Testing Strategy

### 39.1 Current Test Stack

- backend: Jest
- frontend: Vitest

### 39.2 What Should Be Tested

High-priority unit and integration areas include:

- auth service token and invite logic
- permission and tenant isolation behavior
- template versioning and clone behavior
- envelope status transitions
- signing token validation and completion logic
- embed session creation and expiration handling
- webhook signature generation and retry behavior
- notification delivery failure handling

### 39.3 High-Risk Regression Areas

- cross-tenant access
- token expiration logic
- template field coordinate accuracy
- signing completion state propagation
- notification triggers
- webhook delivery bookkeeping
- user removal and soft-delete behavior

### 39.4 Test Data Expectations

The seeded demo tenant provides a baseline local test dataset with:

- one tenant
- admin, editor, and viewer roles
- a demo admin account

## 40. QA / UAT Collaboration Notes

QA and UAT should validate:

- tenant registration and initial dashboard access
- invite acceptance and repeated invite scenarios
- settings and branding persistence
- PDF upload with valid and invalid inputs
- template authoring across multi-page PDFs
- envelope send, remind, void, and completion flows
- hosted signing on desktop and mobile viewports
- embedded signing state propagation to host app
- webhook creation and failed delivery retry behavior
- audit visibility and correctness after critical operations

QA should also explicitly document current gaps versus product expectations, especially around MFA, password recovery, platform admin models, and strict approval routing.

## 41. Deployment / Operational Notes

### 41.1 Runtime Topology

Expected deployment components:

- backend API service
- frontend web service or static hosting plus reverse proxy
- PostgreSQL
- Redis
- storage volume or object storage

### 41.2 Docker Assets

The repo includes:

- docker compose file
- backend Dockerfile
- frontend Dockerfile
- Nginx config

### 41.3 Operational Concerns

- Prisma migrations should be applied before runtime rollout
- secrets must be injected securely and never committed
- SendGrid and webhook endpoints should be configured per environment
- file storage path strategy must align with persistence requirements

## 42. Logging / Monitoring / Observability

### 42.1 Logging

The backend uses Pino with:

- pretty output in development
- structured logging in production
- redaction for authorization and cookie headers

### 42.2 Correlation

Correlation ID middleware applies across routes so requests can be traced end to end through logs and error output.

### 42.3 Health

Health endpoints are exposed under `/api/v1/health` and `/api/v1/health/ready`.

### 42.4 Monitoring Gaps

The codebase does not yet show a full metrics, tracing, or alerting subsystem. Observability is primarily log- and audit-driven at present.

## 43. Risks / Known Limitations

### 43.1 Remediated Items (Completed)

The following risks and gaps have been remediated as of this update:

1. **Backend permission enforcement** — `@RequirePermissions` decorators applied to ALL 10 controllers (templates, envelopes, users, roles, webhooks, api-keys, tenants, reports, audit, document-assets). All routes now have RBAC enforcement via PermissionsGuard. **STATUS: RESOLVED**

2. **MFA not implemented** — Full TOTP-based MFA module created (`modules/mfa/`). Enrollment, verification, recovery codes, disable flow. Login flow modified to detect MFA-enabled users and issue challenge tokens. Verify-MFA endpoint added. Frontend MFA settings page created. **STATUS: RESOLVED**

3. **Forgot/reset password absent** — Full implementation with crypto-secure tokens, SHA-256 hashing, DB persistence, expiry validation, email delivery, and audit logging. Frontend pages for both flows created. **STATUS: RESOLVED**

4. **Embed postMessage using wildcard origin** — `postToHost()` now refuses to send messages when no origin is configured, preventing cross-origin data leakage. Test updated to verify new secure behavior. **STATUS: RESOLVED**

5. **No super-admin governance** — SuperAdmin module created with guard, service, and controller. Tenant listing, detail, suspend/activate, cross-tenant user listing, system stats. Frontend dashboard page created. **STATUS: RESOLVED**

6. **No template unarchive** — `unarchive()` method added to templates.service.ts with audit logging. Controller route added. **STATUS: RESOLVED**

7. **No approval routing** — `submitApproval()` and `declineSigning()` methods added to signing.service.ts. Validates APPROVER type, checks routing order, handles auto-decline on rejection. Controller routes added. **STATUS: RESOLVED**

8. **No PDF flattening** — `downloadFinal()` method added to envelopes.service.ts using pdf-lib. Writes field values as text overlays and flattens form fields. **STATUS: RESOLVED**

9. **No certificate generation** — `generateCertificate()` method added to envelopes.service.ts. Generates full evidence PDF with signer info, IP addresses, user agents, audit trail, and document seal reference. **STATUS: RESOLVED**

10. **No branded email theming** — EmailTemplates module created with CRUD, tenant-to-default fallback resolution, and `{{placeholder}}` template rendering. Frontend controller with permissions. **STATUS: RESOLVED**

11. **No webhook retry** — WebhookRetryWorker created with polling-based retry, exponential backoff (1m/5m/15m/1h/4h), max 5 attempts. Registered in WebhooksModule. **STATUS: RESOLVED**

12. **No API key rotation** — `rotate()` method added to api-keys.service.ts. Revokes old key and creates replacement with same configuration. **STATUS: RESOLVED**

13. **No webhook test delivery** — `testDelivery()` method added to webhooks.service.ts. Generates test payload and delivers to endpoint. **STATUS: RESOLVED**

14. **No multi-format document import** — DocumentImport module created. Validates file types (PDF/DOCX/TXT/RTF/HTML) and converts to HTML for template builder. **STATUS: RESOLVED**

15. **No tenant security policy** — TenantSecurityPolicy model added to schema. CRUD endpoints on tenants controller. Frontend SecurityPolicyPage with MFA requirements, password policy, session/lockout settings. **STATUS: RESOLVED**

### 43.2 Remaining Known Limitations

- Verification codes for email login are stored in memory (Map) and do not scale across multiple instances. Recommendation: migrate to Redis or database-backed storage.
- Branding assets are URL-based rather than managed as first-class binary assets.
- Login and signup UI are intentionally fixed (animated shader) and not tenant-customizable.
- Webhook retry uses polling rather than a dedicated message queue (BullMQ). For high-volume production, consider queue-based approach.
- Some product-level roles (e.g., CC, Witness) are conceptual only and not first-class in the authorization model.

## 44. Future Enhancements

Recommended future enhancements include:

- migrate in-memory verification codes to Redis or database persistence
- add BullMQ-based webhook retry for production scale
- support branded binary asset management (logo uploads)
- add richer reporting exports and operational analytics (CSV/PDF export)
- add immutable document seal verification tooling
- add tenant-customizable login/signup branding
- implement CC and Witness recipient role support
- add SSO/SAML integration for enterprise tenants
- add rate limiting per-tenant and per-API-key
- add WebSocket real-time signing status updates

## 45. New Developer Onboarding Guide

1. Read this document first.
2. Review `apps/backend/src/app.module.ts` for module composition.
3. Review `apps/web/src/App.tsx` for route map.
4. Review `apps/backend/prisma/schema.prisma` for the domain model.
5. Review `packages/shared/src/index.ts` for enums and shared contracts.
6. Run local setup, seed demo data, and sign in with the seeded admin user.
7. Walk the major flows manually: signup, invite, template creation, send envelope, hosted sign, embed sign.
8. All backend routes now enforce RBAC via `@RequirePermissions`. When adding new endpoints, always add the appropriate permission decorator.
9. Before changing signing flows, understand token validation, session creation, and audit/event side effects.
10. When adding new entities or flows, model tenant ownership explicitly and document state transitions.

## 46. Glossary

| Term                 | Meaning                                             |
| -------------------- | --------------------------------------------------- |
| Tenant               | Organization boundary for data isolation            |
| Membership           | User-to-tenant association carrying a role          |
| Role                 | Tenant-scoped RBAC group                            |
| Permission           | Atomic action code used for authorization decisions |
| Document Asset       | Uploaded source PDF                                 |
| Template             | Reusable signing blueprint                          |
| Template Version     | Versioned composition of one template               |
| Envelope             | Execution instance of a signing process             |
| Recipient            | Participant in an envelope                          |
| Signing Session      | Token-scoped signer interaction record              |
| Signature Artifact   | Persisted representation of a signature input       |
| Audit Event          | Recorded business or security action                |
| Webhook Subscription | Tenant-configured outbound event destination        |
| Webhook Delivery     | One attempt to deliver an event                     |
| API Key              | Tenant machine credential metadata                  |

## 47. Appendix / Notes

### 47.1 Implemented Backend Module Inventory

- auth
- tenants
- users
- roles
- templates
- document-assets
- envelopes
- recipients
- signing
- embed
- notifications
- webhooks
- api-keys
- reports
- audit
- storage
- mfa
- super-admin
- email-templates
- document-import

### 47.2 Seeded Demo Access

The backend seed script creates a demo admin account:

- email: `admin@demo.com`
- password: `Admin123!`

### 47.3 Canonical Technical Sources Used

This document is grounded in the current repository structure and verified against:

- backend modules and services
- frontend routes and pages
- Prisma schema
- shared enums and constants
- root workspace scripts

### 47.4 Interpretation Rule

Where the product brief requested broader enterprise behavior than the current codebase implements, this document intentionally marks the difference rather than pretending the feature already exists. That distinction is critical for safe development, QA planning, architectural review, and roadmap conversations.
