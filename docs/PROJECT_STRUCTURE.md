# Project Structure — AuthentiSign

This document explains what every folder and file in the repository does, so you can quickly find where to make changes.

---

## Top-Level Layout

```
Pilot/                              ← Workspace root (npm workspaces)
├── package.json                    ← Root scripts: backend:dev, web:dev
├── CLAUDE.md                       ← AI assistant context file
├── apps/
│   ├── backend/                    ← NestJS REST API
│   └── web/                        ← React SPA
├── packages/
│   └── shared/                     ← Shared TypeScript types (enums, interfaces)
├── docs/                           ← All documentation (you are here)
├── docker/                         ← Docker Compose + Dockerfiles + Nginx
└── storage/                        ← Uploaded files (local dev only, not committed)
```

### Root `package.json` scripts

```json
{
  "backend:dev": "cd apps/backend && npm run dev",
  "web:dev": "cd apps/web && npx vite"
}
```

---

## Backend: `apps/backend/`

```
apps/backend/
├── package.json                    ← Backend dependencies (NestJS, Prisma, etc.)
├── tsconfig.json                   ← TypeScript configuration
├── nest-cli.json                   ← NestJS build configuration
├── jest.config.js                  ← Test runner config
│
├── prisma/
│   ├── schema.prisma               ← ✅ Database model definitions (source of truth)
│   ├── seed.ts                     ← Seed script for dev data (admin@demo.com)
│   ├── seed-demo-envelope.ts       ← Creates a demo envelope for testing
│   ├── migrations/                 ← Versioned SQL migration files (auto-generated)
│   └── check-state.js              ← Dev util: inspect DB state
│
├── scripts/
│   ├── assign-admin-perms.js       ← Dev util: grant all permissions to a user
│   └── check-counts.js             ← Dev util: count records in tables
│
├── storage/                        ← Uploaded PDF files (local driver)
│   └── {tenantId}/documents/       ← Files organized by tenant
│
├── test/
│   └── app.e2e-spec.ts             ← End-to-end tests (supertest)
│
└── src/
    ├── main.ts                     ← App bootstrap: port, Swagger, CORS, guards
    ├── app.module.ts               ← Root module: imports all feature modules
    │
    ├── config/
    │   └── config.validation.ts    ← env var schema (validates on startup)
    │
    ├── health/
    │   └── health.controller.ts    ← GET /api/v1/health (public, no auth)
    │
    ├── prisma/
    │   ├── prisma.module.ts        ← Global Prisma module
    │   └── prisma.service.ts       ← PrismaClient singleton
    │
    ├── common/
    │   ├── decorators/
    │   │   ├── current-user.decorator.ts     ← @CurrentUser() — reads JWT payload
    │   │   ├── current-tenant.decorator.ts   ← @CurrentTenantId() — reads tenantId from JWT
    │   │   ├── public.decorator.ts           ← @Public() — bypass JWT auth guard
    │   │   └── require-permissions.decorator.ts ← @RequirePermissions('code')
    │   ├── guards/
    │   │   └── permissions.guard.ts          ← Checks permissions[] in JWT
    │   ├── filters/
    │   │   └── http-exception.filter.ts      ← Formats all errors with correlationId
    │   ├── middleware/
    │   │   └── correlation-id.middleware.ts  ← Attaches X-Correlation-ID to each req
    │   └── dto/
    │       └── pagination.dto.ts             ← Shared { page, limit, sortBy, sortOrder }
    │
    └── modules/                    ← Feature modules (one per domain)
        ├── auth/                   ← Authentication (described below)
        ├── tenants/
        ├── users/
        ├── roles/
        ├── templates/
        ├── document-assets/
        ├── envelopes/
        ├── recipients/
        ├── signing/
        ├── embed/
        ├── audit/
        ├── webhooks/
        ├── api-keys/
        ├── notifications/
        ├── storage/
        ├── reports/
        ├── mfa/
        ├── super-admin/
        ├── email-templates/
        └── document-import/
```

### Pattern: Inside each feature module

Every module follows the same structure. Using `envelopes` as an example:

```
modules/envelopes/
├── envelopes.module.ts         ← Declares providers, imports (e.g. StorageModule)
├── envelopes.controller.ts     ← HTTP routes: @Get(), @Post(), etc.
├── envelopes.service.ts        ← Business logic + database queries via Prisma
└── dto/
    ├── create-envelope.dto.ts  ← Shape of POST body (with @IsString, @IsUUID, etc.)
    └── void-envelope.dto.ts    ← Shape of void request body
```

