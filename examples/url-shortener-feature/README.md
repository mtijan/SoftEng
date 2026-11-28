# End-to-End Example: Tenant-Scoped Expiring Link Shortener

This runnable example demonstrates one complete vertical feature built through **Software Engineering Skills v2.3**—from specification and architecture down to TDD implementation, assignable ticket, persistent `STATE.md`, catalog drift validation, and verified offline HTML/SVG portal output.

## Lifecycle Map

| Stage | Skill | Artifact in This Example |
| --- | --- | --- |
| 1. Spec & Glossary | `domain-and-spec` | [docs/01_Spec.md](./docs/01_Spec.md) |
| 2. Architecture, ADR & Contracts | `design-architecture` | [docs/02_Architecture.md](./docs/02_Architecture.md), [docs/diagrams/context.mmd](./docs/diagrams/context.mmd) |
| 3. Vertical Slice, RTM, Ticket & State | `spec-to-plan` | [docs/03_Plan_RTM.md](./docs/03_Plan_RTM.md), [tasks/TICKET-001.md](./tasks/TICKET-001.md), [STATE.md](./STATE.md) |
| 4. Red-Green-Refactor Implementation | `tdd-implement` | [src/shortener.mjs](./src/shortener.mjs), [test/shortener.test.mjs](./test/shortener.test.mjs) |
| 5. Review, QA & Verification Evidence | `review-and-verify`, `exploratory-qa` | [docs/04_Verification.md](./docs/04_Verification.md), [docs/evidence/test-run.txt](./docs/evidence/test-run.txt) |
| 6. Drift Check & Offline Portal | `docs-portal-and-drift` | [docs/catalogs/document-order.json](./docs/catalogs/document-order.json) |

## Run Every Verification Step Locally

From the repository root:

```bash
# 1. Run TDD unit & negative security tests
node --test examples/url-shortener-feature/test/shortener.test.mjs

# 2. Validate 6 JSON catalogs, TC tables, evidence files, links, and SVG hygiene
node skills/docs-portal-and-drift/scripts/validate-catalogs.mjs --docs examples/url-shortener-feature/docs --strict

# 3. Build and verify the offline zero-CDN HTML/SVG portal in a temp folder
node skills/docs-portal-and-drift/scripts/build-portal.mjs --docs examples/url-shortener-feature/docs --out tmp/example-portal
node skills/docs-portal-and-drift/scripts/check-portal.mjs --portal tmp/example-portal --strict
```
