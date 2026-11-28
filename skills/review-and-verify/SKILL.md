---
name: review-and-verify
description: >-
  Audit code and documentation changes across two independent axes (Spec and
  Contract Compliance vs Codebase Standards, Architecture, and Security), run
  proportional verification commands, and record honest stage-separated
  evidence. Use before merging, completing a slice, or certifying local work.
---

# Review and Verify

Evaluate changes rigorously without confirmation bias, and separate real executed proof from design intent or historical snapshots.

## Core Rules

1. **Two independent review axes:** Always evaluate **Axis 1 (Spec & Contract Compliance)** and **Axis 2 (Standards, Architecture & Security)** separately so style nits never mask contract violations, and spec checks never excuse unsafe code. When subagents are available, run the two axes in separate contexts to prevent bias.
2. **Proportional verification:** Run checks that match what actually changed. Do not skip high-risk tests, and do not re-run irrelevant heavy suites when only agent docs or comments changed.
3. **Strict evidence separation:** Never conflate `Planned`, `Local verified`, `Integration verified`, `Production technical verified`, and `UAT accepted`.
4. **Never fake or recycle evidence:** Record exact commands, actual exit/pass counts, timestamp, environment, and git revision. Historical test numbers are never proof for a new checkout. `Blocked` or `Not run` is never `Pass`.
5. **Respect authorization boundaries:** Review is read-only unless fixes were explicitly requested. Never commit, push, merge, deploy, or bypass rejected permissions.

## Workflow

### Step 1: Scope the Diff & Active Contracts
- Inspect `git status` and `git diff` (or the target file set).
- Identify impacted `FR`/`NFR` IDs, ADRs, API/data contracts, diagrams, and RTM entries.

### Step 2: Run Two-Axis Review
Use the detailed checklists in [two-axis-review-and-evidence.md](./references/two-axis-review-and-evidence.md):

- **Axis 1 — Spec & Contract Compliance**
  - Does every requirement and acceptance criterion hold, including edge cases and failure paths? Without a formal spec, check against the Mini-Spec.
  - Are entity names, API schemas, status codes, error behaviors, and `GLOSSARY.md` terms synchronized?
  - Is there undocumented scope creep or silent contract drift?
  - Did a Standard Path change cross an escalation trigger (authorization or tenant scope, personal data or secrets, a non-additive schema change, a new or broken public API) without escalating? Flag it as **Major**.
  - Are affected docs, RTM rows, and checklists updated?

- **Axis 2 — Codebase Standards, Architecture & Security**
  - Does the change match repository conventions, typing, error handling, and clean module boundaries?
  - Are production files and functions kept maintainable in size and cohesion (flagging multi-responsibility files beyond ~300 lines for UI components or ~500 lines for service/domain modules, or deeply nested functions > ~60 lines, as Minor/Major maintainability smells, while allowing valid exceptions like generated code, schemas/types, test suites, or cohesive engines—and never demanding splits that create shallow wrappers)?
  - Is the implementation lean and idiomatic—reusing existing repo helpers, standard library APIs, or vetted libraries instead of verbose hand-rolled boilerplate, while avoiding duplicate or bloated new dependencies?
  - Are authorization and tenant/user scope enforced strictly on the server for every read/write/query?
  - Are inputs validated, secrets protected, logs free of PII/tokens, and concurrency/idempotency/retry invariants safe?
  - Do tests verify real behavior on public seams rather than brittle implementation mocks?

Classify every finding by severity: **Blocker (must fix)**, **Major (high risk)**, **Minor (maintainability)**, or **Note (observation)**.

### Step 3: Execute Proportional Verification
Consult the verification matrix in [two-axis-review-and-evidence.md](./references/two-axis-review-and-evidence.md) and execute actual repository checks (lint, type-check, unit/integration/negative security tests, catalog/link checks, or browser tests as relevant).
- If a check is blocked by missing environment/tools/permissions, report the exact blocker truthfully and continue non-dependent checks without bypassing controls.

### Step 4: Emit the Evidence Summary
Output a concise verification report containing:
- Findings grouped by Axis 1 and Axis 2 with file/line references
- Exact commands run, environment, timestamp, git revision, and actual results
- Checks intentionally not run or blocked (with reasons)
- Updated stage status (`Planned` / `Local verified` / `Integration verified` / `Production technical verified` / `UAT accepted`)
- Verdict: **Ready**, **Needs Fixes**, or **Blocked**.
- When changes affect a running UI, API, CLI, job, or webhook and runtime exploratory checks have not yet run, recommend `exploratory-qa` as the follow-up verification pass.
- When changes touch multi-tenant database isolation/RLS, authentication, rate limiting, external egress/SSRF, or sensitive PII/secrets, apply `security-hardening` for a focused control and negative-test check.
- When changes add or alter public REST/GraphQL/RPC endpoints, error envelopes, pagination, third-party response parsing, or idempotency keys, cross-check against `api-and-interface-design`.
- When changes touch web HTML, CSS, forms, overlays, client-side browser APIs, or MV3 extensions, cross-check native Baseline primitives and fallback safety against `modern-web-guidance` (or `chrome-extensions`) when installed in the harness.

## Anti-Patterns to Reject
- "Tests pass, so the spec is satisfied" — that merges the two axes; check acceptance criteria and failure paths explicitly.
- Reporting a check as passed that was not run in this session, or reusing counts from an earlier run.
- Downgrading a security or contract finding to Minor so the verdict can be **Ready**.
- Burying one Blocker under twenty style nits.
- Editing code during a review that only asked for findings.
- Accepting bloated hand-rolled infrastructure or duplicate dependencies without flagging a simpler standard-library or vetted-library alternative.
- Running every heavy suite for a README edit, or skipping negative auth tests for an auth change.
