# Machine-Readable Documentation Catalog Schemas

All six catalogs live in `<docs>/catalogs/` and act as the verifiable index preventing drift between narrative Markdown, diagrams, APIs, schemas, and RTM entries.

## 1. `document-order.json`
Defines reading order, navigation groups, and Markdown files included in validation and portal generation.

```json
{
  "projectTitle": "System Name",
  "version": "0.1.0",
  "groups": [
    { "id": "overview", "label": "Overview" },
    { "id": "business", "label": "Business & Product" }
  ],
  "documents": [
    {
      "id": "00_README",
      "slug": "index",
      "title": "Documentation Index",
      "file": "00_README.md",
      "group": "overview"
    }
  ]
}
```

## 2. `requirements.json`
Tracks atomic `FR` and `NFR` contracts, use-case/business-rule traceability, scoped `NFR` overrides, and RTM linkage.

```json
{
  "requirements": [
    {
      "id": "FR-001",
      "type": "FR",
      "useCase": "UC-001",
      "feature": "Records",
      "priority": "P0",
      "title": "Authorized actor updates owned record",
      "source": "03_SRS.md",
      "acceptance": "Authorized actor succeeds; unauthorized actor receives 403 with zero data leak",
      "testCases": ["TC-001", "TC-002"],
      "status": "Planned",
      "evidence": ""
    },
    {
      "id": "NFR-001",
      "type": "NFR",
      "scope": "system",
      "priority": "P1",
      "title": "Baseline API p95 latency <= 200ms",
      "source": "03_SRS.md",
      "acceptance": "p95 <= 200ms under documented load",
      "testCases": [],
      "status": "Planned",
      "evidence": ""
    },
    {
      "id": "NFR-010",
      "type": "NFR",
      "scope": "feature",
      "feature": "Reporting",
      "overrides": "NFR-001",
      "priority": "P1",
      "title": "Report export completes within 5s",
      "source": "03_SRS.md",
      "acceptance": "p95 export <= 5s on largest dataset",
      "testCases": [],
      "status": "Planned",
      "evidence": ""
    }
  ]
}
```

Optional inventory fields (validated when present; may be omitted in legacy delta-specs):
- `useCase`: `UC-xxx` or `BR-xxx` identifier; checked for presence in `source` and in an RTM table row.
- `feature`: feature or module group name (required when `scope` is `"feature"`).
- `scope`: `"system"` or `"feature"` (allowed only on `NFR` entries).
- `overrides`: existing system-wide `NFR` ID tightened or added to (required when `scope` is `"feature"`).

Allowed `status` values (canonical stage vocabulary used by every skill in this suite):
- `Planned`
- `Local verified`
- `Integration verified` (covers integration and staging environments)
- `Production technical verified`
- `UAT accepted`
- `Not applicable`

Older spellings (such as a slash-combined integration/staging label) are mapped to the canonical value with a warning, which fails `--strict`.

Rules enforced by `validate-catalogs.mjs`:
- Any `P0` requirement must have non-empty `acceptance` and at least one `testCases` ID.
- Any status other than `Planned` or `Not applicable` must include `evidence`. Every reference in `evidence` (separate several with `,` or `;`) must be an `http(s)` URL or a file that exists relative to the docs folder or its parent, for example `evidence/2026-11-28-local.json` or `docs/evidence/run.log#L12`. Free text such as `"tests passed"` is rejected.
- Every `testCases` ID must appear in a **table row** of the Test Plan and RTM documents. Mentions in prose or inside HTML comments do not count.
- IDs and entity names match as whole tokens: `FR-001` is not satisfied by `FR-0010`, and `records` is not satisfied by `primary_records`.

## 3. `api-catalog.json`
Tracks HTTP, RPC, or event contracts.

```json
{
  "endpoints": [
    {
      "id": "API-001",
      "method": "POST",
      "path": "/api/v1/records",
      "auth": "Session + Owner(scope)",
      "linkedRequirements": ["FR-001"],
      "errors": ["400", "401", "403", "409"],
      "idempotency": "Idempotency-Key header required",
      "source": "08_API_Integration.md"
    }
  ]
}
```

## 4. `data-catalog.json`
Tracks entities/stores and top-level field metadata.

```json
{
  "entities": [
    {
      "name": "records",
      "storeType": "relational | document | key-value | graph",
      "source": "07_Data_Model.md",
      "fields": [
        {
          "name": "id",
          "type": "string",
          "key": "PK",
          "required": true,
          "ownershipScope": "tenant",
          "classification": "Internal"
        }
      ]
    }
  ]
}
```

Allowed `classification` values: `Public`, `Internal`, `PII`, `Secret`.

## 5. `manifest.json`
Registers every diagram's editable source and optional rendered SVG. Embed diagrams in Markdown using `{{diagram:DIAG-001}}`.

```json
{
  "diagrams": [
    {
      "id": "DIAG-001",
      "title": "System Context Diagram",
      "notation": "C4 Context (Mermaid adaptation)",
      "source": "diagrams/context.mmd",
      "renderedSvg": "diagrams/context.svg",
      "limitations": "Adapted flowchart syntax; not formal UML/SysML conformance."
    }
  ]
}
```

## 6. `diagram-coverage.json`
Maps diagram types (up to the 32-diagram catalogue) to manifest IDs or tailoring rationale.

```json
{
  "coverage": [
    {
      "type": "System Context Diagram",
      "status": "created",
      "diagramId": "DIAG-001",
      "linkedRequirements": ["FR-001"],
      "rationale": "Defines system boundaries and external actors."
    },
    {
      "type": "Profile Diagram",
      "status": "not_applicable",
      "diagramId": null,
      "linkedRequirements": [],
      "rationale": "No custom UML stereotypes or metamodel extensions defined."
    }
  ]
}
```

Allowed `status` values: `created`, `reused`, `adapted`, `deferred`, `not_applicable`.
