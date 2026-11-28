---
name: tdd-implement
description: >-
  Implement authorized slices using strict Red-Green-Refactor Test-Driven
  Development on public module seams while keeping contracts, invariants, and
  minimal diffs aligned. Use when implementing new features, vertical slices,
  or behavioral changes after specifications and plans are ready.
---

# TDD Implement

Build production code one verified behavioral step at a time using strict **Red -> Green -> Refactor** discipline on clean public seams.

## Core Rules

1. **Contracts before code:** Read the impacted `FR`/`NFR`, ADR, data/API contract, and slice plan first. If the requested behavior changes an active contract, update the contract before editing application code. For a contained change on the router's Standard Path with no formal contract, the Mini-Spec's acceptance criteria are the contract; do not stop to author a full spec.
2. **Preserve existing work (surgical diffs):** Check `git status` and `git diff` first. Keep unrelated user edits untouched. Do not refactor unrelated code or rename existing public functions, classes, or files unless explicitly asked. Refactor-step renames are limited to code this slice introduced or already had to touch, and must not change a public interface. Remove imports, variables, or helpers made unused by your own changes, while mentioning—never silently deleting—pre-existing unrelated dead code.
3. **Test through public seams:** Test observable behavior at module, service, or API boundaries—not private helpers or brittle internal call-order mocks. Only mock truly external I/O boundaries when unavoidable.
4. **One failing test at a time:** Never write an entire feature file and then backfill tests that merely mirror the implementation.
5. **Enforce invariants inside the slice:** Implement server-side authorization, input validation, error handling, and idempotency/concurrency guards alongside the core behavior—never deferred to "later".
6. **Verify with real repo commands:** Discover actual test, type-check, lint, and build commands from the repository (`package.json`, `pyproject.toml`, `Makefile`, etc.). Never claim success without running them.
7. **Reuse before writing custom utilities (keep diffs lean):** Before writing non-trivial helper or infrastructure code, inspect existing repo modules, the runtime standard library, and already-installed packages in the manifest. Prefer an existing or single vetted library over long hand-rolled code (parsing, schema validation, crypto/auth, date/timezone math, HTTP retries, rate limiting), while rejecting duplicate or bloated packages for trivial helpers (`~<= 20` lines). For web UI, CSS, forms, or browser API work, consult `modern-web-guidance` when installed in the harness (or `chrome-extensions` for MV3 extensions) so native Baseline HTML/CSS/Browser APIs and lightweight fallbacks replace legacy JavaScript workarounds or unnecessary UI packages.
8. **Balanced file and function size (soft guardrail):** Keep production files focused on one cohesive responsibility—typically ~100–250 lines for UI components and ~150–350 lines for service/domain modules, with functions ~<= 60 lines and low nesting. Treat ~300 lines (UI) or ~500 lines (service/domain) as a split review signal when multiple responsibilities accumulate, without fragmenting a cohesive module into shallow pass-through wrappers (generated code, schemas/types, tests, and cohesive low-level engines are valid exceptions).

## Workflow

### Step 1: Lock the Seam & Test Strategy
Before writing any code:
- Identify the slice ID, covered `FR`/`TC` IDs (or the Mini-Spec acceptance criteria), and exact public boundary (function, service method, route handler, CLI command, or UI interaction) to test.
- List the ordered micro-behaviors to drive via TDD:
  1. Primary happy path
  2. Validation & boundary cases
  3. Authorization / cross-scope negative cases
  4. Failure, duplicate, retry, or concurrency cases (where relevant)

### Step 2: Execute the Red-Green-Refactor Loop
Repeat for each micro-behavior:
1. **Red:** Write one focused test describing the expected observable behavior. Run the test runner and confirm it fails **for the expected reason** (missing behavior or wrong result—not a broken import or syntax typo).
2. **Green:** Write the **minimum clean, idiomatic code** needed to make that test (and all prior tests) pass—reusing existing helpers, standard library APIs, or installed/vetted libraries instead of verbose boilerplate or speculative abstractions.
3. **Refactor:** Once green, remove duplication and redundant wrapper code, simplify verbose logic, clarify domain naming against `GLOSSARY.md`, and keep module interfaces deep and lean. Re-run tests to verify nothing regressed.

### Step 3: Slice Completion & Sync
- Run the relevant repository quality checks (targeted tests, full affected suite, type-check, lint, build).
- Update the slice status, RTM (`Local verified` with exact command/evidence only—never mark `Staging`, `Production`, or `UAT` verified), and implementation checklist.
- Summarize what changed, commands executed with actual outputs, and any remaining limitations or untested environments.
- Hand off to `review-and-verify` for independent two-axis verification.

## Anti-Patterns to Reject
- Writing tests that assert implementation wording or mock away the logic under test.
- Batch-generating 500 lines of untested code before running a single test, or dumping mixed UI, validation, DB, and business logic into one oversized God file (> ~500 lines).
- Hand-rolling long custom implementations (parsers, schema validators, date/timezone logic, crypto/JWT, HTTP retry/rate-limit plumbing) when the standard library, an existing repo helper, or one vetted library already handles it cleanly.
- Installing a heavyweight dependency for a trivial few-line helper, or introducing a second library that duplicates one already in the repository manifest.
- Silently weakening an assertion or skipping a failing test to force green.
- Leaving `console.log`, temporary fixtures, or dead fallback code behind.
