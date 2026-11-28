# TICKET-001: SLICE-01 — Tenant-Scoped Expiring Link Shortener

- **Status:** `Done`
- **Owner / Assignee:** `Example Reference`
- **Depends On (Blocking):** `None`
- **Covered Contracts:** `FR-001`, `FR-002`, `API-001`, `API-002`, `ADR-001`
- **Owned Files:** `src/shortener.mjs`, `test/shortener.test.mjs`

## Acceptance & Test Cases
- [x] `TC-001`: Authorized tenant creates short link and resolves active link before expiry
- [x] `TC-002`: Expired link returns `LINK_EXPIRED` on resolution
- [x] `TC-003`: Unsafe URL schemes (`javascript:`, `data:`) and invalid TTLs are rejected
- [x] `TC-004`: Cross-tenant revocation is denied (`FORBIDDEN`) with zero state change
- [x] `TC-005`: Replaying an `idempotencyKey` with a different target URL raises `IDEMPOTENCY_CONFLICT`

## Verification Command & Evidence
- Command: `node --test examples/url-shortener-feature/test/shortener.test.mjs`
- Evidence: [../docs/evidence/test-run.txt](../docs/evidence/test-run.txt)
