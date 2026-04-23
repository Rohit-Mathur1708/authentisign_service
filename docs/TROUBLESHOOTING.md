# Troubleshooting Guide — AuthentiSign

Organized by symptom. Check the most common causes first.

---

## Backend Won't Start

### `Error: secretOrPrivateKey must have a value`

```
Error: secretOrPrivateKey must have a value
    at module.exports [as sign] (.../jsonwebtoken/sign.js:...)
```

**Cause:** `JWT_SECRET` is not set.

**Fix:** Add to `apps/backend/.env`:

```env
JWT_SECRET="replace-with-64-byte-hex"
JWT_REFRESH_SECRET="replace-with-different-64-byte-hex"
SIGNER_TOKEN_SECRET="replace-with-another-64-byte-hex"
```

---

### `Error: Cannot find module '@signdoc/shared'`

**Cause:** The shared package has not been compiled.

**Fix:**

```bash
cd packages/shared
npx tsc
```

If you still see the error after compiling, check that `packages/shared/dist/index.js` exists.

---

### `Error: P1001: Can't reach database server`

**Cause:** PostgreSQL is not running or `DATABASE_URL` is wrong.

**Fix:**

1. Verify PostgreSQL is running:
   ```bash
   pg_ctl status                        # macOS/Linux
   Get-Service postgresql*              # Windows PowerShell
   ```
2. Test the connection string manually:
   ```bash
   psql "postgresql://user:password@localhost:5432/authentisign"
   ```
3. Verify the `DATABASE_URL` in `.env` matches your PostgreSQL setup exactly.

---

### `Error: Invalid environment variables`

The platform uses Joi validation to enforce required env vars on startup. The error message lists which are missing.

**Fix:** Check `apps/backend/src/config/config.validation.ts` for all required fields and add the missing ones to `.env`.

---

### Port 3001 Already in Use

```
Error: listen EADDRINUSE: address already in use :::3001
```

**Fix:**

```bash
# macOS/Linux
lsof -ti:3001 | xargs kill -9

# Windows PowerShell
$proc = netstat -ano | Select-String ':3001'
# Find the PID from output, then:
Stop-Process -Id <PID> -Force
```

---

### `Nest can't resolve dependencies of the XService`

**Cause:** A provider is missing from the module's `providers` array, or an imported module is missing.

**Fix:** Add the missing provider/module to the relevant `*.module.ts`:

```typescript
@Module({
  imports: [PrismaModule, StorageModule],
  providers: [MyService],
  controllers: [MyController],
})
```

---

## Database / Prisma Issues

### `Migration failed: relation "X" already exists`

**Cause:** The database has tables that conflict with a migration (e.g., from a partial previous run).

**Fix for development:**

```bash
cd apps/backend
npx prisma migrate reset   # ⚠ DROPS ALL DATA
npx prisma migrate dev
npx ts-node prisma/seed.ts
```

**Fix for production (do NOT reset):**

```bash
# Inspect what prisma thinks the state is
npx prisma migrate status

# Mark the migration as applied without running it
npx prisma migrate resolve --applied "20260325045952_init"
```

---

### `Prisma Client is not generated`

```
PrismaClientInitializationError: Prisma Client could not be generated.
```

**Fix:**

```bash
cd apps/backend
npx prisma generate
```

---

### Changes to `schema.prisma` Not Taking Effect

**Fix:** Always run two commands after schema changes:

```bash
npx prisma migrate dev   # Creates and applies migration
npx prisma generate      # Regenerates Prisma client TypeScript types
```

---

### `Unique constraint failed on the fields: (email)`

**Cause:** Attempting to create a user/record with an email that already exists.

This is a handled error — `auth.service.ts` catches `P2002` Prisma errors and returns `409 Conflict`. If you're seeing it as an unhandled crash in development, you are likely running `seed.ts` twice.

**Fix:** Run `npx prisma migrate reset` to clean the database, then re-seed.

---

## Authentication Issues

