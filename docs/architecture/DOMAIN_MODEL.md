# Urimai Aram — Domain Model

## Initial relational domain

`Scheme` is the stable identity and public metadata anchor. `SchemeVersion` belongs to a scheme and contains a versioned content snapshot with `effective_from`, optional `effective_to`, publication status, and timestamps. Only one appropriate published version is exposed for a given effective date.

`SchemeSource` belongs to a scheme version and records the official URL or document reference, publisher, title, retrieval date, and provenance notes. A source is evidence for content, not proof of a citizen's eligibility.

`EligibilityRule` belongs to a scheme version and has a stable rule key, outcome semantics, priority, and immutable rule-version reference. `EligibilityCriterion` belongs to a rule and defines the question/key, expected value domain, unknown handling, not-applicable handling, and optional variable metadata (JSONB only where needed).

`DocumentRequirement` belongs to a scheme version and describes a document category, whether it is required or conditional, and explanatory guidance. It does not imply upload or government verification.

`ApplicationRoute` belongs to a scheme version and records channel, label, official destination, and availability notes. External links must be editorially reviewed.

`ReviewEvent` belongs to a scheme version and records actor, action, decision, reason, and timestamp. It is append-only audit history.

`ContentFeedback` references a scheme or scheme version when known and records a bounded category, message, locale, and status. It should not require a citizen account.

## Relationships and keys

Each entity has a generated primary key plus stable public identifiers where useful. Foreign keys are non-null for required ownership relationships and use restricted deletion for published records. Scheme versions, rules, criteria, sources, documents, routes, and review events are never silently overwritten in place once published.

## Versioning and audit

Draft edits create or update an unpublished version. Publication creates an immutable content snapshot with effective dates. Assessment results store `scheme_id`, `scheme_version_id`, evaluation scope, and criterion-level rule references. Review events record draft, submission, approval, rejection, and withdrawal transitions.

## Optional future extensions

`UserCase`, `ConsentRecord`, `Upload`, and `OCRJob` are future extensions only. They are not mandatory initial tables and are intentionally excluded from this foundation. Any later introduction must define minimization, retention, access control, and deletion behavior first.

