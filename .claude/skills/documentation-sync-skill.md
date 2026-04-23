# Skill: Documentation Sync

## Purpose
Automatically detect when code changes require documentation updates and propose minimal doc patches.

## Activation
- After ANY approved code change that affects:
  - API routes (controller methods, path changes)
  - Data models (Prisma schema changes)
  - Workflows (envelope status transitions, signing flow)
  - Architecture (module additions, dependency changes)
  - Configuration (env vars, global settings)

## DO NOT Trigger For
- UI-only changes (styling, layout)
- Internal refactors that preserve public interfaces
- Renaming private variables/methods
- Code formatting or linting fixes
- Test file changes

## Sync Protocol
1. **Detect** — after a code change, check if it impacts a documented area
2. **Load** — read ONLY the affected documentation section (not full file)
3. **Diff** — generate a minimal markdown patch for the documentation
4. **Explain** — one-line summary of why the doc needs updating
5. **WAIT** — present the doc update for separate approval
6. **Apply** — only after explicit doc update approval

## Documentation Mapping
```
Code Change                    → Documentation Section
─────────────────────────────────────────────────────
*.controller.ts routes         → API Routes table in CLAUDE.md
schema.prisma models           → Data model documentation
app.module.ts imports          → Module architecture
main.ts config                 → Configuration/setup docs
shared/index.ts exports        → Shared types documentation
.env variables                 → Environment config docs
docker/ changes                → Infrastructure docs
```

## Output Style
```
📄 DOCUMENTATION SYNC NEEDED
─────────────────────────────
TRIGGER:    <which code change>
DOC FILE:   <which doc to update>
SECTION:    <specific section>
DOC DIFF:
  - <old line>
  + <new line>
REASON:     <one line>
APPROVAL STATUS: ⏳ PENDING (separate from code approval)
```

## Guardrails
- Doc sync is a SEPARATE approval from code changes
- Never auto-update documentation
- Never rewrite sections — minimal patches only
- If unsure whether doc update is needed → skip it (false negatives > false positives)
- Preserve all existing documentation formatting
