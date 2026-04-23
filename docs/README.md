# AuthentiSign

> Enterprise multi-tenant document signing platform — a DocuSign-like system built for internal organizational use.

---

## What Is AuthentiSign?

AuthentiSign is a full-featured electronic document signing platform built on top of **Node.js (NestJS)** and **React**. It allows organizations to:

- Upload PDF documents and define signature fields visually
- Send documents to recipients (signers and approvers) via email
- Capture signatures digitally (drawn, typed, or uploaded)
- Track the complete signing lifecycle with a tamper-evident audit trail
- Download signed PDFs with embedded signature images
- Embed the signing experience inside other applications via an iframe SDK

---

## Key Features

| Feature                 | Description                                               |
| ----------------------- | --------------------------------------------------------- |
| **Multi-Tenancy**       | Complete data isolation between organizations (tenants)   |
| **Template System**     | Create reusable document templates with field placement   |
| **Envelope Workflow**   | DRAFT → SENT → IN_PROGRESS → COMPLETED lifecycle          |
| **Signature Capture**   | Drawn (canvas), typed (20 Google Fonts), or image upload  |
| **Recipient Routing**   | Sequential signing order with role-based field assignment |
| **Embedded Signing**    | iframe-based signing for embedding in other apps          |
| **RBAC**                | Role-based access control with granular permissions       |
| **MFA**                 | TOTP and email-based two-factor authentication            |
| **Audit Trail**         | Every action logged with IP address and timestamp         |
| **Webhooks**            | HMAC-signed event delivery to external systems            |
| **API Keys**            | Machine-to-machine authentication for integrations        |
| **Reports**             | Envelope statistics and signing activity dashboards       |
| **Security Policies**   | Per-tenant password rules, lockout, session timeout       |
| **Email Notifications** | Transactional emails via SendGrid                         |

---

## Tech Stack

| Layer              | Technology                                         |
| ------------------ | -------------------------------------------------- |
| **Backend**        | NestJS 10, TypeScript 5.3                          |
| **Frontend**       | React 18, Vite 5, TanStack Query 5, Tailwind CSS 3 |
| **Database**       | PostgreSQL 16 via Prisma ORM 5                     |
| **PDF Processing** | pdf-lib (flattening signatures onto PDF pages)     |
| **Authentication** | JWT (access + refresh tokens), Passport.js         |
| **Email**          | SendGrid (`@sendgrid/mail`)                        |
| **Rate Limiting**  | NestJS ThrottlerModule                             |
| **Logging**        | nestjs-pino (JSON in production, pretty in dev)    |
| **API Docs**       | Swagger/OpenAPI at `/docs`                         |
| **Shared Types**   | `@signdoc/shared` npm workspace package            |

---

## Project Architecture

```
AuthentiSign Monorepo
├── apps/backend/       NestJS REST API — port 3001
├── apps/web/           React SPA — port 5173
├── packages/shared/    Shared TypeScript types and enums
└── docker/             Docker Compose + Dockerfiles + Nginx
```

The backend exposes a REST API with URI versioning (`/api/v1/...`). The frontend communicates exclusively through this API. The Vite dev server proxies `/api` requests to port 3001 during development.

---

## Setup Instructions

### Prerequisites

- Node.js v20+
- PostgreSQL 16
- npm (comes with Node)

### Quick Start

```bash
# 1. Clone the repository
git clone <repo-url>
cd authentisign

# 2. Install all dependencies (monorepo)
npm install

# 3. Build shared types package (required before running anything)
cd packages/shared && npx tsc && cd ../..

# 4. Copy and configure environment variables
cp apps/backend/.env.example apps/backend/.env
# Edit apps/backend/.env with your database URL, JWT secrets, etc.

# 5. Run database migrations
cd apps/backend && npx prisma migrate dev

# 6. Seed the database with demo data
npx ts-node prisma/seed.ts && cd ../..

# 7. Start the backend (terminal 1)
cd apps/backend && npm run dev

# 8. Start the frontend (terminal 2)
cd apps/web && npx vite
```

The app is now available at `http://localhost:5173`.  
API docs are at `http://localhost:3001/docs`.

**Demo credentials:** `admin@demo.com` / `Admin123!`

---

## Example Usage

### 1. Log in

```bash
curl -X POST http://localhost:3001/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@demo.com","password":"Admin123!"}'
```

### 2. Upload a document

```bash
curl -X POST http://localhost:3001/api/v1/document-assets/upload \
  -H "Authorization: Bearer <token>" \
  -F "file=@contract.pdf"
```

### 3. Create and send an envelope

```bash
curl -X POST http://localhost:3001/api/v1/envelopes \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"subject":"Please sign","documentAssetId":"<asset-id>","recipients":[{"email":"signer@example.com","name":"Jane Doe","recipientRole":"signer_1","recipientType":"SIGNER"}]}'

curl -X POST http://localhost:3001/api/v1/envelopes/<id>/send \
  -H "Authorization: Bearer <token>"
```

### 4. Download signed PDF (after completion)

```bash
curl -X GET http://localhost:3001/api/v1/envelopes/<id>/download \
  -H "Authorization: Bearer <token>" \
  --output signed-document.pdf
```

---

## Contribution Guidelines

1. **Branch naming:** `feature/<name>`, `fix/<name>`, `docs/<name>`
2. **Commit style:** Conventional Commits (`feat:`, `fix:`, `docs:`, `chore:`)
3. **Code style:** ESLint + Prettier are enforced. Run `npm run lint` before pushing.
4. **Testing:** Add unit tests for new services. Run `npx jest` (backend) or `npx vitest run` (frontend).
5. **Never commit `.env`** — it contains secrets.
6. **Schema changes** require a new Prisma migration (`npx prisma migrate dev --name <description>`).
7. **Shared package changes** require rebuilding: `cd packages/shared && npx tsc`.

---

## Further Documentation

| Document                                                 | Description                           |
| -------------------------------------------------------- | ------------------------------------- |
| [SYSTEM_ARCHITECTURE.md](./SYSTEM_ARCHITECTURE.md)       | Full architecture with diagrams       |
| [PROJECT_STRUCTURE.md](./PROJECT_STRUCTURE.md)           | Folder structure explained            |
| [INSTALLATION_GUIDE.md](./INSTALLATION_GUIDE.md)         | Step-by-step setup guide              |
| [DATABASE_DOCUMENTATION.md](./DATABASE_DOCUMENTATION.md) | All database tables and relationships |
| [API_DOCUMENTATION.md](./API_DOCUMENTATION.md)           | Complete API reference                |
| [SIGNING_WORKFLOW.md](./SIGNING_WORKFLOW.md)             | End-to-end signing flow               |
| [DEVELOPER_GUIDE.md](./DEVELOPER_GUIDE.md)               | How to extend the system              |
| [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md)             | Production deployment                 |
| [TROUBLESHOOTING.md](./TROUBLESHOOTING.md)               | Common issues and fixes               |
