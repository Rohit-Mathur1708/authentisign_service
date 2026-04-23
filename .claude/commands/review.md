# /review — Code Review

## Purpose
Perform a QA-style code review on specified files or a recent changeset. Find bugs, security issues, pattern violations, and missed edge cases.

## Activation
User invokes `/review <target>` or asks for a code review.

## Workflow
1. Read the target file(s) or diff
2. Check against CLAUDE.md coding standards (Section 5)
3. Evaluate: correctness, security, error handling, tenant isolation, audit coverage
4. Report findings sorted by severity

## Review Checklist
- [ ] Tenant isolation (all queries filter by tenantId?)
- [ ] Auth decorators correct (@Public, @RequirePermissions)?
- [ ] DTOs validated (class-validator decorators)?
- [ ] Audit events created for state changes?
- [ ] Error handling (no leaked internals)?
- [ ] No hardcoded secrets or credentials?
- [ ] Pagination for list endpoints?
- [ ] SQL injection safe (Prisma parameterized)?

## Context Budget
- Single file: 1 read
- Module review: max 6 reads
- Full changeset: max 15 reads

## Output Format
```
CODE REVIEW: <target>
─────────────────────
FINDINGS:

🔴 CRITICAL  <file:line> — <issue>
🟠 HIGH      <file:line> — <issue>
🟡 MEDIUM    <file:line> — <issue>
🔵 LOW       <file:line> — <issue>
✅ GOOD      <positive observation>

SUMMARY: X critical, Y high, Z medium, W low
VERDICT: PASS | PASS_WITH_NOTES | NEEDS_FIXES
```

## Restrictions
- READ_ONLY — never modify code during review
- Do not propose fixes unless asked (that's /fix)
- Do not read .env or secrets
