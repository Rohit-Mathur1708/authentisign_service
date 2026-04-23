# /fix — Bug Fix Workflow

## Purpose
Diagnose a bug, produce a minimal patch, and wait for approval before applying.

## Activation
User invokes `/fix <description>` or reports a bug.

## Workflow
1. **Reproduce understanding** — parse the bug description, identify symptoms
2. **Locate** — use CLAUDE.md to find the relevant module, then read only affected files
3. **Root cause** — trace the issue to a specific line/logic error
4. **Propose** — output a minimal diff patch
5. **WAIT** — do not apply until user says "APPROVED"
6. **Execute** — apply the minimal change only

## Context Budget
- Phase 1-3: max 6 file reads
- Phase 6: only touched files

## Output Format
```
BUG FIX PROPOSAL
────────────────
CHANGE SUMMARY:  <what the fix does>
ROOT CAUSE:      <why it's broken>
FILES IMPACTED:  <list>
RISK LEVEL:      LOW | MEDIUM | HIGH
PATCH:
  <file>
  - <old line>
  + <new line>
IMPACT:          <what changes in behavior>
ROLLBACK:        <revert instruction>
APPROVAL STATUS: ⏳ PENDING
```

## Restrictions
- Never apply changes without "APPROVED"
- Prefer single-line fixes over refactors
- If fix touches auth/DB/API → flag as HIGH risk
- If ambiguous root cause → ASK, don't guess
