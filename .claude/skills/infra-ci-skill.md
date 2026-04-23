# Skill: Infrastructure & CI/CD

## Purpose
Analyze and propose changes to Docker, CI/CD, nginx, and deployment configuration with strict safety controls.

## Activation
- User asks about Docker, deployment, CI pipeline, or infrastructure
- Changes to: docker/, .github/workflows/, nginx.conf, Dockerfiles
- Triggered by `/infra` command

## Infrastructure Map
```
docker/
├── docker-compose.yml    # Local dev: PostgreSQL 16, Redis 7, backend, web
├── Dockerfile.backend    # Multi-stage: node:20-alpine → build → run
├── Dockerfile.web        # Multi-stage: node:20-alpine → build → nginx
└── nginx.conf            # SPA routing + static file serving

.github/workflows/
└── ci.yml                # Backend: typecheck + lint + test (PostgreSQL service)
                          # Frontend: typecheck + lint + build + test
```

## Allowed Context
- Docker and CI files (max 4 reads)
- package.json scripts for build commands
- CLAUDE.md for architecture context

## Restrictions
- READ_ONLY by default — infra changes require ADMIN role
- Max 6 file reads
- Never expose secrets from .env or docker-compose in output
- Never modify CI pipeline without approval
- Never change Docker base images without security justification

## Risk Rules
- Any infra change: minimum HIGH risk
- Changes to CI: HIGH risk
- Changes to Docker images: HIGH risk
- Changes to secrets/env handling: CRITICAL risk
- Changes to nginx security headers: CRITICAL risk

## Output Style
- Configuration analysis with security check
- Findings: issues, improvements, good practices
- If proposing changes: full diff + rollback instructions

## Guardrails
- Always check for secret exposure in Docker configs
- Verify non-root user in Dockerfiles
- Verify health checks are configured
- Never remove security headers from nginx
