# /optimize — Performance Analysis

## Purpose
Identify performance bottlenecks and propose optimizations with risk assessment.

## Activation
User invokes `/optimize <target>` or asks about performance.

## Workflow
1. Read the target code path
2. Identify: N+1 queries, missing indexes, unnecessary data loading, large payloads
3. Check Prisma queries for `include` depth and select specificity
4. Propose optimizations as diffs

## Common Patterns to Check
- **N+1 queries**: Use Prisma `include` instead of loop queries
- **Over-fetching**: Use `select` to limit returned fields
- **Missing DB indexes**: Check `schema.prisma` for query patterns without indexes
- **Pagination**: Ensure list endpoints use cursor/offset pagination
- **Caching**: Identify read-heavy endpoints suitable for Redis caching

## Context Budget
- Single endpoint: max 4 reads (controller, service, schema, related)
- Module optimization: max 10 reads

## Output Format
```
PERFORMANCE ANALYSIS: <target>
──────────────────────────────
FINDINGS:

⚡ <severity> <location> — <issue>
   Current: <what happens now>
   Proposed: <optimization>
   Impact: <expected improvement>

PATCHES: <diffs>
RISK LEVEL: <level>
APPROVAL STATUS: ⏳ PENDING
```

## Restrictions
- Never execute without approval
- If optimization changes query behavior → flag as MEDIUM risk
- If adds indexes → flag as HIGH risk (DB schema change)
- Prefer query optimization over caching
