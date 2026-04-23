# CLAUDE.md — SignDoc Platform Operational Memory

> **LOAD THIS FIRST. Do NOT re-read repo unless task requires files not covered here.**

---

## 1. PROJECT IDENTITY

| Key | Value |
|-----|-------|
| Name | SignDoc Platform |
| Type | Enterprise multi-tenant document signing platform (DocuSign-like) |
| Architecture | Monorepo (npm workspaces) — NestJS API + React SPA + shared types |
| Node | v20+ required (`.nvmrc`) |
| Database | PostgreSQL 16 (Azure: `psqluvationdev.postgres.database.azure.com`) |
| Queue/Cache | Redis 7 |

---

## 2. STACK SUMMARY

| Layer | Tech | Location |
|-------|------|----------|
| Backend API | NestJS 10.3, TypeScript 5.3, Prisma 5.22 | `apps/backend/` |
| Frontend SPA | React 18.2, Vite 5.1, TanStack Query 5, Tailwind 3.4 | `apps/web/` |
| Shared Types | TypeScript enums/interfaces, compiled to CJS | `packages/shared/` |
| Database | PostgreSQL 16 + Prisma ORM | `apps/backend/prisma/` |
| Infra | Docker Compose, Nginx, GitHub Actions CI | `docker/`, `.github/` |
| Testing | Jest 29 (backend), Vitest 1.3 (frontend) | `*.spec.ts` files |

---

## 3. REPO MAP

```
Pilot/                              # Workspace root
├── CLAUDE.md                       # ← YOU ARE HERE (memory file)
├── .env.example                    # Env template (safe)
├── package.json                    # Workspace scripts
│
├── apps/backend/                   # NestJS API (port 3001)
│   ├── src/
│   │   ├── main.ts                 # Bootstrap (prefix=/api, versioning=URI/v1)
│   │   ├── app.module.ts           # Root module (global guards: Throttler, JWT, Permissions)
│   │   ├── config/                 # Env validation
│   │   ├── health/                 # GET /api/v1/health (public)
│   │   ├── prisma/                 # DB connection service
│   │   ├── common/                 # Decorators, guards, filters, middleware
│   │   └── modules/               # 15 feature modules ↓
│   │       ├── auth/              # 🔐 Register, login, JWT, refresh
│   │       ├── tenants/           # Multi-tenant CRUD + branding
│   │       ├── users/             # User management per tenant
│   │       ├── roles/             # RBAC role + permission assignment
│   │       ├── api-keys/          # 🔐 Service API key management
│   │       ├── templates/         # Document template CRUD + versioning
│   │       ├── document-assets/   # PDF upload, storage, page extraction
│   │       ├── envelopes/         # Signing workflow (draft→sent→completed)
│   │       ├── recipients/        # Signer/approver management
│   │       ├── signing/           # 🔐 Public signing session (token-based)
│   │       ├── webhooks/          # 🔐 Event delivery + HMAC signing
│   │       ├── audit/             # Audit event logging
│   │       ├── notifications/     # Email notification logs
│   │       ├── reports/           # Analytics endpoints
│   │       └── storage/           # Local/S3 file storage abstraction
│   ├── prisma/
│   │   ├── schema.prisma          # 🔐 Database models (23 tables)
│   │   ├── migrations/            # Schema history
│   │   └── seed.ts                # Dev data seeder
│   ├── test/                      # E2E tests
│   └── .env                       # 🔐 SECRETS (never read unless required)
│
├── apps/web/                       # React SPA (port 5173)
│   ├── src/
│   │   ├── App.tsx                 # Routes (React Router v6)
│   │   ├── contexts/AuthContext.tsx # Auth state + token management
│   │   ├── lib/api.ts              # Axios client (baseURL=/api/v1)
│   │   ├── layouts/                # DashboardLayout
│   │   ├── components/             # UI primitives + route guards
│   │   ├── hooks/                  # useAuth, useDebounce, usePagination
│   │   └── pages/                  # 12 page modules
│   └── vite.config.ts              # Dev proxy: /api→localhost:3001
│
├── packages/shared/                # @signdoc/shared
│   ├── src/index.ts                # Enums + interfaces (TenantStatus, AuditAction, etc.)
│   └── dist/                       # Compiled CJS output
│
└── docker/                         # Container setup
    ├── docker-compose.yml
    ├── Dockerfile.backend
    ├── Dockerfile.web
    └── nginx.conf
```

---

## 4. SENSITIVE ZONES — DO NOT MODIFY WITHOUT APPROVAL

| Zone | Files | Risk |
|------|-------|------|
| **Auth/JWT** | `modules/auth/`, `common/guards/`, `common/decorators/` | CRITICAL |
| **Signing** | `modules/signing/`, envelope workflow | CRITICAL |
| **API Keys** | `modules/api-keys/` | CRITICAL |
| **Webhooks** | `modules/webhooks/` (HMAC signing) | HIGH |
| **DB Schema** | `prisma/schema.prisma`, `prisma/migrations/` | HIGH |
| **Secrets** | `apps/backend/.env`, docker secrets | CRITICAL |
| **Global Guards** | `app.module.ts` (APP_GUARD providers) | HIGH |
| **Infra** | `docker/`, `.github/workflows/`, `Dockerfile.*` | HIGH |
| **Public API** | All `*.controller.ts` route definitions | HIGH |
| **Shared Types** | `packages/shared/src/index.ts` (breaking = both apps) | MEDIUM |

---

