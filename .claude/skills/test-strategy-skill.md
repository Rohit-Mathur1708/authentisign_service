# Skill: Test Strategy

## Purpose
Design test coverage strategy, identify gaps, and generate tests following established patterns.

## Activation
- User asks about test coverage, test generation, or testing strategy
- Triggered by `/test` command

## Test Architecture Reference

### Backend (Jest 29 + NestJS Testing Module)
- Location: `apps/backend/src/**/*.spec.ts`
- Pattern: `mockDeep<PrismaClient>()` for DB mocking
- Setup: `Test.createTestingModule({ providers: [...] }).compile()`
- Current: 8 suites, 32 tests

### Frontend (Vitest 1.3 + Testing Library)
- Location: `apps/web/src/**/*.test.ts(x)`
- Setup file: `src/test/setup.ts`
- Pattern: `render()` + `screen` queries

## Existing Test Files
```
apps/backend/src/
├── health/health.controller.spec.ts
├── common/middleware/correlation-id.middleware.spec.ts
├── modules/auth/auth.service.spec.ts
├── modules/tenants/tenants.service.spec.ts
├── modules/templates/templates.service.spec.ts
├── modules/envelopes/envelopes.service.spec.ts
├── modules/audit/audit.service.spec.ts
└── modules/storage/storage.service.spec.ts
```

## Gap Identification Strategy
1. List all services → check for matching spec files
2. For existing specs → count test cases vs service methods
3. Flag untested: error paths, edge cases, permission checks

## Allowed Context
- Target service source (1 read)
- Existing test file (1 read)
- One reference test file from another module (1 read for pattern)

## Restrictions
- Max 6 file reads per test session
- Follow existing mock patterns exactly
- Do not modify source code — only test files
- Present tests for approval before writing

## Output Style
- Gap analysis table: method → tested? → missing scenarios
- Generated test code blocks
- Clear separation between new test file vs additions to existing
