# Specification & Ubiquitous Language

## Glossary

| Term | Canonical Definition | Bounded Context | Avoid / Confused With | Invariant |
| --- | --- | --- | --- | --- |
| ShortLink | Expiring redirect record owned by one tenant | Link Service | Raw URL | Only `http:`/`https:` targets; immutable target once created |
| TenantScope | Server-resolved tenant identifier derived from auth context | Auth / Access | Client-supplied `tenantId` | Revocation always verifies `record.tenantId === tenantId` |

## Functional Requirements

| ID | Requirement | Priority | Acceptance Criteria | Status |
| --- | --- | --- | --- | --- |
| FR-001 | Authorized tenant creates an expiring ShortLink (`http:`/`https:` only, positive integer TTL, idempotent replay) and resolves it before expiry | P0 | Valid create+resolve succeeds; expired returns `LINK_EXPIRED`; unsafe scheme or invalid TTL rejected; mismatched idempotency key raises `IDEMPOTENCY_CONFLICT` | Local verified |
| FR-002 | Only the owning tenant can revoke an existing ShortLink | P0 | Owner revocation prevents future resolution; cross-tenant revocation raises `FORBIDDEN` with zero state change | Local verified |

## Non-Functional Requirements

| ID | Characteristic | Metric & Unit | Target | Workload / Conditions | Method | Status |
| --- | --- | --- | --- | --- | --- | --- |
| NFR-001 | Security | Unsafe scheme & cross-tenant rejection rate (`%`) | `100%` | Automated local unit suite (`TC-003`, `TC-004`) | `node --test` | Local verified |
