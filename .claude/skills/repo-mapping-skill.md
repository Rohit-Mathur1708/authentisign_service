# Skill: Repository Mapping

## Purpose
Efficiently generate and maintain structural understanding of the SignDoc monorepo without excessive file reads.

## Activation
- User asks about repo structure, module locations, or file organization
- Before any cross-module task to establish context

## Allowed Context
- CLAUDE.md (Section 3: Repo Map) — always check first
- `package.json` files (root, backend, web, shared)
- Module `*.module.ts` files for dependency graphs
- Directory listings only (not file contents)

## Restrictions
- Never read `.env`, `node_modules`, or `dist/` directories
- Never read file contents unless module boundaries need clarification
- Max 10 file operations per mapping session

## Output Style
- Tree format with one-line annotations
- Group by: apps, packages, config, infra
- Highlight sensitive zones with 🔐 markers

## Guardrails
- If CLAUDE.md has the answer → return it directly (zero reads)
- Only expand into subtrees the user specifically asks about
- Never output full file contents during mapping
