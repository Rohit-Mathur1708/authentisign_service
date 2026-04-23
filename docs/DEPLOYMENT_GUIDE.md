# Deployment Guide — AuthentiSign

This guide covers deploying the AuthentiSign platform to production using Docker Compose (single-server) or as separate services. It includes environment configuration, database migrations, and Nginx setup.

---

## Deployment Options

| Method                    | Best For                                      |
| ------------------------- | --------------------------------------------- |
| **Docker Compose**        | Single VM, staging, internal tools            |
| **Separate services**     | Cloud-native, managed DB, CDN-served frontend |
| **Platform-as-a-Service** | Railway, Render, Fly.io                       |

---

## Prerequisites (Production)

| Component  | Minimum                                     |
| ---------- | ------------------------------------------- |
| Server OS  | Ubuntu 22.04 or any Linux                   |
| CPU        | 2 vCPU                                      |
| RAM        | 2 GB (4 GB recommended)                     |
| Disk       | 20 GB (more for file storage)               |
| PostgreSQL | v14+ (managed: Azure, RDS, Supabase, Neon)  |
| Redis      | v7 (optional — for future queues)           |
| Node.js    | v20 LTS (only needed for non-Docker deploy) |
| Docker     | v24+                                        |
| Domain     | HTTPS required for signing links            |

---

## Option A — Docker Compose (Recommended for Single Server)

### 1. Clone and Configure

```bash
git clone <repo-url> /opt/authentisign
cd /opt/authentisign
cp apps/backend/.env.example apps/backend/.env
```

Edit `apps/backend/.env` with production values (see environment variables section below).

### 2. Build and Start

```bash
docker compose -f docker/docker-compose.yml up --build -d
```

Docker Compose will start:
| Container | Listens On | Description |
|---|---|---|
| `postgres` | `5432` (internal) | PostgreSQL database |
| `backend` | `3001` (internal) | NestJS API |
| `web` | `80` → via nginx | React SPA served by nginx |
| `nginx` | `80`, `443` | Reverse proxy |

### 3. Run Migrations

After first startup, migrations have not run yet:

```bash
docker exec authentisign-backend npx prisma migrate deploy
```

### 4. Seed Initial Admin (First Deploy Only)

```bash
docker exec authentisign-backend npx ts-node prisma/seed.ts
```

### 5. Verify

```bash
curl https://yourdomain.com/api/v1/health
# → {"status":"ok","timestamp":"..."}
```

---

## Option B — Manual / PaaS Deployment

### Build the Backend

```bash
cd apps/backend
npm ci --production=false     # Install including dev deps (needed for build)
npx prisma generate           # Generate Prisma client
npx nest build                # Compile TypeScript → dist/
```

The compiled output is `apps/backend/dist/src/main.js`.

### Build the Frontend

```bash
cd apps/web
npm ci
npx vite build                # Outputs to apps/web/dist/
```

Deploy `apps/web/dist/` to any static host (S3 + CloudFront, Vercel, Netlify, nginx).

### Start the Backend

```bash
cd apps/backend
NODE_ENV=production node dist/src/main.js
```

Or using PM2:

```bash
npm install -g pm2
pm2 start dist/src/main.js --name authentisign-backend --env production
pm2 save
pm2 startup   # Register as system service
```

### Run Migrations (Production)

Always use `migrate deploy` in production (never `migrate dev` — it can reset data):

```bash
cd apps/backend
npx prisma migrate deploy
```

---

## Environment Variables (Production)

Create `apps/backend/.env` with these values:

```env
# ─── Required ───────────────────────────────────────────────
NODE_ENV=production
DATABASE_URL="postgresql://user:password@your-db-host:5432/authentisign?sslmode=require"

# Generate with: node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
JWT_SECRET="<64-byte-hex-secret>"
JWT_REFRESH_SECRET="<different-64-byte-hex-secret>"
SIGNER_TOKEN_SECRET="<another-64-byte-hex-secret>"
SIGNATURE_ENCRYPTION_KEY="<32-byte-hex-secret-for-aes-256>"

# ─── Server ─────────────────────────────────────────────────
PORT=3001
CORS_ORIGINS=https://yourdomain.com

# ─── Storage ────────────────────────────────────────────────
STORAGE_DRIVER=local          # or "s3" (S3 not yet implemented)
STORAGE_LOCAL_PATH=/var/authentisign/storage

# ─── Email ──────────────────────────────────────────────────
SENDGRID_API_KEY=SG.xxxxxxxxxxxxxxxxxxxxxxxxxxxx
SENDGRID_FROM_EMAIL=no-reply@yourdomain.com
SENDGRID_FROM_NAME=AuthentiSign

# ─── Links in Emails ────────────────────────────────────────
APP_WEB_URL=https://yourdomain.com

# ─── Token Lifetimes ────────────────────────────────────────
JWT_EXPIRATION=15m
JWT_REFRESH_EXPIRATION=7d
SIGNER_TOKEN_EXPIRATION=72h

# ─── Logging ────────────────────────────────────────────────
LOG_LEVEL=info
```

> All three JWT secrets and the encryption key must be different. Rotating them invalidates all existing sessions.

---

## Nginx Configuration

The provided `docker/nginx.conf` is a reference. For production with HTTPS, configure Nginx as:

```nginx
server {
    listen 80;
    server_name yourdomain.com;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl http2;
    server_name yourdomain.com;

    ssl_certificate     /etc/letsencrypt/live/yourdomain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/yourdomain.com/privkey.pem;

    # API proxy
    location /api/ {
        proxy_pass http://localhost:3001;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 120s;
        client_max_body_size 50M;    # For PDF uploads
    }

    # Swagger UI
    location /docs {
        proxy_pass http://localhost:3001;
        proxy_set_header Host $host;
    }

    # React SPA
    location / {
        root /var/www/authentisign;
        try_files $uri $uri/ /index.html;    # SPA fallback
    }
}
```

### Obtain SSL Certificate (Let's Encrypt)

```bash
apt install certbot python3-certbot-nginx
certbot --nginx -d yourdomain.com
```

---

## Database Management in Production

### Apply Migrations

```bash
# Using Docker
docker exec authentisign-backend npx prisma migrate deploy

# Without Docker
cd apps/backend && npx prisma migrate deploy
```

### Backup

```bash
# Full database dump
pg_dump -U authentisign_user -Fc authentisign > backup_$(date +%Y%m%d).dump

# Restore
pg_restore -U authentisign_user -d authentisign backup_20250101.dump
```

### Connection Pooling (Production)

For multiple backend instances, add PgBouncer or use a managed pooler (e.g., Supabase pooler):

```env
DATABASE_URL="postgresql://user:password@pgbouncer:6432/authentisign?pgbouncer=true&connection_limit=1"
```

---

## File Storage in Production

The current `local` storage driver writes files to `STORAGE_LOCAL_PATH` on the server disk.

**For multi-instance deployments**, files must be on shared storage (NFS, EFS, Azure Files) — otherwise uploaded documents will only exist on the instance that received the upload.

S3 support is stubbed (`storage.service.ts` has the interface) but not yet implemented. Until it is implemented, use a single-instance deployment or shared filesystem.

**Recommended production layout:**

```
/var/authentisign/storage/
  {tenantId}/
    documents/
      {uuid}.pdf
```

Set `STORAGE_LOCAL_PATH=/var/authentisign/storage`.

---

## Health Checks

Configure your load balancer or container orchestrator to use:

```
GET /api/v1/health
```

Expected: `200 OK` — `{"status":"ok"}`

---

## Scaling Considerations

| Concern                    | Recommendation                                                                                                  |
| -------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Multiple backend instances | Use shared filesystem or wait for S3 support                                                                    |
| Database connections       | Add PgBouncer; set `connection_limit=1` in DATABASE_URL                                                         |
| Rate limiting              | ThrottlerModule is in-memory — will not coordinate across instances. Add Redis-backed store for multi-instance. |
| Session storage            | JWTs are stateless — scales horizontally without shared session store                                           |
| Webhook delivery           | Currently synchronous (in-request). Use BullMQ queues for async retries.                                        |

---

## Updating / Redeployment

```bash
# 1. Pull latest code
git pull origin main

# 2. Rebuild (Docker)
docker compose -f docker/docker-compose.yml up --build -d

# 3. Apply new migrations
docker exec authentisign-backend npx prisma migrate deploy

# 4. Verify
curl https://yourdomain.com/api/v1/health
```

**Zero-downtime:** Start the new container before stopping the old one. With Docker Compose, use `--no-deps` to rebuild only changed services.

---

## CI/CD with GitHub Actions

The repository includes `.github/workflows/` for automated pipelines. The typical flow is:

1. **On PR:** Run backend tests (`npx jest`) + frontend tests (`npx vitest run`)
2. **On merge to `main`:** Build Docker images, push to registry, deploy to staging
3. **Manual trigger:** Deploy to production after staging validation

Configure GitHub Actions secrets:

```
DOCKER_REGISTRY_URL
DOCKER_USERNAME
DOCKER_PASSWORD
PRODUCTION_SSH_HOST
PRODUCTION_SSH_KEY
DATABASE_URL
JWT_SECRET
...
```

---

## Monitoring (Not Yet Implemented)

The platform currently has no error monitoring. Before going to production, add one of:

| Tool              | How                                                              |
| ----------------- | ---------------------------------------------------------------- |
| **Sentry**        | `npm install @sentry/node` — wrap `main.ts` with `Sentry.init()` |
| **Datadog**       | `dd-trace` auto-instrumentation                                  |
| **OpenTelemetry** | `@opentelemetry/sdk-node` + chosen exporter                      |

Recommended logging backend: ship Pino JSON logs to a log aggregator (Grafana Loki, Datadog, CloudWatch).

---

## Security Hardening Checklist

- [ ] All secrets are 64 bytes of cryptographic randomness
- [ ] `JWT_SECRET`, `JWT_REFRESH_SECRET`, `SIGNER_TOKEN_SECRET` are all different
- [ ] `NODE_ENV=production` (enables JSON logging, disables dev tools)
- [ ] HTTPS enforced — `CORS_ORIGINS` set to production domain only
- [ ] PostgreSQL is not publicly accessible (firewall rules)
- [ ] `STORAGE_LOCAL_PATH` is not web-accessible
- [ ] Swagger UI (`/docs`) is disabled in production or protected by auth
- [ ] `client_max_body_size 50M` in nginx (for PDF uploads)
- [ ] Rate limiting is configured and tested
- [ ] Database backups are scheduled and tested
- [ ] Monitoring/alerting is set up
