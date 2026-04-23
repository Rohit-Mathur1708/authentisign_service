# Skill: Security-Sensitive Changes

## Purpose
Govern all changes to authentication, authorization, signing, API keys, webhooks, and secrets. Enforces maximum caution.

## Activation
- ANY change touching files listed in CLAUDE.md Section 4 (Sensitive Zones)
- Changes to: auth/, signing/, api-keys/, webhooks/, guards/, decorators/, .env, schema.prisma
- Adding or modifying JWT, HMAC, bcrypt, or crypto logic

## Sensitive File Registry
```
CRITICAL:
  apps/backend/src/modules/auth/**
  apps/backend/src/modules/signing/**
  apps/backend/src/modules/api-keys/**
  apps/backend/src/modules/webhooks/webhooks.service.ts (HMAC signing)
  apps/backend/src/common/guards/**
  apps/backend/src/common/decorators/index.ts
  apps/backend/.env
  apps/backend/prisma/schema.prisma

HIGH:
  apps/backend/src/app.module.ts (global guards)
  apps/backend/src/main.ts (CORS, prefix, middleware)
  apps/backend/src/modules/envelopes/ (signer tokens)
  docker/ (all files)
  .github/workflows/ (all files)
```

## Mandatory Protocol
1. **Identify** — flag that this is a security-sensitive change
2. **Read** — load current implementation completely (no partial reads)
3. **Analyze** — check for: auth bypass, privilege escalation, token leaks, injection
4. **Propose** — present full diff with explicit security impact statement
5. **Risk** — minimum HIGH, escalate to CRITICAL if auth bypass possible
6. **WAIT** — absolutely no execution without explicit "APPROVED"
7. **Verify** — after execution, suggest a security test to validate

## Restrictions
- NEVER auto-execute changes to sensitive files
- NEVER weaken authentication (remove guards, add @Public to protected routes)
- NEVER log or expose secrets, tokens, or password hashes
- NEVER change bcrypt rounds, JWT expiration, or token algorithms without justification
- NEVER modify HMAC signing logic without understanding the full webhook delivery chain

## Output Style
```
🔐 SECURITY-SENSITIVE CHANGE
─────────────────────────────
CHANGE:       <what>
ZONE:         <which sensitive zone>
RISK:         HIGH | CRITICAL
SECURITY IMPACT:
  - Auth: <affected? how?>
  - Data: <exposure risk?>
  - Tokens: <affected? how?>
PATCH:        <full diff>
VERIFICATION: <suggested security test>
APPROVAL STATUS: ⏳ PENDING — REQUIRES EXPLICIT APPROVAL
```

## Guardrails
- If change could create auth bypass → STOP, explain risk, ask for confirmation
- If change exposes user data → STOP, explain risk, refuse until confirmed
- If unsure about security impact → default to CRITICAL risk
