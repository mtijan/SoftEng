# Specification and Glossary Templates

Copy only the sections needed for the current scope. Never fill unknown commercial, capacity, or compliance fields with fabricated numbers; mark them `TBD` with an owner or decision trigger.

## 1. Ubiquitous Language (`GLOSSARY.md`)

| Term | Canonical Definition | Bounded Context | Avoid / Confused With | Invariant / Notes |
| --- | --- | --- | --- | --- |
| `<Term>` | Precise single-sentence meaning | `<Domain/Module>` | `<Ambiguous synonym>` | Key rule or ownership constraint |

## 2. Document Metadata Header

```markdown
- **Document ID:** `<DOC-ID>`
- **Version / Revision:** `<v0.1 | git-sha>`
- **Status:** `Draft | Baseline for Review | Approved`
- **Owner / Reviewer Role:** `<Role>`
- **Last Updated:** `<YYYY-MM-DD>`
- **Scope:** `<System / Module / Increment>`
```

## 3. Feature / Product Brief (Compact Mode)

```markdown
## Problem & Outcome
- Problem:
- Target actors:
- Success metric:

## Scope & Non-Goals
- In scope:
- Out of scope (explicitly excluded):

## Constraints & Open Decisions
- Technical / operational constraints:
- Explicit assumptions (safe to revise):
- Open decisions requiring user input:
```

## 4. Use Case Catalog (`UC`), Global Map

One list for the whole system (or one per large bounded context) so every actor's goals are visible together. Draw the matching Use Case diagram with `design-architecture`.

| UC ID | Use Case (Verb + Goal) | Primary Actor | Supporting Actors / Systems | Feature / Module | Priority | Linked FR |
| --- | --- | --- | --- | --- | --- | --- |
| `UC-001` | `<Submit order>` | `<Customer>` | `<Payment provider>` | `<Ordering>` | `P0` | `FR-001`, `FR-002` |

## 5. Use Case Specification (One per `UC`)

```markdown
### UC-001: <Verb + Goal>
- **Primary actor:** <who starts it>
- **Supporting actors / systems:** <who or what else takes part>
- **Trigger:** <event that starts it>
- **Preconditions:** <what must already be true>
- **Main flow:**
  1. <actor step>
  2. <system response>
- **Alternative flows:** <valid variations, each with the step it branches from>
- **Failure flows:** <unauthorized, invalid input, duplicate, external failure, and what the actor sees>
- **Postconditions:** <state on success> / <guarantee on failure>
- **Business rules:** <BR-xxx>
- **Linked requirements:** <FR-xxx, NFR-xxx>
```

## 6. Functional Requirements (`FR`), Grouped by Feature

```markdown
### Feature: <Ordering>
```

| ID | Requirement | Use Case / Business Rule | Priority | Acceptance Criteria (Verifiable) | Risks / Dependencies | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `FR-001` | Authorized actor can `<observable behavior>` | `UC-001` | `P0` | Given `<precondition>`, when `<action>`, then `<observable result>`; unauthorized actor receives `<denial>` with zero data leakage | `<Dependency / risk>` | `Planned` |

Rules:
- One atomic behavior per `FR`.
- Number `FR`s once across the whole system. A feature heading groups them; it never restarts the numbering.
- Every `FR` cites the `UC` or `BR` it comes from. An `FR` with neither is scope creep or a missing use case.
- One `FR` may map to multiple test cases (`TC`); avoid forcing a 1:1 ratio.
- Express acceptance with testable conditions (Given/When/Then or explicit input -> output rules).

## 7. Non-Functional Requirements (`NFR`)

### System-Wide (every feature inherits these)

| ID | Quality Characteristic | Metric & Unit | Target | Workload / Conditions | Verification Method | Evidence | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `NFR-001` | Performance / Latency | p95 response time (`ms`) | `<Target>` | `<Concurrency, dataset size, hardware>` | `<Benchmark script / tool>` | `None yet` | `Planned` |

### Feature-Specific (only where a feature differs)

| ID | Feature | Overrides / Adds To | Quality Characteristic | Metric & Unit | Target | Workload / Conditions | Verification Method | Evidence | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `NFR-010` | `<Reporting>` | Overrides `NFR-001` for this feature | Performance / Latency | Report generation time (`s`) | `<Target>` | `<Largest expected report>` | `<Benchmark script / tool>` | `None yet` | `Planned` |

Rules:
- State a system-wide `NFR` once. Do not copy it into each feature.
- Add a feature-specific `NFR` only when a feature needs a different or additional target, and name the system-wide `NFR` it overrides or adds to.
- A feature-specific `NFR` that loosens a system-wide one needs an explicit, recorded decision.

## 8. Standards Tailoring & Gap Table

| Standard & Verified Edition | Classification | Selected Scope | Mapped Artifacts | Evidence | Known Gaps | Review Trigger |
| --- | --- | --- | --- | --- | --- | --- |
| `<ISO/IEC ... :YYYY>` | `Mandatory \| Org Baseline \| Selected Reference \| N/A` | `<Topics applied>` | `<Docs/tests>` | `<Links or Planned>` | `<Explicit gap>` | `<When to revisit>` |

## 9. Brownfield Delta-Spec (`propose -> apply -> archive`)

Use on existing/legacy repositories that do not maintain a full 18-document baseline yet. Keep the delta under one page; archive it into living docs after merge.

```markdown
# DELTA-XXX: <Concise Change Title>

- **Status:** `Proposed | Applying | Archived`
- **Impacted Modules / Files:** `<paths>`
- **Linked Contract IDs:** `<FR-xxx / Existing behavior>`

## Added Behavior
- `<New observable behavior + verifiable acceptance>`

## Modified Behavior
- **Before:** `<Current verified behavior in code>`
- **After:** `<Target behavior + migration/compatibility note>`

## Removed / Deprecated Behavior
- `<Removed path or deprecation timeline, or None>`

## Invariants Preserved
- `<Existing authz, data, API, or performance guarantees that must not regress>`
```