### `401 Unauthorized` on Every Request

**Possible causes:**

1. **Token expired:** Access tokens expire after 15 minutes. Refresh using `POST /api/v1/auth/refresh`.
2. **Wrong header format:** Must be `Authorization: Bearer <token>` (with "Bearer " prefix).
3. **Wrong JWT_SECRET:** If `JWT_SECRET` changed after tokens were issued, all tokens become invalid.

---

### Login Returns `429 Too Many Requests` (Account Locked)

**Cause:** Too many failed login attempts triggered the lockout (default: 5 attempts, 30-minute lockout).

**Fix (dev):**

```bash
# Reset lockout via Prisma Studio
npx prisma studio
# Find user → set status to ACTIVE, delete LoginAttempt records for this user
```

Or directly in psql:

```sql
UPDATE "User" SET status = 'ACTIVE' WHERE email = 'user@example.com';
DELETE FROM "LoginAttempt" WHERE "userId" = (SELECT id FROM "User" WHERE email = 'user@example.com');
```

---

### `403 Forbidden` After Login

**Cause:** The user's role does not have the required permission for that endpoint.

**Fix:**

```bash
# Grant all permissions to admin user
cd apps/backend
node scripts/assign-admin-perms.js
```

Or in Prisma Studio: find the user's role → add the required permission code.

---

### `Password does not meet policy requirements`

**Cause:** The tenant's `TenantSecurityPolicy` has password rules enabled (e.g., `requireUppercase`, `requireNumbers`).

**Fix:** Use a password meeting all requirements (uppercase, lowercase, number, special character, minimum length).

---

## Signing Issues

### Signing Link Says "Invalid or Expired Token"

**Possible causes:**

1. **Token TTL expired:** Default is 72 hours. The signer took too long.
2. **Envelope was voided:** The link is invalidated.
3. **Wrong `SIGNER_TOKEN_SECRET`:** If this env var changed, all issued tokens become invalid.

**Fix for dev (re-issue token):**

```bash
# Resend the envelope to regenerate tokens
curl -X POST http://localhost:3001/api/v1/envelopes/{id}/remind \
  -H "Authorization: Bearer <admin_token>"
```

---

### Signature Not Appearing in Downloaded PDF

**Cause:** The signature was submitted but `SIGNATURE_ENCRYPTION_KEY` has changed since signing, causing decryption to fail during PDF generation.

**Diagnosis:** Check the backend logs for `AES decryption failed` errors when hitting the download endpoint.

**Fix:** Do not change `SIGNATURE_ENCRYPTION_KEY` after signatures have been collected. If you must rotate the key, all existing `SignatureArtifact` records must be re-encrypted.

**Also check:** The field's `(x, y, width, height)` positions are stored as percentages. If the PDF page dimensions are unusual (very small or rotated), the image may render outside the visible area.

---

### PDF Download Returns "We Can't Open This File" (Windows)

**Cause:** The response buffer is not properly serialized. The `Buffer.buffer` (ArrayBuffer) is sent instead of the raw `Buffer`.

**Diagnosis:** Open the downloaded file in a hex editor. If it starts with bytes that don't match `%PDF`, the response is corrupted.

**Fix:** Ensure the controller returns the Buffer directly and sets the correct headers:

```typescript
res.set("Content-Type", "application/pdf");
res.set("Content-Disposition", 'attachment; filename="document.pdf"');
res.end(pdfBuffer); // Not res.send() which may serialize incorrectly
```

---

### Signer Page Shows Blank PDF / "Failed to Load Document"

**Cause:** The document file is missing from storage (or `storagePath` points to a non-existent file).

**Diagnosis:**

```bash
# Check if file exists
ls apps/backend/storage/{tenantId}/documents/

# Check storage path in DB
npx prisma studio → DocumentAsset → storagePath
```

**Fix:** Re-upload the document. If the file is on a different server instance, implement shared file storage.

---

## Email Issues

