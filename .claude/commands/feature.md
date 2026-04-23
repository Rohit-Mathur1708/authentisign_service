# /feature — Feature Implementation

## Purpose
Implement a new feature following existing patterns, with approval-gated execution.

## Activation
User invokes `/feature <description>` or requests a new feature.

## Workflow
1. **Classify** — QUICK (single file) | MEDIUM (scoped multi-file) | HEAVY (architecture)
2. **Pattern match** — consult CLAUDE.md for existing patterns in the target module
3. **Read** — load only the files needed to understand the pattern (existing similar feature)
4. **Plan** — outline files to create/modify, following NestJS module pattern or React page pattern
5. **Propose** — present the plan with diffs for each file
6. **WAIT** — do not execute until "APPROVED"
7. **Execute** — implement following existing conventions exactly

## Pattern Reference
### Backend new endpoint
1. Add DTO in `modules/<name>/dto/`
2. Add method to `<name>.service.ts`
3. Add route to `<name>.controller.ts`
4. Add audit event if state-changing
5. Update tests

### Frontend new page
1. Create page in `pages/<name>/`
2. Add route in `App.tsx`
3. Add API function in `lib/api.ts`
4. Use TanStack Query for data fetching

## Context Budget
- QUICK: max 4 reads
- MEDIUM: max 10 reads
- HEAVY: max 20 reads

## Output Format
```
FEATURE PLAN
────────────
CLASSIFICATION:  QUICK | MEDIUM | HEAVY
CHANGE SUMMARY:  <what>
FILES TO CREATE: <list>
FILES TO MODIFY: <list>
RISK LEVEL:      <level>
PATTERN USED:    <reference to existing similar feature>
PATCHES:         <diffs per file>
APPROVAL STATUS: ⏳ PENDING
```

## Restrictions
- Follow existing patterns — do not introduce new paradigms
- Do not add dependencies without flagging as HIGH risk
- If feature touches sensitive zones → escalate risk level
- Never expand scope beyond what was requested
