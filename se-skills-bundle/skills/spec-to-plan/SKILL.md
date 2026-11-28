---
name: spec-to-plan
description: >-
  Convert approved requirements and architectural contracts into independently
  deliverable vertical slices, a Requirements Traceability Matrix (RTM), a
  risk-based Test Plan, and a phased Implementation Checklist. Use after specs
  and architecture are aligned and before writing production code.
---

# Spec to Plan

Translate specifications and architecture into small, vertical, verifiable delivery slices with end-to-end traceability from requirements to test evidence.

## Core Rules

1. **Vertical slices over horizontal layers:** Never plan work as "build all DB models -> build all services -> build all UI". Slice work into thin end-to-end tracer bullets that deliver testable behavior early and expose integration risk immediately.
2. **Trace every contract:** Every `FR` and `NFR` in scope must map cleanly to design artifacts, concrete code/data/API touchpoints, test cases (`TC-xxx`), and planned evidence in an RTM.
3. **Failure scenarios belong in the Test Plan:** Do not only list happy-path tests. Explicitly plan negative authorization, cross-scope access, invalid inputs, duplicate/idempotency, concurrency/race, and external failure/recovery tests where applicable.
4. **Separate work stages honestly:** Keep documentation completion, local implementation, integration/staging verification, operations readiness, and UAT acceptance strictly distinct. Documentation completion never checks off implementation.
5. **Planning does not authorize execution:** If the user asked for a plan only, stop cleanly after producing the plan and checklist. If implementation was already authorized, proceed immediately to Slice 1 using `tdd-implement`.

## Workflow

### Step 1: Inventory Contracts in Scope
- Collect all active `FR`/`NFR` IDs, ADRs, data contracts, API/event contracts, and diagrams impacted by this release or feature.
- Confirm any open blockers or deferred items (`P1`/`P2`) so they are explicitly separated from the current increment (`P0`).

### Step 2: Decompose into Vertical Slices
Follow the slicing heuristics in [vertical-slicing-and-rtm.md](./references/vertical-slicing-and-rtm.md):
- Start with the **walking skeleton / tracer bullet** (simplest end-to-end path proving boundaries, auth, persistence, and test harness).
- Sequence subsequent slices by dependency and risk reduction (tackle highest-risk invariants and external seams early).
- Ensure each slice has:
  - Stable Slice ID (`SLICE-01`, `SLICE-02`, ...)
  - Covered `FR`/`NFR` IDs
  - Exact public seam(s) and files/modules expected to change
  - Clear **Definition of Done** and exact verification command(s)
  - Small enough scope to implement via TDD and review cleanly in one focused diff.

### Step 3: Build the Test Plan & RTM
Using templates in [vertical-slicing-and-rtm.md](./references/vertical-slicing-and-rtm.md):
- Create `TC-xxx` entries mapping preconditions, inputs, expected results, target environment, and test level (unit, integration, contract, browser/E2E, benchmark).
- Leave `Actual Result / Evidence` as `Not run` / `Planned`—never pre-fill passing statuses.
- Build the RTM linking `FR/NFR -> Acceptance -> Design/Diagram -> Component/Data/API -> TC -> Evidence/Stage`.

### Step 4: Produce the Implementation Checklist, Tickets & Persistent `STATE.md`
- Order checklist items by slice dependency.
- For multi-session or team work, export each vertical slice into an assignable ticket (local `tasks/TICKET-xxx.md` or the repository's configured issue tracker) with explicit `Depends On` blocking edges, owned files, and `TC` acceptance links, and initialize a compact `STATE.md` tracker using [vertical-slicing-and-rtm.md](./references/vertical-slicing-and-rtm.md) so later sessions resume without context rot.
- Explicitly flag tasks that require human authorization or external environment setup (provisioning, credentials, production migration, UAT sign-off).
- Route next step to `git-worktree-and-slices` or `tdd-implement` for Slice 1 (or pause for approval if the user asked for planning only).

## Anti-Patterns to Reject
- Horizontal plans ("Slice 1: all models, Slice 2: all services, Slice 3: all UI").
- Deferring authorization and validation to a later "hardening slice".
- Pre-filling `Actual Result` with Pass, or RTM stages with `Local verified`, before anything ran.
- Slices too large to implement via TDD and review as one focused diff.
- Happy-path-only Test Plans with no negative, duplicate, concurrency, or external-failure cases.
- Starting implementation when the user asked for a plan only.
