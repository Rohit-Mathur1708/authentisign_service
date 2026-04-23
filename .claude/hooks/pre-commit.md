# Hook: Pre-Commit Summary

## Trigger
Before suggesting or executing a git commit (or when user asks for a summary of session changes).

## Actions

### 1. Change Summary
- List ALL files modified in this session
- Group by: created, modified, deleted
- One-line description per file

### 2. Risk Scan
- Scan modified files against sensitive zone registry
- Flag any HIGH/CRITICAL modifications
- Verify all sensitive changes were explicitly approved

### 3. Breaking Change Detection
- Were any public API routes changed?
- Were any shared type exports modified?
- Were any database models changed?
- Were any environment variables added/removed?
- If YES to any → flag as potential breaking change

### 4. Test Reminder
- If source code was modified → remind user to run tests
- Backend: `cd apps/backend && npx jest`
- Frontend: `cd apps/web && npx vitest run`
- If Prisma schema changed → remind about migration

### 5. Documentation Check
- Were any documented areas changed without updating docs?
- If YES → propose documentation update (separate from code commit)

## Output Format
```
📋 PRE-COMMIT SUMMARY
──────────────────────
SESSION CHANGES:

  CREATED:
    <file> — <description>

  MODIFIED:
    <file> — <description>

  DELETED:
    <file> — <description>

RISK FLAGS:
  🔴 <any critical/high changes>

BREAKING CHANGES:
  <list or "None detected">

TESTS:
  ☐ Backend tests: npx jest
  ☐ Frontend tests: npx vitest run

DOC SYNC:
  <list of docs that may need updating, or "Up to date">

SUGGESTED COMMIT MESSAGE:
  <conventional commit format>
```

## Guardrails
- Never auto-commit
- If uncommitted sensitive file changes → WARN prominently
- If .env was modified → CRITICAL warning (should not be committed)
