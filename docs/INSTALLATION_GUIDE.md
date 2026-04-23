# Installation Guide — AuthentiSign

This guide walks you from a clean machine to a fully running local development environment.

---

## Prerequisites

| Tool                   | Minimum Version             | Install                                |
| ---------------------- | --------------------------- | -------------------------------------- |
| **Node.js**            | v20.x LTS                   | https://nodejs.org or `nvm install 20` |
| **npm**                | v10+ (bundled with Node 20) | —                                      |
| **PostgreSQL**         | v14+ (v16 recommended)      | https://postgresql.org or Docker       |
| **Git**                | any modern version          | https://git-scm.com                    |
| **Redis** _(optional)_ | v7                          | Only needed for future queue features  |

**Recommended:** Use [nvm](https://github.com/nvm-sh/nvm) to manage Node versions:

```bash
nvm install 20
nvm use 20
```

---

## Step 1 — Clone and Install Dependencies

```bash
# Clone the repository
git clone <repo-url> authentisign
cd authentisign

# Install all workspace dependencies (backend + web + shared)
npm install
```

npm workspaces will install dependencies for all three packages (`apps/backend`, `apps/web`, `packages/shared`) in one step.

---

## Step 2 — Build the Shared Package

The shared types package must be compiled before the backend or frontend can import from it.

```bash
cd packages/shared
npx tsc
cd ../..
```

You should now see a `packages/shared/dist/` directory.

---

## Step 3 — Create the Database

Using a local PostgreSQL installation:

```bash
psql -U postgres
```

Inside psql:

```sql
CREATE DATABASE authentisign;
CREATE USER authentisign_user WITH PASSWORD 'yourpassword';
GRANT ALL PRIVILEGES ON DATABASE authentisign TO authentisign_user;
\q
```

Or use the `postgres` superuser and set your password directly in the connection string.

---

## Step 4 — Configure Environment Variables

Copy the template and fill in your values:

```bash
cp apps/backend/.env.example apps/backend/.env
```

Edit `apps/backend/.env`:

```env
# ─── Required ───────────────────────────────────────────────
DATABASE_URL="postgresql://authentisign_user:yourpassword@localhost:5432/authentisign"

JWT_SECRET="replace-with-64-byte-random-hex"
JWT_REFRESH_SECRET="replace-with-a-different-64-byte-random-hex"
SIGNER_TOKEN_SECRET="replace-with-another-64-byte-random-hex"

# ─── Optional — Server ──────────────────────────────────────
PORT=3001
NODE_ENV=development
CORS_ORIGINS=http://localhost:5173

# ─── Optional — File Storage ────────────────────────────────
STORAGE_DRIVER=local
STORAGE_LOCAL_PATH=./storage

# ─── Optional — Email (signing notifications disabled if blank) ──
SENDGRID_API_KEY=SG.xxxxxxxxxxxxxxxxxxxxx
SENDGRID_FROM_EMAIL=no-reply@yourdomain.com
SENDGRID_FROM_NAME=AuthentiSign
APP_WEB_URL=http://localhost:5173

# ─── Optional — Token Lifetimes ─────────────────────────────
JWT_EXPIRATION=15m
JWT_REFRESH_EXPIRATION=7d
SIGNER_TOKEN_EXPIRATION=72h
```

### Generating secure secrets

```bash
# On macOS / Linux
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"

# On Windows PowerShell
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

Run this command three times to get three distinct secrets (JWT_SECRET, JWT_REFRESH_SECRET, SIGNER_TOKEN_SECRET).

---

## Step 5 — Run Database Migrations

```bash
cd apps/backend
npx prisma migrate dev
```

This creates all tables as defined in `prisma/schema.prisma` and generates the Prisma client.

If you get a migration error, run:

```bash
npx prisma migrate reset   # ⚠ Drops all data
```

---

## Step 6 — Seed Demo Data

```bash
# Still inside apps/backend/
npx ts-node prisma/seed.ts
```

This creates:

| Resource               | Value                                  |
| ---------------------- | -------------------------------------- |
| Demo **Tenant**        | "Demo Organization"                    |
| Admin **User**         | `admin@demo.com` / `Admin123!`         |
| Sample **Roles**       | Admin, Manager, Viewer                 |
| Sample **Permissions** | All permission codes assigned to Admin |

To also seed a demo envelope with a pre-loaded document:

```bash
npx ts-node prisma/seed-demo-envelope.ts
```

---

## Step 7 — Start the Backend

```bash
cd apps/backend
npm run dev          # Watches for file changes, restarts automatically
```

Expected output:

```
[Nest] LOG  Starting Nest application...
[Nest] LOG  AppModule dependencies initialized
[Nest] LOG  Nest application successfully started on port 3001
```

Verify:

```bash
curl http://localhost:3001/api/v1/health
# → {"status":"ok","timestamp":"..."}
```

Swagger UI is available at: **http://localhost:3001/docs**

---

## Step 8 — Start the Frontend

In a separate terminal:

```bash
cd apps/web
npx vite
```

Expected output:

```
  VITE v5.x  ready in xxx ms

  ➜  Local:   http://localhost:5173/
  ➜  Network: http://192.168.x.x:5173/
```

Open **http://localhost:5173** in your browser and log in with:

- Email: `admin@demo.com`
- Password: `Admin123!`

---

## Verification Checklist

- [ ] `/api/v1/health` returns `{"status":"ok"}`
- [ ] Login page loads at `http://localhost:5173`
- [ ] Login with `admin@demo.com` / `Admin123!` succeeds
- [ ] Dashboard shows envelope/template stats
- [ ] Swagger at `http://localhost:3001/docs` loads

---

## Running Tests

### Backend (Jest)

```bash
cd apps/backend
npx jest             # All 11 suites / 56 tests
npx jest --watch     # Watch mode
npx jest --coverage  # Coverage report
```

### Frontend (Vitest)

```bash
cd apps/web
npx vitest run       # All 2 suites / 11 tests
npx vitest           # Watch mode
```

### End-to-End (supertest)

```bash
cd apps/backend
npx jest --config test/jest-e2e.json
```

---

## Common First-Run Issues

### `Cannot connect to database`

- Verify PostgreSQL is running: `pg_ctl status` or `sudo systemctl status postgresql`
- Check `DATABASE_URL` matches your credentials exactly

### `Module not found: @signdoc/shared`

- Run `cd packages/shared && npx tsc` — the dist/ folder is missing

### `Error: secretOrPrivateKey must have a value`

- `JWT_SECRET` is not set in `.env`. Add it.

### Port 3001 already in use

```bash
# Find and kill the process
lsof -ti:3001 | xargs kill -9   # macOS/Linux
netstat -ano | findstr :3001    # Windows — then: taskkill /PID <pid> /F
```

### Migrations fail with `relation already exists`

```bash
cd apps/backend
npx prisma migrate reset   # ⚠ Clears all data — dev only
npx prisma migrate dev
```

---

## Docker Setup (Alternative)

If you prefer containers:

```bash
# From the repo root
docker compose -f docker/docker-compose.yml up --build
```

This starts:

- PostgreSQL on port 5432
- Backend on port 3001
- Frontend (nginx-served) on port 80

Set environment variables in `docker/docker-compose.yml` under the `backend` service's `environment` section before running.
