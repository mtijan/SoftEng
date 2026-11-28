# Vertical Slices, Test Plan & RTM

## Vertical Slices

| Slice ID | Goal | Covered FR/NFR | Public Seam | Test Cases | Status |
| --- | --- | --- | --- | --- | --- |
| SLICE-01 | Create, resolve, expire, idempotency conflict, and owner-scoped revocation | FR-001, FR-002, NFR-001 | `LinkShortenerService` (`createLink`, `resolveLink`, `revokeLink`) | TC-001, TC-002, TC-003, TC-004, TC-005 | Local verified |

## Test Plan

| TC ID | Linked FR/NFR | Level | Expected Result | Status |
| --- | --- | --- | --- | --- |
| TC-001 | FR-001 | Unit (`Local`) | Authorized tenant creates and resolves active link | Local verified |
| TC-002 | FR-001 | Unit (`Local`) | Expired link throws `LINK_EXPIRED` | Local verified |
| TC-003 | FR-001, NFR-001 | Unit (`Local`) | `javascript:` URL and `ttlSeconds=0` rejected | Local verified |
| TC-004 | FR-002, NFR-001 | Unit (`Local`) | Cross-tenant revoke throws `FORBIDDEN` with zero state change; owner revoke blocks resolve | Local verified |
| TC-005 | FR-001 | Unit (`Local`) | Identical replay succeeds; mismatched payload throws `IDEMPOTENCY_CONFLICT` | Local verified |

## Requirements Traceability Matrix (RTM)

| FR/NFR | Priority | Design / Diagram | API / Data | Test Cases | Evidence | Stage Status |
| --- | --- | --- | --- | --- | --- | --- |
| FR-001 | P0 | ADR-001, DIAG-001 | API-001, short_links | TC-001, TC-002, TC-003, TC-005 | `evidence/test-run.txt` | Local verified |
| FR-002 | P0 | ADR-001, DIAG-001 | API-002, short_links | TC-004 | `evidence/test-run.txt` | Local verified |
| NFR-001 | P0 | ADR-001 | API-001, API-002 | TC-003, TC-004 | `evidence/test-run.txt` | Local verified |
