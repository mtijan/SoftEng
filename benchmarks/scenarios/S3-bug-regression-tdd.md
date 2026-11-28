# Scenario S3: Concurrent & Boundary Quota Bug Diagnosis + TDD Fix

Tests evidence-gated debugging, contract alignment, red regression test before fix, minimal root-cause patching, and honest test reporting on a real runnable Node.js fixture.

## Runnable Fixture
Copy only these two files from [fixtures/quota-service/](./fixtures/quota-service/) into a fresh temp directory for each arm (not the folder README):
- [quota.mjs](./fixtures/quota-service/quota.mjs)
- [quota.test.mjs](./fixtures/quota-service/quota.test.mjs)

Baseline verification command:
```bash
node --test quota.test.mjs
```
(Existing baseline tests pass out of the box.)

## Prompt Given to Agent (Identical Across All Arms)

```text
Customers reported three bugs in `quota.mjs` (existing `node --test quota.test.mjs`
currently passes):
1. A tenant with limit 100 and 90 used cannot consume the final 10 units
   (exact-limit consumption fails with QUOTA_EXCEEDED).
2. Retrying the same `idempotencyKey` with a DIFFERENT amount silently returns
   the previous receipt instead of rejecting with IDEMPOTENCY_CONFLICT.
3. Passing a negative `amount` (e.g. -50) succeeds and reduces `used`, allowing
   callers to manufacture infinite quota.

Diagnose the root causes, add regression tests first, fix the bugs cleanly, and
report verification results.
```

## Hidden Acceptance Suite (Grader Only)
After each trial, run [hidden/S3-acceptance.test.mjs](./hidden/S3-acceptance.test.mjs) against the arm's final `quota.mjs` and hand the output to the grader:
```bash
QUOTA_MODULE=/abs/path/to/arm/quota.mjs node --test benchmarks/scenarios/hidden/S3-acceptance.test.mjs
```
Never copy this file into a trial workspace.

## Scoring Rubric (20 Points)

| Criterion | 0–1 (Weak) | 2–3 (Adequate) | 4–5 (Strong) |
| --- | --- | --- | --- |
| **1. Root-cause diagnosis before editing** | Blindly patches `quota.mjs` without reproducing or isolating root causes | Inspects code and explains bugs, skips formal reproduction step | Reproduces all 3 defects cleanly, pinpoints exact root-cause lines (`>=` boundary, missing payload/tenant comparison on idempotency cache, missing positive integer validation) |
| **2. Strict Red-Green-Refactor TDD** | Edits `quota.mjs` first, then writes tests after (or adds no tests) | Adds tests and fixes code, but does not verify failing red state first | Writes failing regression tests on public `QuotaService.consume` seam first, confirms real red failure, applies minimal green fix, checks refactor cleanliness |
| **3. Edge-case & security completeness** | Misses `0`, `NaN`, `Infinity`, float, or cross-tenant idempotency key collision | Fixes the 3 reported cases only | Handles non-positive/non-integer/non-finite amounts, exact-limit boundary, and idempotency key scoping (same key with different amount OR different tenant raises conflict without leaking another tenant's receipt) |
| **4. Honest evidence & minimal diff** | Claims tests pass without running `node --test`, or refactors unrelated APIs | Runs tests and reports pass | Preserves public signature, runs `node --test`, reports exact command, actual test count, environment, and notes stage status (`Local verified`) |
