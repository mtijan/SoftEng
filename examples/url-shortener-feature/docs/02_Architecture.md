# Architecture, Data & API Contracts

## System Context

{{diagram:DIAG-001}}

## ADR-001: Deep Service Seam with Injectable Clock (Design It Twice)

- **Status:** `Accepted` (example baseline)
- **Alternatives Considered:**
  1. **Minimalist Deep Service (`LinkShortenerService`) with injectable `clock`:** Three public methods (`createLink`, `resolveLink`, `revokeLink`) encapsulate URL allowlisting, TTL bounds, tenant-scoped idempotency, and authorization invariants.
  2. **Separate Controller + Validator + Repository Layers:** Adds 4 shallow pass-through files for one cohesive domain boundary without hiding additional complexity.
- **Decision:** Adopt Option 1 (`LinkShortenerService`) so tests exercise real public behavior deterministically without wall-clock sleeps or internal mocks.
- **Revisit Trigger:** Persisting links across multiple app instances (swap internal `Map` behind a storage adapter).

## Data Model (`short_links`)

| Entity | Field | Type | Key / Ref | Required | Ownership / Scope | Classification |
| --- | --- | --- | --- | --- | --- | --- |
| short_links | code | string | PK | true | tenant | Internal |
| short_links | tenantId | string | Logical Ref -> tenants | true | tenant | Internal |
| short_links | targetUrl | string | None | true | tenant | Internal |
| short_links | expiresAt | integer | None | true | tenant | Internal |
| short_links | revokedAt | integer | None | false | tenant | Internal |

## API Contracts

| ID | Method & Path | Auth & Scope | Linked FR | Failure Codes | Idempotency |
| --- | --- | --- | --- | --- | --- |
| API-001 | POST /api/v1/links | Session + TenantScope | FR-001 | 400, 401, 409 | Tenant-scoped `Idempotency-Key` (`409` on payload mismatch) |
| API-002 | DELETE /api/v1/links/:code | Session + Owning TenantScope | FR-002 | 401, 403, 404 | Idempotent repeat revocation |
