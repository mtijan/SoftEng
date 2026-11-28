# Two-Axis Review Checklists & Verification Matrix

## Axis 1: Spec & Contract Compliance Checklist
- [ ] Every impacted `FR` / `NFR` acceptance criterion is satisfied end-to-end.
- [ ] Rejected/unauthorized/invalid/duplicate/timeout paths match the documented contract.
- [ ] API paths, payloads, status codes, event shapes, and database field names match active dictionaries and `GLOSSARY.md`.
- [ ] Backward compatibility or explicit deprecation/migration notes exist for breaking changes.
- [ ] No unrequested `P1`/`P2` scope creep was smuggled into a `P0` change.
- [ ] Affected RTM entries, catalogs, diagrams, and checklists are synchronized.

## Axis 2: Codebase Standards, Architecture & Security Checklist
- [ ] Module interfaces remain deep and cohesive (no unnecessary pass-through wrappers or leaky abstractions).
- [ ] Production files and functions stay bounded in size and responsibility (soft review threshold: UI components ~300 lines, service/domain modules ~500 lines, functions ~60 lines; multi-responsibility files beyond these flagged unless a valid exception such as generated files, schemas/types, tests, or a cohesive engine).
- [ ] Implementation avoids code and dependency bloat: reuses existing repo helpers, standard library, or one vetted library for non-trivial infrastructure; introduces no duplicate/bloated packages for trivial helpers and leaves no dead code behind.
- [ ] Code adheres to existing repository style, lint, typing, and error-handling conventions.
- [ ] Server-side authorization and scope checks guard every query, mutation, lookup, and aggregation (client-supplied tenant/owner IDs are never trusted as authorization).
- [ ] Inputs are validated and bounded; secrets and PII are excluded from logs, URL query params, and error messages.
- [ ] Multi-step mutations handle transactions, CAS/optimistic locking, idempotency, or reconciliation as required.
- [ ] Tests cover public seams, failure paths, and regression risks without mocking away core invariants.
- [ ] Unrelated user changes in the workspace remain untouched.

## Proportional Verification Matrix

| What Changed | Verification Typically Required |
| --- | --- |
| Docs / Markdown editorial only | Accuracy, broken links/anchors, ID consistency, doc build if present |
| Diagrams / visual models | Syntax/render, cardinality/state accuracy, contract naming alignment |
| Offline HTML docs portal | Page/asset integrity, responsive viewports, keyboard/filter/print, offline & no-JS readability |
| Domain / business logic | Unit & integration tests covering acceptance criteria and real boundary failures |
| Auth / access control | Positive + negative tests, privilege escalation, cross-scope/cross-tenant leakage tests |
| Transactions / payments / quotas | Duplicate submission, out-of-order replay, race/concurrency, rollback/reconciliation tests |
| Schema / migrations | Backward compatibility, migration dry run, invariant counts, backup/restore verification |
| External provider integrations | Contract tests and real sandbox/integration checks when available |
| Release / ops config | Artifact/revision ID (`releaseId`), health/readiness smoke check, rollback vs DB restore clarity |
| Business acceptance | Stakeholder UAT scenarios and explicit sign-off record |

## Evidence Record Format

```markdown
- **Scope / Impacted IDs:** `<FR-xxx, TC-xxx, ADR-xxx>`
- **Environment:** `<OS, runtime version, local/staging/prod>`
- **Timestamp:** `<YYYY-MM-DD HH:MM TZ>`
- **Git Revision / Fingerprint:** `<commit-sha + clean/dirty>`
- **Commands & Actual Results:**
  1. `<command>` -> `<exit code, pass/fail summary>`
- **Not Run / Blocked:** `<what was skipped or blocked, and why>`
- **Stage Status:**
  - Design baseline: `<Status>`
  - Local verified: `<Status>`
  - Integration verified (integration or staging env): `<Status or N/A>`
  - Production technical verified: `<Status or N/A>`
  - UAT accepted: `<Status or N/A>`
```

Claim rules:
- Build, lint, or diagram rendering success never proves runtime behavior, production capacity, UAT acceptance, or ISO compliance.
- If source code or tested diagrams change after a test run, re-evaluate impact and re-run affected tests before claiming `Local verified`.
