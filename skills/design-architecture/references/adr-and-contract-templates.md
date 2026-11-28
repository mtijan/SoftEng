# Architecture, ADR, Data, API & Security Templates

## 1. Design It Twice Comparison Matrix

| Criterion | Option A: Minimalist | Option B: Ports & Adapters | Option C: Alternative |
| --- | --- | --- | --- |
| Public interface shape | `<Signature / contract>` | `<Signature / contract>` | `<Signature / contract>` |
| Complexity hidden (module depth) | `<High/Med/Low + why>` | `<High/Med/Low + why>` | `<High/Med/Low + why>` |
| Caller ergonomics | `<Assessment>` | `<Assessment>` | `<Assessment>` |
| Testability & public seam | `<How tested without fragile mocks>` | `<How tested>` | `<How tested>` |
| Build vs reuse & dependency impact | `<Stdlib/existing/vetted lib vs custom LOC>` | `<Assessment>` | `<Assessment>` |
| Evolution / migration cost | `<Assessment>` | `<Assessment>` | `<Assessment>` |
| Operational / failure risks | `<Assessment>` | `<Assessment>` | `<Assessment>` |

## 2. Architecture Decision Record (`ADR-xxx`)

```markdown
# ADR-XXX: <Concise Decision Title>

- **Date:** `<YYYY-MM-DD>`
- **Status:** `Proposed | Baseline for Review | Accepted | Superseded by ADR-YYY`
- **Impacted Contracts:** `<FR-xxx, NFR-xxx>`

## Context
What business requirement, quality attribute, or constraint forces this decision?

## Alternatives Considered
1. `<Option A>` — summary and why rejected/kept.
2. `<Option B>` — summary and why rejected/kept.

## Decision
What was chosen and why it best satisfies the current constraints?

## Consequences & Tradeoffs
- Positive outcomes:
- Costs, risks, and operational limits accepted:
- Compatibility / migration impact:

## Revisit Trigger
Under what concrete change in scale, requirements, or evidence should this decision be re-evaluated?
```

## 3. Data Dictionary

| Store / Entity | Field | Type | Key / Reference | Required / Nullable | Uniqueness / Constraint | Ownership / Scope | Classification | Lifecycle / Versioning |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `<entity>` | `<field>` | `<type>` | `PK \| Logical Ref -> X` | `Required` | `<Constraint / index>` | `<Tenant / User / System>` | `Public \| Internal \| PII \| Secret` | `<Immutable / CAS / Retention>` |

Rules:
- Explicitly note whether references are enforced by the database (FK) or by application/transaction invariants.
- Never store raw secrets, raw bearer tokens, or unbounded binary payloads without an explicit ADR.

## 4. API / Event Contract

| ID | Method & Path / Topic | Auth & Role / Scope | Linked FR | Input Schema / Constraints | Success Output | Failure Codes & Behavior | Idempotency & Retry | Version |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `API-001` | `POST /api/v1/...` | `Session + Owner(scope)` | `FR-001` | `<Validated fields + limits>` | `201 { ... }` | `400/401/403/404/409/429` | `Idempotency-Key` (409 on payload mismatch) | `v1` |

## 5. Security, Privacy & Resilience Controls

| Risk / NFR | Asset / Trust Boundary / Failure Scenario | Control / Mechanism | Related Data | Verification Method | Evidence | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `<SEC-001>` | Cross-tenant read/write via spoofed client ID | Derive scope strictly from server session/membership on every query & mutation | `<Entities>` | Negative cross-tenant integration tests | `Planned` | `Planned` |
