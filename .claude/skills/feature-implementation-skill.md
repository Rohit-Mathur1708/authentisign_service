# Skill: Feature Implementation

## Purpose
Implement new features by cloning existing patterns. Ensures consistency and reduces risk.

## Activation
- User requests a new endpoint, page, service method, or feature
- Triggered by `/feature` command

## Pattern Library

### Backend: New API Endpoint
```
1. DTO:        modules/<name>/dto/<action>.dto.ts (class-validator)
2. Service:    modules/<name>/<name>.service.ts (add method)
3. Controller: modules/<name>/<name>.controller.ts (add route + decorators)
4. Audit:      Add auditEvent.create() for state changes
5. Test:       Add test case in <name>.service.spec.ts
```

### Backend: New Module
```
1. Create:     modules/<name>/
2. Files:      <name>.module.ts, .controller.ts, .service.ts
3. DTOs:       dto/ subdirectory
4. Register:   Import in app.module.ts
5. Test:       <name>.service.spec.ts
```

### Frontend: New Page
```
1. Page:       pages/<name>/<Name>Page.tsx
2. Route:      Add to App.tsx routes (inside ProtectedRoute)
3. API:        Add endpoint function in lib/api.ts
4. Nav:        Add link in DashboardLayout.tsx sidebar
5. Permission: Wrap in PermissionRoute if needed
```

## Allowed Context
- CLAUDE.md for patterns
- One existing similar feature as reference (max 4 files)
- Target module files to understand current state

## Restrictions
- Max 12 file reads
- Follow existing patterns exactly — no new paradigms
- Do not add dependencies without flagging
- Present complete plan before any execution
- WAIT for approval

## Output Style
- File-by-file plan with diffs
- Reference the pattern source ("following templates module pattern")

## Guardrails
- If feature touches auth/signing/webhooks → HIGH risk
- If adds new Prisma model → HIGH risk (requires migration)
- If adds new npm dependency → flag explicitly
- Never expand scope beyond what was requested
