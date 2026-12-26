# Urimai Aram — System Architecture

## Scope and principles

Urimai Aram is a Tamil-first, bilingual, mobile-first welfare-scheme discovery and application-readiness product. It is not an official government service and an assessment is not government approval or guaranteed eligibility.

The current repository is a React 19 + TypeScript + Vite + Tailwind CSS v4 frontend. It contains citizen and staff workflows, bilingual presentation, nine demo scheme records, localStorage persistence, deterministic frontend screening, and simulated document-readiness behavior. The current frontend remains the product foundation and is preserved for the pilot.

## Target modular architecture

```text
React mobile-first frontend
        |
     HTTPS REST API (/api/v1)
        |
Modular application backend
   |              |
PostgreSQL   Optional worker
```

Backend modules are scheme knowledge, source/provenance, editorial review, assessment orchestration, and feedback. A worker is optional for later asynchronous processing; it is not required for the initial pilot. PostgreSQL owns durable published content, versions, review history, and future assessment records. JSONB is limited to genuinely variable rule metadata.

## Boundaries

- Frontend owns presentation, local demo persistence, and user-facing explanation. It must not assume a backend exists.
- API owns validation, authorization, publication filtering, version selection, and stable contracts.
- Database owns durable relational state and audit history.
- External government integrations are disabled by default and require explicit authorization, documented scope, and independent review.

## Environments

- Development: local frontend demo mode; API may be absent or separately configured.
- Pilot: HTTPS API and managed PostgreSQL, with conservative logging and editorial controls; no mandatory citizen account or upload.
- Production: hardened deployment, operational monitoring, backups, incident response, and approved external integrations only.

## Compatibility requirements

Missing, unknown, not-applicable, zero, false, and conflicting values are distinct states. Assessments identify their scheme and evaluation scope and retain the exact rule-version reference used. Historical assessments must remain reproducible after later content changes.

## Explicitly out of scope

Authentication, household APIs, OCR, uploads, government verification, notifications, and the eligibility engine are later phases.

