# Urimai Aram — Architecture Decisions and Gates

## ADR-001: modular backend behind versioned REST API

Accepted direction: React frontend behind `/api/v1`, modular backend, PostgreSQL, and an optional worker. The frontend remains independently usable in demo mode.

## ADR-002: backend framework remains pending

- Django + DRF: mature ORM/admin ecosystem and strong conventions; heavier framework footprint and less natural fit for a Python processing roadmap.
- FastAPI: strong typed contracts, good fit for Python processing and asynchronous APIs; requires deliberate choices around admin, ORM, and project conventions. Leading candidate, not approved final selection.
- NestJS: strong TypeScript alignment and module structure; would split the backend language from the likely Python processing roadmap.

Final selection requires a documented technical decision covering team capability, deployment, validation, background processing, observability, and database tooling.

## ADR-003: demo mode remains default

No fake requests and no forced backend dependency. `VITE_API_BASE_URL` activates the client boundary only when deliberately configured later.

## Unresolved gates

Backend framework, persistence policy for assessments, identity model for administration, retention schedule, operational hosting, and any government integration authorization remain open. No external integration is assumed.

## Testing conventions

Frontend: TypeScript checking, unit tests, service contract tests, component tests, and later end-to-end tests. Backend: pytest conventions, API contract tests, database integration tests, and dedicated rule-engine tests in its own phase. No test dependencies or feature suites are added here.