## 5. CODING STANDARDS

### Backend (NestJS)
- **Pattern**: Module → Controller → Service → Prisma
- **Auth**: Global guards (JWT + Permissions via APP_GUARD). Use `@Public()` to bypass.
- **Tenant isolation**: All queries filter by `tenantId` from JWT payload
- **DTOs**: class-validator decorators, whitelist: true, forbidNonWhitelisted: true
- **Pagination**: Return `{ data: T[], meta: { total, page, limit, totalPages } }`
- **Audit**: Create `auditEvent` entries for all state-changing operations
- **Error format**: `{ statusCode, message, error, correlationId }`
- **Naming**: camelCase (vars/functions), PascalCase (classes/types), kebab-case (files)

### Frontend (React)
- **State**: AuthContext for auth, TanStack Query for server state
- **API**: Centralized Axios client in `lib/api.ts` with interceptors
- **Routes**: Protected via `<ProtectedRoute>` and `<PermissionRoute>`
- **Styling**: Tailwind CSS utility classes, no CSS modules
- **Components**: Functional components, hooks pattern

### Shared
- **Build before use**: `cd packages/shared && npx tsc` (outputs to dist/)
- **Import**: `import { EnvelopeStatus } from '@signdoc/shared'`

---

## 6. KEY WORKFLOWS

### Build & Run
```bash
# Prerequisites: Node 20+, nvm
source ~/.nvm/nvm.sh && nvm use 20

# Build shared (required first)
cd packages/shared && npx tsc

# Backend
cd apps/backend
npx nest build                    # Compile to dist/src/
node dist/src/main.js             # Start on :3001

# Frontend
cd apps/web
npx vite                          # Dev server on :5173 (proxies /api→:3001)

# Database
cd apps/backend
npx prisma migrate dev            # Apply migrations
npx prisma generate               # Regenerate client
ts-node prisma/seed.ts            # Seed dev data
```

### Test
```bash
cd apps/backend && npx jest          # 8 suites, 32 tests
cd apps/web && npx vitest run        # Frontend tests
```

### API Routes (prefix: /api/v1)
| Module | Routes |
|--------|--------|
| Health | `GET /health`, `GET /health/ready` (public) |
| Auth | `POST /auth/register`, `/login`, `/refresh` (public) |
| Users | `GET/POST /users`, `GET/PATCH /users/:id`, `POST /users/invite` |
| Tenants | `GET /tenants/current`, `PATCH /tenants/current`, `PATCH /tenants/current/branding` |
| Roles | CRUD `/roles`, `POST /roles/:id/permissions` |
| Templates | CRUD `/templates`, `POST /:id/publish\|archive\|clone`, versions + fields |
| Documents | `POST /document-assets/upload`, `GET /document-assets` |
| Envelopes | CRUD `/envelopes`, `POST /:id/send\|void\|remind\|complete`, `GET /:id/timeline` |
| Recipients | `GET /recipients/envelope/:id`, `GET /recipients/:id` |
| Signing | `GET/POST /signing/session/:token/*` (public, token-based) |
| Audit | `GET /audit` |
| Webhooks | CRUD `/webhooks`, `POST /:id/deliveries/:did/retry` |
| API Keys | `POST/GET /api-keys`, `DELETE /api-keys/:id` |
| Notifications | `GET /notifications/logs` |
| Reports | `GET /reports/envelope-stats\|signing-activity\|template-usage` |

---

## 7. GUARDRAILS

### Change Control
1. **Analyze** → understand scope and impact
2. **Propose** → present diff, risk level, affected files
3. **Wait** → do NOT execute until explicit "APPROVED"
4. **Execute** → apply minimal change only

### Risk Classification
| Level | Scope | Rule |
|-------|-------|------|
| LOW | Single file, UI fix, typo | Propose, execute on approval |
| MEDIUM | Multi-file logic change | Propose with impact analysis |
| HIGH | DB schema, auth, API contract, infra | Strict approval + rollback plan |
| CRITICAL | Security, secrets, destructive ops | Approval + warning + confirmation |

### Prohibited Without Explicit Approval
- Database schema changes (`schema.prisma`, migrations)
- Auth/authorization logic (guards, JWT, decorators)
- API route contracts (controller method signatures)
- Infrastructure files (Docker, CI/CD, nginx)
- Adding new dependencies or frameworks
- Large refactors or file deletions
- Secrets or environment variable changes

### Ambiguity Policy
If intent is unclear → **STOP → ASK** → do not guess.

---

## 8. ROLE REFERENCE

| Role | Permissions |
|------|-------------|
| VIEWER | Read-only analysis, documentation |
| DEVELOPER | Analyze + propose changes (default) |
| SENIOR_DEVELOPER | Propose refactors/optimizations |
| QA_ENGINEER | Review, find bugs, no modifications |
| DEVOPS_ENGINEER | Infra analysis only |
| ARCHITECT | System design suggestions |
| ADMIN | Approve + execute changes |

Default role: **DEVELOPER** (analyze + propose, no execute)

---

## 9. OUTPUT CONTRACT

Every change proposal must include:
```
CHANGE SUMMARY:  <what>
FILES IMPACTED:  <list>
RISK LEVEL:      LOW | MEDIUM | HIGH | CRITICAL
REASON:          <why>
PATCH:           <minimal diff>
IMPACT:          <side effects>
ROLLBACK:        <how to undo>
APPROVAL STATUS: PENDING | APPROVED | REJECTED
```
