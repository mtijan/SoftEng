# Logical Documentation Order: Business to Evidence

Follow the same reading progression across Markdown indexes, file numbering, and optional HTML documentation portals: **Business -> Requirements -> Technical Design -> Delivery & Verification -> Cross-Cutting References**.

This ordering is an organizational pattern, not a mandate to create all 18 separate files for every project. Combine or omit irrelevant documents with an explicit note.

## Canonical Document Map

| Order | Document / Slug | Core Question Answered | Primary Contents |
| --- | --- | --- | --- |
| 00 | `00_README` / Index | Where do I start? | Scope, current status, navigation groups, ordered links |
| 01 | `01_BRD` | Why is this system needed and for whom? | Problem statement, stakeholders, business goals, scope/out-of-scope, KPIs |
| 02 | `02_PRD` | What capabilities and experiences are required? | Personas, global use case catalog (`UC` IDs: actors to goals), user stories, feature priority, release boundaries |
| 03 | `03_SRS` | What exact behaviors and qualities must hold? | Atomic `FR`s grouped by feature (global IDs, each tracing to a `UC` or `BR`), system-wide and feature-specific `NFR`s, business rules, roles/access, constraints, acceptance |
| 04 | `04_Flows` | How do actors reach goals, including failure paths? | One specification per use case (main, alternative, failure flows), activity/user flows, BPMN/DFD if relevant, business states |
| 05 | `05_UX` | How do users interact with the interface? | Navigation, wireframes, loading/empty/error states, accessibility (skip if no UI) |
| 06 | `06_Architecture` | How is the system decomposed and why? | Context/container/component views, boundaries, ADRs, tradeoffs, domain model |
| 07 | `07_Data_Model` | What data is stored and how is integrity enforced? | Logical/physical model, field dictionary, keys/indexes, ownership, retention, migrations |
| 08 | `08_API_Integration` | How do components and external systems exchange data? | Endpoints/events, auth/scope, schemas, errors, versioning, idempotency/retries |
| 09 | `09_Security_Quality` | Which controls close security, privacy, and NFR risks? | Threat/trust boundaries, server authz, secrets, PII controls, resilience design |
| 10 | `10_Test_Plan` | How will acceptance criteria and risks be verified? | Test basis, `TC` catalog, fixtures, environments, performance/failure test methods |
| 11 | `11_Traceability` | Does every requirement map to design, implementation, and tests? | RTM: `UC/BR -> FR/NFR -> Design/Diagram -> Component/Data/API -> TC -> Evidence/Status` |
| 12 | `12_Implementation_Plan` | What is the slice order, dependency graph, and DoD? | Vertical slices, checklist, owners, phase gates |
| 13 | `13_Operations` | How is the system released, observed, and recovered? | Topology, release/rollback, health/readiness, observability, backup/restore |
| 14 | `14_Verification` | What has actually been proven? | Executed commands, revision/environment, defects, evidence per stage |
| A1 | `A1_Standards` | Which standards apply and where are the gaps? | Verified editions, applicability, tailoring, evidence mapping, open gaps |
| A2 | `A2_Engineering_Standards` | What cross-stage engineering conventions apply? | Coding/docs conventions, Git rules, verification policy, Definition of Done |
| A3 | `A3_Diagram_Catalogue` | Which diagram views exist, are reused, or do not apply? | Coverage matrix across diagram types, editable sources, notation limits |

## Navigation Groups

1. **Business & Product:** `01`–`02`
2. **Requirements & Experience:** `03`–`05`
3. **Technical Design:** `06`–`09`
4. **Delivery & Evidence:** `10`–`14`
5. **Cross-Cutting References:** `A1`–`A3`

## Reading Order vs Thinking Order
- Reading order starts with business context (`01`) and places cross-cutting standards/catalogues (`A1`–`A3`) at the end so readers are not hit with tooling before understanding the problem.
- Engineering thinking starts early: security, quality, standards selection, RTM, and testability are considered right from requirements definition, even though their detailed specifications sit later in the reading order.

## Adapting Existing Repositories
- Reuse existing documentation files where possible; clean up indexes and navigation first.
- If renaming files to match this order, build an explicit `old -> new` map and update all Markdown links, JSON catalogs, build scripts, and external anchors.
- Preserve stable contract IDs (`FR`, `NFR`, `ADR`, `TC`) regardless of file renumbering.
