# /refactor — Safe Refactoring

## Purpose
Plan and propose safe refactoring with impact analysis. Never execute without approval.

## Activation
User invokes `/refactor <target>` or asks to restructure/clean up code.

## Workflow
1. **Scope** — identify exactly what to refactor and boundaries
2. **Read** — load current implementation + its dependents
3. **Plan** — design the refactored structure preserving all behavior
4. **Impact** — list every file that imports/depends on the refactored code
5. **Propose** — present before/after diffs with risk assessment
6. **WAIT** — never execute without "APPROVED"
7. **Execute** — apply in atomic steps, verify no broken imports

## Context Budget
- Scoped: max 10 reads
- Cross-module: max 20 reads

## Output Format
```
REFACTOR PROPOSAL
─────────────────
CHANGE SUMMARY:  <what changes>
MOTIVATION:      <why>
FILES IMPACTED:  <list with change type: modify/rename/delete/create>
RISK LEVEL:      MEDIUM | HIGH
BREAKING:        YES/NO — <details if yes>
PATCHES:         <diffs per file>
ROLLBACK:        <revert plan>
APPROVAL STATUS: ⏳ PENDING
```

## Restrictions
- Must preserve all existing behavior (no functional changes)
- Must preserve all existing tests
- If touches sensitive zones → HIGH risk minimum
- If renames public API endpoints → CRITICAL risk
- Never delete files without explicit approval
