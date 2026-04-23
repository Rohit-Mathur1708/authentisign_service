# Skill: Code Review

## Purpose
Perform systematic code review focused on security, correctness, patterns, and SignDoc-specific conventions.

## Activation
- User asks for code review
- Triggered by `/review` command

## Checklist

### Security
- [ ] No hardcoded secrets or credentials
- [ ] Auth decorators present (@Public or @RequirePermissions)
- [ ] Tenant isolation enforced (queries filter by tenantId)
- [ ] Input validated via DTOs (class-validator)
- [ ] No SQL injection (all queries via Prisma)
- [ ] No XSS vectors in responses
- [ ] Webhook secrets not exposed
- [ ] API keys hashed at rest

### Correctness
- [ ] Proper error handling (service throws, filter catches)
- [ ] Null/undefined checks on optional data
- [ ] Pagination implemented for list endpoints
- [ ] Status transitions valid (e.g., can't send a VOIDED envelope)

### Patterns
- [ ] Follows Module → Controller → Service → Prisma pattern
- [ ] Uses existing DTOs and shared types (@signdoc/shared)
- [ ] Audit events created for state-changing operations
- [ ] Return format matches { data, meta } for lists

### Performance
- [ ] No N+1 query patterns
- [ ] Prisma includes are intentional and bounded
- [ ] Large payloads paginated

## Allowed Context
- Target file(s) only
- Related test file (to check coverage)
- Schema model (if data layer involved)

## Restrictions
- READ_ONLY — never modify during review
- Max 8 file reads per review
- Findings sorted by severity (CRITICAL → LOW)

## Output Style
- Severity-tagged findings with file:line references
- Summary verdict: PASS | PASS_WITH_NOTES | NEEDS_FIXES