### No Emails Are Being Sent

**Cause 1:** `SENDGRID_API_KEY` is not set.

The `NotificationsService` falls back to a stub (logs `[STUB]` in console). This is intentional — the platform works without email in development.

**Fix:** Set `SENDGRID_API_KEY` in `.env`.

**Cause 2:** SendGrid API key is invalid.

**Diagnosis:** Look for `NotificationLog` records with `status: 'failed'` and `errorMessage` in the database.

**Fix:** Verify the API key at https://app.sendgrid.com.

---

### Signing Emails Go to Spam

**Likely causes:**

- Domain not verified with SendGrid
- Missing SPF/DKIM DNS records

**Fix:** Complete SendGrid domain authentication (Settings → Sender Authentication) and add the DNS records to your domain.

---

## Frontend Issues

### Blank Screen After Login

**Cause 1:** API is not reachable (CORS error).

**Diagnosis:** Open Browser DevTools → Console. Look for `CORS` errors.

**Fix:** Set `CORS_ORIGINS` to include the frontend URL:

```env
CORS_ORIGINS=http://localhost:5173
```

**Cause 2:** Access token is invalid. The `AuthContext` could not parse the JWT.

**Fix:** Clear browser storage and log in again:

```javascript
// Browser console
localStorage.clear();
location.reload();
```

---

### API Calls Return `Network Error`

**Cause:** The frontend cannot reach the backend.

**Fix:**

1. Verify the backend is running on port 3001: `curl http://localhost:3001/api/v1/health`
2. Verify `apps/web/vite.config.ts` proxies to the correct port (should be `http://localhost:3001`)
3. If using a different port, update both `PORT` in `.env` and the proxy target in `vite.config.ts`

---

### `Module not found: @signdoc/shared'` in Frontend

**Cause:** The shared package has not been compiled.

**Fix:**

```bash
cd packages/shared
npx tsc
```

---

### Tailwind Classes Not Applying

**Cause:** The Tailwind content scan paths are missing a new file location.

**Fix:** Add the path to `apps/web/tailwind.config.js` → `content` array.

---

## Performance Issues

### Slow Envelope List

**Cause:** No index on `tenantId` + `createdAt` for pagination queries.

**Fix:** Add an index to `schema.prisma`:

```prisma
model Envelope {
  // ...
  @@index([tenantId, createdAt(sort: Desc)])
}
```

Then run `npx prisma migrate dev`.

---

### High Memory on PDF Processing

Large PDF files (50+ pages, high-resolution images) can cause `pdf-lib` to use significant memory during the download/flatten operation.

**Workaround:**

- Set `NODE_OPTIONS=--max-old-space-size=2048` to increase Node heap
- Process PDFs in a background worker (requires BullMQ implementation)

---

## Logs and Debugging

### Enable Debug Logging

```env
LOG_LEVEL=debug
NODE_ENV=development
```

In development mode, logs are pretty-printed with colors. In production (`NODE_ENV=production`), logs are JSON.

### Finding Correlation IDs

Every request receives an `X-Correlation-ID` header. This ID is:

- Attached to all log lines for that request
- Included in error responses as `correlationId`
- Useful for tracing a specific failed request through the logs

```bash
# Find all logs for a specific request
grep "your-correlation-id" production.log
```

### Database Query Logging

To log all SQL queries, add to `apps/backend/src/prisma/prisma.service.ts`:

```typescript
const prisma = new PrismaClient({
  log: ["query", "info", "warn", "error"],
});
```

---

## Getting Help

1. **Check the logs first:** `apps/backend` logs are the authoritative source of error information
2. **Use Prisma Studio** (`npx prisma studio`) to inspect the database state
3. **Use Swagger UI** (`http://localhost:3001/docs`) to test API calls in isolation
4. **Check `NotificationLog`** table for email delivery failures
5. **Check `AuditEvent`** table for the sequence of events on any envelope
6. **Check `LoginAttempt`** table for authentication failures
