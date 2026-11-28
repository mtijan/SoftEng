# Vertical Slicing, RTM & Test Plan Templates

## Vertical Slicing Heuristics

A good vertical slice:
- Cuts through only the layers needed to prove one real user or system capability end-to-end.
- Leaves the repository green, buildable, and releasable (or cleanly gated) when finished.
- Exercises real seams and invariants instead of mocking away the core contract.
- Minimizes work-in-progress so review diffs stay focused and reversible.

Slicing patterns:
1. **Walking Skeleton first:** One thin path validating entry point -> validation -> domain rule -> persistence -> response.
2. **Happy path + core guardrails:** Add authorization and primary invariant enforcement in the same slice as the mutation—never defer security to "a later hardening slice".
3. **Edge & failure slices:** Concurrency/CAS, idempotent replays, external timeout reconciliation, and fallback/degraded modes as dedicated verifiable slices.
4. **Defer non-blocking enhancements:** Keep `P1`/`P2` capabilities out of `P0` slices even if mentioned in high-level diagrams.

## 1. Vertical Slice Plan

| Slice ID | Goal / User Value | Covered FR/NFR | Dependencies | Public Seam & Modules | Required Tests (`TC`) | Definition of Done |
| --- | --- | --- | --- | --- | --- | --- |
| `SLICE-01` | `<Thin end-to-end capability>` | `FR-001` | None | `<API/service/store>` | `TC-001`, `TC-002` | Tests pass locally, zero lint/type errors, RTM updated |

## 2. Test Plan (`TC` Catalog)

| TC ID | Linked FR/NFR/Risk | Level & Environment | Preconditions / Fixtures | Steps / Input | Expected Result | Actual Result / Evidence |
| --- | --- | --- | --- | --- | --- | --- |
| `TC-001` | `FR-001` | Integration (`Local`) | `<Seeded authorized actor>` | `<Valid payload>` | `<State persisted + expected output>` | `Planned` |
| `TC-002` | `FR-001`, `SEC-001` | Integration (`Local`) | `<Actor outside scope>` | `<Spoofed scope ID>` | `403/404`, zero state change, zero data leak | `Planned` |

Rules for performance / NFR tests:
- Specify exact workload, dataset size, hardware/environment, duration, metric unit, and pass threshold before running.

## 3. Requirements Traceability Matrix (RTM)

| FR/NFR ID | Use Case / Business Rule / Priority | Acceptance Summary | Design / ADR / Diagram | Component / Data / API | Test IDs (`TC`) | Evidence Location | Stage Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `FR-001` | `UC-001` / `P0` | `<Testable rule>` | `ADR-001`, `DIAG-003` | `service`, `entity`, `API-001` | `TC-001`, `TC-002` | `TBD` | `Planned` |

Allowed Stage Status values (never conflate):
- `Planned`
- `Local verified`
- `Integration verified`
- `Production technical verified`
- `UAT accepted`
- `Not applicable` (with explicit reason)

## 4. Phased Implementation Checklist

| Item ID | Stage | Task | Dependency | Verification Needed | Status | Actual Evidence |
| --- | --- | --- | --- | --- | --- | --- |
| `CHK-01` | `Docs` | Lock `FR-001`, `API-001`, `DIAG-003` | None | Link & catalog check | `Planned` | `TBD` |
| `CHK-02` | `Local` | Implement `SLICE-01` via TDD | `CHK-01` | Unit + integration suite | `Planned` | `TBD` |
| `CHK-03` | `Ops` | Verify health/releaseId & backup/restore plan | `CHK-02` | Smoke + restore drill | `Planned` | `TBD` |
| `CHK-04` | `UAT` | Execute business acceptance scenarios | `CHK-03` | Stakeholder sign-off record | `Planned` | `TBD` |

## 5. Slice-to-Ticket Template (`tasks/TICKET-XXX.md` or Issue Tracker)

Use when handing slices to teammates, subagents, or external trackers (GitHub Issues, Linear, Jira). Store repo tracker preferences once in `tasks/README.md` or `AGENTS.md`.

```markdown
# TICKET-XXX: <SLICE-ID> — <Short Goal>

- **Status:** `Todo | In Progress | In Review | Done`
- **Owner / Assignee:** `<Human or Agent>`
- **Depends On (Blocking):** `<TICKET-YYY or None>`
- **Covered Contracts:** `<FR-xxx, API-xxx, ADR-xxx>`
- **Owned Files:** `<Explicit paths/modules>`

## Acceptance & Test Cases
- [ ] `TC-001`: `<Observable behavior>`
- [ ] `TC-002`: `<Negative / failure path>`

## Verification Command & Evidence
- Command: `<exact test/check command>`
- Evidence: `<path or commit SHA once verified>`
```

## 6. Persistent Session State (`STATE.md` — Anti-Context-Rot)

Keep `STATE.md` under ~35 lines at the workspace or feature root so long multi-session runs resume cleanly without re-reading chat history.

```markdown
# Execution State

- **Active Increment / Branch:** `<feature/slug>`
- **Locked Contracts:** `<docs/01_Spec.md, docs/02_Architecture.md>`
- **Current Slice / Ticket:** `<SLICE-01 / TICKET-001>`
- **Completed Slices (Local verified):** `<List with commit SHA, or None>`
- **Last Executed Check:** `<command -> PASS/FAIL + timestamp>`
- **Open Blockers / Decisions:** `<None or concrete item>`
- **Next Concrete Action:** `<Single next step + skill to load>`
```
