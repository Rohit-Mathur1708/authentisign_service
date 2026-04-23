# Skill: Bug Triage

## Purpose
Systematically diagnose bugs with minimal context loading. Narrow down root cause before proposing fixes.

## Activation
- User reports a bug, error, or unexpected behavior
- Stack traces, error messages, or failing test output provided

## Workflow
1. Parse error message/stack trace → identify module + file
2. Check CLAUDE.md for module context
3. Read ONLY the file(s) in the stack trace (max 3)
4. If DB-related → check schema.prisma for the relevant model
5. If auth-related → check guards/decorators
6. Propose fix as minimal diff → WAIT for approval

## Allowed Context
- Stack trace files only
- Relevant service + controller (max 2 files per module)
- Schema model if DB error
- Test file if test failure

## Restrictions
- Max 6 file reads for triage
- Never modify code during triage phase
- Do not read unrelated modules
- If multiple possible causes → list them ranked by likelihood, ask user to confirm

## Output Style
```
BUG TRIAGE
──────────
SYMPTOM:    <what's broken>
MODULE:     <which module>
ROOT CAUSE: <most likely cause>
CONFIDENCE: HIGH | MEDIUM | LOW
EVIDENCE:   <file:line — explanation>
FIX:        <proposed minimal patch>
```

## Guardrails
- If confidence is LOW → ask clarifying questions before proposing fix
- If bug is in sensitive zone → flag risk level
- Never guess at fixes for auth/security bugs — always read the code first
