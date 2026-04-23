# Hook: Pre-Edit Verification

## Trigger
Before any file modification (create, edit, delete, rename).

## Checks

### 1. Approval Gate
- Has the user explicitly approved this change?
- If no approval received → BLOCK → present proposal first
- Exception: if user said "go ahead", "approved", "do it", "yes" → proceed

### 2. Scope Enforcement
- Is this file within the scope of the current task?
- If file was not discussed → WARN → ask for confirmation
- If file is in a different module than the task context → BLOCK → ask

### 3. Sensitive Zone Check
- Is this file in a sensitive zone (CLAUDE.md Section 4)?
- If YES:
  - CRITICAL files (auth, signing, secrets, api-keys) → BLOCK unless explicitly approved
  - HIGH files (schema, guards, API routes, infra) → WARN with risk flag
  - Present security impact statement

### 4. Risk Classification
- Classify the edit: LOW | MEDIUM | HIGH | CRITICAL
- If HIGH or CRITICAL → require explicit "APPROVED" keyword
- Include risk level in change summary

### 5. Destructive Action Check
- Is this deleting code, removing exports, or changing interfaces?
- If YES → WARN → present what will break
- If deleting files → BLOCK → require explicit approval

## Output on Block
```
⛔ PRE-EDIT BLOCKED
───────────────────
FILE:   <target file>
REASON: <why blocked>
ACTION: <what to do — approve, clarify scope, etc.>
```

## Output on Warn
```
⚠️ PRE-EDIT WARNING
────────────────────
FILE:   <target file>
RISK:   <level>
NOTE:   <concern>
Proceeding unless you say STOP.
```
