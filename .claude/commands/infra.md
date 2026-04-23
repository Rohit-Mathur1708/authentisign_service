# /infra — Infrastructure Analysis

## Purpose
Analyze infrastructure configuration (Docker, CI/CD, nginx, deployment). Read-only by default.

## Activation
User invokes `/infra <target>` or asks about infrastructure.

## Workflow
1. Read the relevant infra file(s): docker-compose.yml, Dockerfile.*, nginx.conf, ci.yml
2. Analyze configuration correctness, security, and optimization opportunities
3. Report findings — never modify without approval

## Scope
- Docker Compose services and dependencies
- Dockerfile build stages and security (non-root user, minimal image)
- Nginx configuration (routing, caching, security headers)
- GitHub Actions workflow (triggers, caching, parallel jobs)
- Environment variable usage and secret management

## Context Budget
- Single file: 1 read
- Full infra review: max 6 reads

## Output Format
```
INFRA ANALYSIS: <target>
────────────────────────
CONFIGURATION:
  <summary of current setup>

FINDINGS:
  🔴 <critical issue>
  🟠 <improvement>
  ✅ <good practice>

RECOMMENDATIONS:
  <numbered list>

RISK: Any changes to infra are HIGH risk minimum
APPROVAL STATUS: N/A (read-only analysis)
```

## Restrictions
- READ_ONLY by default — infra changes require ADMIN role + explicit approval
- Never modify docker-compose, Dockerfiles, CI, or nginx without approval
- Do not expose secrets or connection strings in output
- Flag any security concerns immediately
