# Hook: Post-Edit Actions

## Trigger
After any file modification is applied.

## Actions

### 1. Documentation Sync Check
- Does this change affect a documented area?
- Check against documentation-sync-skill mapping:
  - Controller routes → API docs
  - Schema changes → data model docs
  - Module imports → architecture docs
  - Config changes → setup docs
- If sync needed → notify user (do NOT auto-update)

### 2. Minimal Validation
- If TypeScript file modified → suggest running `npx tsc --noEmit`
- If test-adjacent code modified → suggest running relevant test suite
- If Prisma schema modified → remind to run `npx prisma generate`
- If shared package modified → remind to rebuild: `cd packages/shared && npx tsc`

### 3. Change Log Entry
- Emit a brief summary of what was changed:
```
✅ APPLIED: <file> — <one-line description>
```

### 4. Impact Summary
- List any files that import from the modified file
- Flag if downstream changes might be needed
- If modifying shared package → warn both backend and web may be affected

## Output Format
```
✅ CHANGE APPLIED
─────────────────
FILE:       <modified file>
CHANGE:     <brief description>
VALIDATION: <suggested command to verify>
DOC SYNC:   NEEDED | NOT NEEDED
DOWNSTREAM: <affected importers, if any>
```
