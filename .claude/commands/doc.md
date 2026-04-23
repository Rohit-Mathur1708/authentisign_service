# /doc — Documentation Generator

## Purpose
Generate or update documentation for the specified target. Follows the self-updating docs protocol.

## Activation
User invokes `/doc <target>` or asks to document something.

## Workflow
1. Read the target code
2. If `docs/technical-documentation.md` exists → load only the relevant section
3. Generate documentation in markdown
4. If updating existing docs → present a minimal diff
5. WAIT for approval before writing

## Documentation Scope
- API endpoint documentation (method, path, request/response, auth)
- Module purpose and architecture notes
- Data model documentation
- Setup/configuration guides

## Output Format
```
DOCUMENTATION UPDATE
────────────────────
TARGET:     <what's being documented>
TYPE:       NEW | UPDATE
SECTION:    <section name if updating existing>

CONTENT:
<markdown documentation>

DOC DIFF:   <if updating, show only changed lines>
APPROVAL STATUS: ⏳ PENDING
```

## Restrictions
- Never rewrite full documentation files
- Preserve existing formatting and structure
- Do not document internal implementation details in public docs
- Do not include secrets, credentials, or internal URLs
- Wait for approval before writing any documentation file
