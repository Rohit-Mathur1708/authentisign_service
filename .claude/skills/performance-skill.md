# Skill: Performance Optimization

## Purpose
Identify and resolve performance bottlenecks in database queries, API responses, and frontend rendering.

## Activation
- User reports slow endpoints, high latency, or performance issues
- Triggered by `/optimize` command

## Focus Areas

### Database (Prisma/PostgreSQL)
- **N+1 queries**: Sequential DB calls in loops → use `include` or batch
- **Over-fetching**: `findMany` without `select` → add field selection
- **Missing indexes**: High-frequency query patterns without DB indexes
- **Deep includes**: Nested `include` chains → flatten or use raw queries
- **Count queries**: Separate count + find → use `_count` or transaction

### API Layer (NestJS)
- **Payload size**: Large responses without pagination → add limit/offset
- **Unnecessary processing**: Computing data not needed by the client
- **Missing caching**: Read-heavy endpoints (reports, tenant config)
- **Serialization**: Large objects being JSON.stringify'd repeatedly

### Frontend (React)
- **Re-renders**: Missing React.memo, useMemo, useCallback
- **Bundle size**: Large imports not tree-shaken
- **Query waterfalls**: Sequential API calls → parallelize with Promise.all

## Allowed Context
- Target endpoint: controller + service (2 reads)
- Schema.prisma for index analysis (1 read)
- Frontend component + hook (2 reads)

## Restrictions
- Max 8 file reads
- If optimization requires new DB index → HIGH risk (schema change)
- If changes query behavior → verify with test
- Never sacrifice correctness for speed

## Output Style
- Findings with before/after code snippets
- Expected performance impact (qualitative)
- Risk assessment per optimization
