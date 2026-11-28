---
name: exploratory-qa
description: >-
  Run structured exploratory QA against a running application across browser
  UI, HTTP API, CLI, background jobs, and webhooks, plus concrete operational
  checks for accessibility, performance profiling, dependency/CVE audits, and
  observability instrumentation. Use after implementation or before release to
  verify real runtime behavior, reproduce regressions, or produce a read-only
  QA report.
---

# Exploratory QA

Verify the running software as a skeptical user and operator—not just through mocked unit tests. Capture reproducible evidence across every runtime surface and operational quality attribute.

## Core Rules

1. **Report-only by default:** Exploratory QA observes, probes, and reports defects with deterministic reproduction steps. Do not modify production code during QA unless the user explicitly authorized fixing findings.
2. **Probe real surfaces, not mocks:** Exercise the live running artifact (local dev server, CLI binary, API endpoint, worker queue, or webhook receiver). Never substitute reading source code for running the flow.
3. **Every defect must be reproducible:** Record exact command/URL/UI steps, input payload, expected vs actual output, console/server logs, environment, and git commit SHA so `diagnose-bug` can reproduce on the first attempt.
4. **Measure operational quality with tools:** For accessibility, performance profiling, dependency/CVE scanning, and observability checks, record real tool outputs and metrics—never subjective impressions ("looks fast", "seems accessible").
5. **Respect authorization and environment boundaries:** Run destructive, load, or fault probes only against local or explicitly authorized staging targets—never against production data.
6. **Honest stage claims:** Passing local exploratory QA supports `Local verified` only (or `Integration verified` on staging), never `Production technical verified` or `UAT accepted`.

## Workflow

### Step 1: Define QA Scope, Mode & Target Surfaces
- Confirm mode: **Report-only** (default) or **Verify-after-fix** (regression check against previously logged defects).
- Identify active contracts (`FR`/`NFR`/`TC`), environment, git commit SHA, and which surfaces apply: **Browser UI**, **HTTP API**, **CLI**, **Background Jobs**, or **Webhooks**.

### Step 2: Execute Surface Probes
Follow the concrete probe checklists in [surface-qa-playbooks.md](./references/surface-qa-playbooks.md):
- Exercise happy paths, empty/loading/error/boundary states, authz negative paths, duplicate/retry behavior, and unexpected user inputs.
- For Browser UI, drive a real browser/DevTools tool when available in your harness (check responsive viewports, zero console/page errors, network 4xx/5xx, keyboard navigation, and state persistence across reload).

### Step 3: Run Operational Quality Checks (When Applicable)
Consult [operational-quality-playbooks.md](./references/operational-quality-playbooks.md) and execute only the checks proportional to the change:
- **Accessibility:** Keyboard-only flow, focus visibility, ARIA/landmarks, contrast, and automated axe/DevTools audit.
- **Performance Profiling:** API p95/p99 latency under stated workload, CPU/heap profiling for leaks, or frontend LCP/CLS/INP trace.
- **Dependency & CVE Audit:** Lockfile integrity, `npm audit` / `pip-audit` / ecosystem vulnerability scan, and license check.
- **Observability & Instrumentation:** Structured logs (zero PII/secret leaks), correlation IDs, key metrics, and error reporting verification.

### Step 4: Emit Reproducible QA Evidence Report
Deliver a structured report containing:
- Environment, commit SHA, target surfaces tested, and mode (`Report-only` or `Verify-after-fix`)
- Executed probes/commands with actual observed outputs
- Defects ordered by severity (**Blocker**, **Major**, **Minor**) with exact repro steps and linked `FR`/`TC`
- Operational metrics captured (or explicitly marked `Not run` with reason)
- Routing: hand defects to `diagnose-bug` + `tdd-implement` (if fixes are authorized), or record clean evidence in the project's verification log (`14_Verification.md` in the `full` docs profile, `04_Verification.md` in `minimal`).

## Anti-Patterns to Reject
- Editing application code silently while running a report-only QA pass.
- Claiming "UI works" or "API looks good" from reading source files without running the live artifact.
- Logging vague defects ("page broke") without exact steps, payloads, logs, and commit SHA.
- Running load tests, fuzzing, or destructive probes against production without explicit authorization.
- Marking accessibility or performance verified based on visual intuition instead of measured tool output.
