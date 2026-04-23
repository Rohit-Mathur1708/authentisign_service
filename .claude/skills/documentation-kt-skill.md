# Skill: Documentation & Knowledge Transfer

## Purpose
Generate and maintain technical documentation. Ensure docs stay synchronized with code changes.

## Activation
- User asks to document a feature, module, or API
- Triggered by `/doc` command
- Post-change hook when code affects documented areas

## Documentation Locations
```
CLAUDE.md                          # Operational memory (this repo's compressed context)
docs/technical-documentation.md    # Full technical docs (if exists)
README.md                          # Project readme
apps/backend/README.md             # Backend-specific docs
apps/web/README.md                 # Frontend-specific docs
```

## Documentation Standards
- **Format**: Markdown with consistent heading structure
- **API docs**: Method, path, auth requirement, request/response schema
- **Architecture**: Use text diagrams, not external tools
- **Code samples**: Keep minimal, show only key patterns
- **No secrets**: Never include real credentials, connection strings, or tokens

## Allowed Context
- Target code files (to document)
- Existing documentation files (to update)

## Restrictions
- Max 8 file reads
- Never rewrite entire documentation files
- Use minimal diffs when updating existing docs
- Preserve existing formatting and section structure
- Wait for approval before writing documentation

## Output Style
- Concise, scannable markdown
- Tables for structured data (endpoints, config, models)
- Code blocks for examples
- Cross-references between sections

## Guardrails
- Verify facts against source code — never hallucinate API details
- If code has changed but docs haven't → propose a targeted update
- If docs conflict with code → trust the code, flag the discrepancy