**Rule:** Controllers are thin — they parse requests, delegate to the service, and format responses. All business logic lives in services.

---

### Key Backend Modules Explained

#### `auth/`

Handles user identity and session tokens.

| File                                      | Purpose                                                                                                                                         |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `auth.controller.ts`                      | Routes: `/login`, `/register`, `/refresh`, `/forgot-password`, `/reset-password`, `/accept-invite`, `/send-code`, `/verify-code`, `/verify-mfa` |
| `auth.service.ts`                         | Login with lockout, registration, password reset, MFA challenge                                                                                 |
| `guards/jwt-auth.guard.ts`                | Validates JWT on every request (unless `@Public()`)                                                                                             |
| `strategies/jwt.strategy.ts`              | Extracts and verifies JWT Bearer token                                                                                                          |
| `services/login-attempt.service.ts`       | Tracks failed login attempts and enforces lockout                                                                                               |
| `validators/password-policy.validator.ts` | Validates password against `TenantSecurityPolicy` rules                                                                                         |

#### `signing/`

Handles the public (no login required) signing experience.

| File                       | Purpose                                                                     |
| -------------------------- | --------------------------------------------------------------------------- |
| `signing.controller.ts`    | Public routes: `GET/POST /signing/session/:token/*`                         |
| `signing.service.ts`       | Field value submission, AES-256-GCM signature encryption, session lifecycle |
| `signing-token.service.ts` | Validates and resolves signing tokens (access token → recipient)            |
| `signing-redirect.util.ts` | Builds and validates hosted signing URLs                                    |

#### `envelopes/`

Core workflow engine.

| File                      | Purpose                                                                          |
| ------------------------- | -------------------------------------------------------------------------------- |
| `envelopes.controller.ts` | CRUD + actions: send, void, remind, complete, download, certificate              |
| `envelopes.service.ts`    | Status machine, email triggers, PDF flattening with signature images on download |

#### `storage/`

File I/O abstraction.

| File                 | Purpose                                                                  |
| -------------------- | ------------------------------------------------------------------------ |
| `storage.service.ts` | `saveFile()`, `getFile()`, `deleteFile()` — routes to local or S3 driver |
| `storage.module.ts`  | Decorated `@Global()` so any module can inject `StorageService`          |

---

## Frontend: `apps/web/`

```
apps/web/
├── index.html                  ← HTML entry point
├── vite.config.ts              ← Proxies /api → localhost:3001 in dev
├── tailwind.config.js          ← Tailwind CSS config
├── tsconfig.json
│
└── src/
    ├── main.tsx                ← React root: wraps App in QueryClient, Router, AuthContext
    ├── App.tsx                 ← All routes defined here (React Router v6)
    ├── index.css               ← Tailwind base styles
    │
    ├── contexts/
    │   └── AuthContext.tsx     ← Global auth state: login(), logout(), user, permissions
    │
    ├── lib/
    │   ├── api.ts              ← Axios client + all API functions (authApi, envelopesApi, etc.)
    │   └── cn.ts               ← Tailwind class merge utility (clsx + tailwind-merge)
    │
    ├── hooks/
    │   ├── useAuth.ts          ← Reads AuthContext
    │   ├── useDebounce.ts      ← Debounce hook for search inputs
    │   └── usePagination.ts    ← Shared pagination state hook
    │
    ├── layouts/
    │   └── DashboardLayout.tsx ← Sidebar + topbar shell for authenticated pages
    │
    ├── components/
    │   ├── ProtectedRoute.tsx          ← Wraps routes requiring authentication
    │   ├── PermissionRoute.tsx         ← Wraps routes requiring a specific permission
    │   ├── SignatureModal.tsx           ← Signature capture: Type / Draw / Upload tabs
    │   └── ui/                         ← Reusable UI primitives
    │       ├── Badge.tsx
    │       ├── Button.tsx
    │       ├── Card.tsx
    │       ├── EmptyState.tsx
    │       ├── Input.tsx
    │       ├── Modal.tsx
    │       ├── Pagination.tsx
    │       ├── Select.tsx
    │       ├── Spinner.tsx
    │       ├── Table.tsx
    │       └── Toast.tsx
    │
    └── pages/                  ← One directory per route
        ├── auth/               ← Login, Register, ForgotPassword, ResetPassword, AcceptInvite
        ├── dashboard/          ← DashboardHome (stats cards)
        ├── templates/          ← List, Create, Edit, Detail pages
        ├── envelopes/          ← List, Create, Detail pages
        ├── signing/            ← SignerPage (public — PDF viewer + field overlay)
        ├── embed/              ← EmbedSignerPage (iframe variant)
        ├── users/              ← UserListPage (invite, disable users)
        ├── roles/              ← RoleListPage (assign permissions)
        ├── audit/              ← AuditPage (event log table)
        ├── notifications/      ← NotificationLogsPage
        ├── reports/            ← ReportsPage (charts)
        ├── settings/           ← SettingsPage, BrandingPage, MfaSettingsPage, SecurityPolicyPage
        ├── webhooks/           ← WebhookListPage (CRUD)
        ├── api-keys/           ← ApiKeyListPage (create/revoke)
        ├── admin/              ← SuperAdminPage (cross-tenant management)
        └── demo/               ← DemoLandingPage, DemoEmbedPage, DemoCompletedPage
```

