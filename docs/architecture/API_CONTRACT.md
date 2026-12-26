# Urimai Aram — API Contract (Proposed)

All routes are proposed under `/api/v1`, return JSON, and use a request correlation ID. These contracts are not existing endpoints. Public responses expose published content only.

## Public discovery

`GET /api/v1/schemes` lists published scheme summaries. Query parameters may include `q`, `locale`, `state`, `category`, `page`, and `page_size`. Response: `{ data: SchemeSummary[], pagination }`. Validate bounds; return 400 for invalid filters and 429 when rate limited.

`GET /api/v1/schemes/{scheme_id}` returns a published `SchemeDetail`, including effective version, criteria summary, documents, and routes. Return 404 for unknown or unpublished IDs.

`GET /api/v1/schemes/{scheme_id}/sources` returns reviewed source references for the selected published version. Return 404 when the scheme is unavailable.

## Screening

`GET /api/v1/schemes/{scheme_id}/questions` returns versioned questions/criteria and answer metadata. It never requires an account. Return 404 for unavailable schemes.

`POST /api/v1/assessments` accepts `{ scheme_id, scheme_version_id?, answers, evaluation_scope, locale? }`. Answers must preserve missing, unknown, not-applicable, `0`, `false`, and conflict states. Response: `{ data: Assessment }`, including outcome, criterion results, missing information, and exact rule-version references. Return 400 for malformed values, 404 for an unavailable scheme/version, 409 for an incompatible version, and 429 for abuse controls.

`GET /api/v1/assessments/{assessment_id}` returns a previously created assessment only when the future privacy model permits it. Initial pilot may keep assessments client-local and omit this route operationally.

## Feedback

`POST /api/v1/feedback` accepts `{ scheme_id?, scheme_version_id?, category, message, locale? }`. Validate length and category allowlists; return 202 with a feedback reference. Never echo sensitive internal details.

## Editorial management

Administrative, server-authorized routes are proposed for creating/updating drafts, managing versions, submitting for review, approving/rejecting publication, and retrieving review history. A representative shape is:

- `POST /admin/schemes` and `PATCH /admin/schemes/{id}` — draft metadata; editor role; 400/403/409.
- `POST /admin/schemes/{id}/versions` and `PATCH /admin/versions/{id}` — draft content; editor role; immutable after publication.
- `POST /admin/versions/{id}/submit` — submit a complete draft; editor role; 400/409.
- `POST /admin/versions/{id}/approve` or `/reject` — review decision with reason; reviewer role separate from author; 400/403/409.
- `GET /admin/versions/{id}/review-history` — append-only history; editor/reviewer role; 403/404.

## Error envelope

Errors use `{ error: { code, message, details?, request_id } }`. Messages are safe for users; internal stack traces, SQL, tokens, and secrets are never returned. Standard codes include `VALIDATION_ERROR`, `UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, `RATE_LIMITED`, and `INTERNAL_ERROR`.

