# Urimai Aram — Security Architecture

Public discovery is read-only and limited to published content. Administrative operations require server-side authentication and authorization; client-side role checks are never sufficient. Separate editor, reviewer, and operational roles, with approval separation for publication.

Validate and normalize every input at the API boundary, enforce allowlists and size limits, use parameterized database access, and rate-limit public search, assessment, and feedback routes. Keep CORS, transport security, and security headers environment-specific and explicit.

Store secrets only in the deployment secret manager/environment, never in source or client bundles. Do not log answers, personal data, credentials, tokens, raw request bodies, or internal exception details. Use correlation IDs and redacted structured logs.

Apply privacy by default and data minimization. The pilot needs no mandatory citizen account and should keep assessment data client-local unless a later approved design requires persistence. Define retention and deletion schedules before adding case, upload, or OCR data. Keep audit history append-only and restrict access.

Future file uploads require type/size limits, content inspection, malware scanning, non-executable storage, generated names, private access, authorization on download, and deletion/retention controls. OCR must be isolated and treated as untrusted input.

These controls are architectural requirements, not a claim of legal compliance or security certification.