### How routes work

`App.tsx` defines all routes. Public routes (signing, login) are outside `<ProtectedRoute>`. Protected routes require authentication. Some routes also require a specific permission via `<PermissionRoute permission="envelopes.create">`.

```tsx
// Public
<Route path="/sign/:token" element={<SignerPage />} />

// Authenticated only
<Route element={<ProtectedRoute />}>
  <Route element={<DashboardLayout />}>
    <Route path="/envelopes" element={<EnvelopeListPage />} />

    {/* With permission gate */}
    <Route element={<PermissionRoute permission="envelopes.create" />}>
      <Route path="/envelopes/new" element={<EnvelopeCreatePage />} />
    </Route>
  </Route>
</Route>
```

---

## Shared Package: `packages/shared/`

```
packages/shared/
├── package.json        ← name: "@signdoc/shared"
├── tsconfig.json       ← Compiles to dist/
└── src/
    └── index.ts        ← All exports: enums, interfaces, constants
```

**Exports include:**

- `TenantStatus`, `UserStatus`, `TemplateStatus`, `EnvelopeStatus`, `RecipientStatus` enums
- `FieldType`, `SignatureType`, `AuditAction`, `WebhookEvent` enums
- `PASSWORD_RESET_TOKEN_TTL_MS` constant
- Various shared TypeScript interfaces

**Important:** Always rebuild after changes:

```bash
cd packages/shared && npx tsc
```

---

## Docker: `docker/`

```
docker/
├── docker-compose.yml      ← Orchestrates backend + web + postgres + nginx
├── Dockerfile.backend      ← Multi-stage build for NestJS
├── Dockerfile.web          ← Builds React app, serves via nginx
└── nginx.conf              ← Reverse proxy: / → web, /api → backend
```

---

## Configuration: Environment Variables

All environment variables are declared and validated in `apps/backend/src/config/config.validation.ts`. The startup will **fail fast** if required variables are missing.

| Variable                   | Required | Default                    | Purpose                                    |
| -------------------------- | -------- | -------------------------- | ------------------------------------------ |
| `DATABASE_URL`             | ✅       | —                          | PostgreSQL connection string               |
| `JWT_SECRET`               | ✅       | —                          | Signs access tokens                        |
| `JWT_REFRESH_SECRET`       | ✅       | —                          | Signs refresh tokens                       |
| `SIGNER_TOKEN_SECRET`      | ✅       | —                          | Signs public signer tokens                 |
| `PORT`                     | —        | `3001`                     | API listen port                            |
| `NODE_ENV`                 | —        | `development`              | Enables pretty logging if not `production` |
| `CORS_ORIGINS`             | —        | `http://localhost:5173`    | Comma-separated allowed origins            |
| `STORAGE_DRIVER`           | —        | `local`                    | `local` or `s3`                            |
| `STORAGE_LOCAL_PATH`       | —        | `./storage`                | Local file storage root                    |
| `SENDGRID_API_KEY`         | —        | —                          | Email delivery (skipped if missing)        |
| `SENDGRID_FROM_EMAIL`      | —        | —                          | From address for emails                    |
| `APP_WEB_URL`              | —        | —                          | Base URL for links in emails               |
| `JWT_EXPIRATION`           | —        | `15m`                      | Access token lifetime                      |
| `JWT_REFRESH_EXPIRATION`   | —        | `7d`                       | Refresh token lifetime                     |
| `SIGNATURE_ENCRYPTION_KEY` | —        | falls back to `JWT_SECRET` | AES-256-GCM key for signature data         |
