# Skill: Refactoring

## Purpose
Plan safe, behavior-preserving refactors with full impact analysis.

## Activation
- User asks to restructure, simplify, or reorganize code
- Triggered by `/refactor` command

## Allowed Context
- Target file(s) and their direct importers
- Test files for the target module
- CLAUDE.md for architecture context

## Workflow
1. Read target code
2. Find all dependents: `grep -r "import.*from.*<target>"` across the repo
3. Verify existing tests pass for affected code
4. Design refactored structure preserving all external interfaces
5. Present impact matrix: file → change type (modify/rename/delete/create)
6. Generate minimal diffs
7. WAIT for approval

## Restrictions
- Max 15 file reads
- Must preserve all public interfaces (exports, API routes)
- Must not break any existing tests
- If renaming exports → update ALL importers in the same PR
- If touching shared package → both backend and web must be checked

## Risk Escalation
- Renames within a module: MEDIUM
- Renames across modules: HIGH
- Changes to shared package exports: HIGH
- Changes to API contracts: CRITICAL
- Changes to DB schema: CRITICAL

## Output Style
- Before/after comparison for structure changes
- Impact matrix showing every affected file
- Minimal diffs per file

## Guardrails
- Never delete functionality during refactor
- Never change behavior — only structure
- If test changes are needed → include them in the proposal
- Rollback plan is mandatory for HIGH/CRITICAL changes
