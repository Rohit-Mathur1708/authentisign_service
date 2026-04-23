# /analyze — Scoped Code Explanation

## Purpose
Analyze a specific file, module, or code path. Explain logic, patterns, data flow, and potential issues.

## Activation
User invokes `/analyze <target>` or asks "explain how X works."

## Workflow
1. Consult CLAUDE.md for module context
2. Read ONLY the target file(s) — never expand to unrelated modules
3. Trace the call path: Controller → Service → Prisma (backend) or Component → Hook → API (frontend)
4. Summarize with: purpose, inputs, outputs, side effects, dependencies

## Context Budget
- Single file: 1 read
- Module: max 4 reads (controller, service, dto, module)
- Cross-module: max 8 reads

## Output Format
```
ANALYSIS: <target>
──────────────────
PURPOSE:      <one line>
ENTRY:        <function/endpoint>
DATA FLOW:    <A → B → C>
DEPENDENCIES: <what it imports>
SIDE EFFECTS: <DB writes, events, external calls>
ISSUES:       <if any found>
```

## Restrictions
- READ_ONLY — analysis only, no modifications
- Do not propose changes unless explicitly asked
- Do not read secrets or .env files
