# /map — Repository Map Generator

## Purpose
Generate or refresh a structural map of the repository. Outputs module boundaries, entry points, and dependency relationships.

## Activation
User invokes `/map` or requests "show me the repo structure."

## Workflow
1. Read CLAUDE.md Section 3 (Repo Map) first
2. If CLAUDE.md is sufficient → return it directly (zero file reads)
3. If deeper detail requested → scan only the specified subtree
4. Output a tree + brief purpose annotations

## Context Budget
- Default: CLAUDE.md only (0 file reads)
- Deep mode: max 10 file reads (package.json, module indexes)

## Output Format
```
MODULE MAP
─────────
<tree with annotations>

ENTRY POINTS
─────────────
<file> → <purpose>

SENSITIVE ZONES
───────────────
<zone> → <risk level>
```

## Restrictions
- READ_ONLY — never modify files
- Do not read .env or secret files
- Do not read node_modules
- Prefer CLAUDE.md memory over fresh reads
