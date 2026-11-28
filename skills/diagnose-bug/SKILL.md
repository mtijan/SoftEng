---
name: diagnose-bug
description: >-
  Investigate and fix software defects using a strict, evidence-gated debugging
  loop (reproduce, verify contract, isolate root cause, write failing
  regression test, apply minimal fix, verify invariants). Use whenever
  troubleshooting bugs, failing tests, regressions, or unexpected runtime
  behavior.
---

# Diagnose Bug

Replace blind trial-and-error patching with a disciplined, evidence-driven debugging loop. Never edit production code until you have proven the root cause.

## Core Rules

1. **No blind guessing:** Do not edit code on a hunch. Every hypothesis must be falsifiable and verified against logs, traces, state inspection, or a minimal reproduction.
2. **Contract before fix:** Determine whether the failure violates an existing contract (`FR`/`API`/`TC`) or exposes an unspecified edge case. For regressions restoring contract behavior, reuse existing `FR`/`TC` IDs. For new behavior, align the contract first.
3. **Red regression test before fixing:** Capture the bug in an automated failing test before applying the fix (unless the environment strictly prevents automation, in which case record an explicit reproducible verification script).
4. **Fix root causes, not symptoms:** Reject band-aid try/catch blocks, silent fallbacks, or weakened checks that hide the real invariant failure.
5. **3-Strike architectural escalation:** After 3 consecutive root-cause hypotheses or fixes fail (stop earlier if fixing the bug forces brittle workarounds across multiple files), STOP patching. Escalate to `improve-architecture` or `design-architecture` to address the underlying flawed seam or invariant.
6. **Minimal blast radius:** Change only what is needed to fix the root cause and preserve unrelated user changes.

## Gated Debugging Loop

### Gate 1: Reproduce & Capture Evidence
- Collect the exact error message, stack trace, input payload, environment details, git revision, and minimal reproduction steps.
- Run the failing command or scenario yourself to confirm reproduction.
- If the bug cannot be reproduced, gather missing environmental/data facts before proceeding—do not invent a fix for an unconfirmed symptom.

### Gate 2: Classify Against Active Contracts
- Identify which `FR`, `NFR`, `API`, or data invariant is broken.
- Check recent git history (`git log -n 10`, `git diff`) if this is a regression.
- Confirm whether restoring expected behavior requires any contract or migration note.

### Gate 3: Isolate Root Cause
- Form 1–3 concrete hypotheses ordered by likelihood.
- Inspect the smallest code path and runtime data flow needed to falsify each hypothesis.
- Trace backward from the failure point to the exact origin where an invariant, assumption, state transition, or boundary check breaks.
- State the confirmed root cause in one clear sentence backed by file paths and line numbers.

### Gate 4: Lock With a Failing Regression Test
- Write a targeted test reproducing the exact defect through a public seam (and referencing the existing `FR`/`TC` ID where applicable).
- Run the test and confirm it fails with the same root cause.
- **Sweep the whole input class, not just the reported value.** When the bug is a missing or wrong validation, inspect the contract and existing callers to determine valid domain units, then add cases for neighbouring classes: wrong types, `null`/`undefined`, `NaN`/`±Infinity`, illegal signs, zero and fractional values (where units are discrete), exact boundary and boundary+1, and cross-scope identifiers (another tenant's key or ID).
- **Respect domain semantics before tightening boundaries.** Always reject structurally invalid values (`NaN`, `±Infinity`, wrong types, cross-scope misuse). When zero or fractional values are ambiguous under the existing contract, prefer the safer strict rule only if the domain units are clearly discrete/positive and record the assumption as an open decision so callers are not silently broken.

### Gate 5: Apply Minimal Fix & Verify
- Implement the smallest clean root-cause fix.
- Re-run the new regression test and all adjacent tests covering related invariants (authorization, transactions, edge cases).
- Remove any temporary debug logging/instrumentation.
- Report: root cause, files changed, regression test added, exact verification commands/results (environment, runtime version, before/after pass/fail counts), stage status (`Local verified` only; never higher from local runs), and any follow-up risks (such as other call sites sharing the same flawed assumption).
- Name any gate that could not apply and why (for example "no git history: workspace is not a repository", "no `FR`/`TC` contracts exist"). Silently skipping a gate reads as forgetting it.
- For the red-green-refactor mechanics of the fix itself, follow `tdd-implement` (one failing test at a time, minimal green, refactor).
- For non-trivial or recurring defect classes, invoke `compound-learnings` to record a concise prevention rule and regression guardrail so the mistake never repeats.

## Anti-Patterns to Reject
- "I can already see the bug, I will just fix it" — skipping reproduction means the fix may target the wrong cause.
- Wrapping the failure in `try/catch`, adding a blind retry, or loosening an assertion so the symptom disappears.
- Writing the regression test after the fix: a test never seen failing proves nothing about this bug.
- Trying a fourth speculative patch instead of stopping at the 3-strike gate and escalating.
- Declaring "fixed" because the error message changed, without re-running the original reproduction.
- Leaving temporary debug logging or instrumentation in the diff.
