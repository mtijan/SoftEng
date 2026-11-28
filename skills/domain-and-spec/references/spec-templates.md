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

## 4. Functional Requirements (`FR`) Table

| ID | Requirement | Rationale / Source | Priority | Acceptance Criteria (Verifiable) | Risks / Dependencies | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `FR-001` | Authorized actor can `<observable behavior>` | `<Business goal / user need>` | `P0` | Given `<precondition>`, when `<action>`, then `<observable result>`; unauthorized actor receives `<denial>` with zero data leakage | `<Dependency / risk>` | `Planned` |

Rules:
- One atomic behavior per `FR`.
- One `FR` may map to multiple test cases (`TC`); avoid forcing a 1:1 ratio.
- Express acceptance with testable conditions (Given/When/Then or explicit input -> output rules).

## 5. Non-Functional Requirements (`NFR`) Table

| ID | Quality Characteristic | Metric & Unit | Target | Workload / Conditions | Verification Method | Evidence | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `NFR-001` | Performance / Latency | p95 response time (`ms`) | `<Target>` | `<Concurrency, dataset size, hardware>` | `<Benchmark script / tool>` | `None yet` | `Planned` |

## 6. Standards Tailoring & Gap Table

| Standard & Verified Edition | Classification | Selected Scope | Mapped Artifacts | Evidence | Known Gaps | Review Trigger |
| --- | --- | --- | --- | --- | --- | --- |
| `<ISO/IEC ... :YYYY>` | `Mandatory \| Org Baseline \| Selected Reference \| N/A` | `<Topics applied>` | `<Docs/tests>` | `<Links or Planned>` | `<Explicit gap>` | `<When to revisit>` |

## 7. Brownfield Delta-Spec (`propose -> apply -> archive`)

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
