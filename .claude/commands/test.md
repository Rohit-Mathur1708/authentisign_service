# /test — Test Gap Analysis & Generation

## Purpose
Identify untested code paths and generate test cases following existing patterns.

## Activation
User invokes `/test <target>` or asks about test coverage.

## Workflow
1. Read the target service/controller
2. Read existing test file (if any) to understand patterns
3. Identify untested methods/branches
4. Generate test cases following the existing Jest/Vitest patterns
5. Present tests for approval before creating files

## Test Patterns
### Backend (Jest + NestJS Testing)
```typescript
describe('ServiceName', () => {
  let service: ServiceName;
  let prisma: DeepMockProxy<PrismaClient>;
  beforeEach(async () => {
    const module = await Test.createTestingModule({
      providers: [ServiceName, { provide: PrismaService, useValue: mockDeep<PrismaClient>() }],
    }).compile();
    // ...
  });
  it('should <behavior>', async () => { /* arrange, act, assert */ });
});
```

### Frontend (Vitest + Testing Library)
```typescript
describe('ComponentName', () => {
  it('renders correctly', () => { render(<Component />); expect(...); });
});
```

## Context Budget
- Single service test: 2 reads (source + existing test)
- Module test suite: max 6 reads

## Output Format
```
TEST ANALYSIS: <target>
───────────────────────
EXISTING TESTS: <count> tests in <file>
COVERAGE GAPS:
  - <method> — <untested scenario>
  - <method> — <edge case>

PROPOSED TESTS:
  <test code>

APPROVAL STATUS: ⏳ PENDING
```

## Restrictions
- Follow existing test patterns exactly
- Use mock patterns already established in the repo (mockDeep<PrismaClient>)
- Never modify source code — only test files
- Present tests for approval before writing
