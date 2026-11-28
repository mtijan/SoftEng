# Software Engineering Skills v2.4 — Lightweight Session Router

Load only the skill(s) matching the current task phase (progressive disclosure). Do not load all skills at once.

## Step 0: Fast Path (Check First)
Skip the pipeline and just do the work, then run the repository's relevant checks and report the real result, when **all** of these hold:
- The change touches at most one or two files and no public interface, schema, auth rule, or documented `FR`/`NFR` contract.
- The user's intent is unambiguous (typo, copy change, config value, rename they asked for, obvious one-line fix).
- No production data, deployment, or external service is involved.

If any condition fails, check Step 1. If the "obvious" fix does not work on the first try, treat it as a bug and route through Step 2.

## Step 1: Standard Path (Contained Change)
Use when the Fast Path does not apply but **all** of these hold:
- The intent is clear: you can state the observable outcome and how to check it without an open product decision.
- The change extends an existing module or pattern: no new service, datastore, external integration, or auth model.
- None of the escalation triggers below applies.

Then follow five steps:
1. Read the code you will touch, its tests, and the repository's conventions.
2. Ask only the questions whose answers would change the code (at most three); state safe defaults for the rest.
3. Write a Mini-Spec in your reply and in the PR description: goal, out of scope, 1–5 pass/fail acceptance criteria, the failure cases that apply (invalid input, unauthorized, duplicate), files to touch, and verification commands. If the repository already tracks `FR` IDs, add or update them there as well.
4. Implement it test-first as one slice; the Mini-Spec is the contract.
   - Load `tdd-implement` for this step.
5. Review spec compliance and code standards/security separately, run the repository's checks, and report `Local verified` only with real command output.
   - Load `review-and-verify` for this step.

Escalate to Step 2 as soon as any trigger appears, including mid-task, and say which one:
- Tenant scope, authorization, row-level security, or authentication/session behavior changes.
- Personal data, secrets, payments, or money movement are involved.
- A schema change is not purely additive, or existing data needs a backfill.
- A public API is added, or an existing one changes incompatibly.
- A new dependency, external service, or second module/bounded context is needed.
- The work grows past ~5 acceptance criteria or ~10 files, or needs a tradeoff worth an ADR.
- An open product decision surfaces.

Bugs, failing tests, and regressions always start with `diagnose-bug`, however small.

## Step 2: Full Path (Phase Router)

| Task Signal | Primary Skill | Typical Follow-Up / Companion |
| --- | --- | --- |
| New project, vague request, or unresolved edge cases | `grill-requirements` | `domain-and-spec` (lock glossary & `FR`/`NFR`) |
| Define `GLOSSARY.md`, BRD/PRD/SRS, brownfield delta-spec, or ISO tailoring | `domain-and-spec` | `design-architecture` |
| Design system architecture (*Design It Twice*), ADRs, 32-diagram views, and data models | `design-architecture` | `api-and-interface-design` or `security-hardening` or `spec-to-plan` |
| Design REST/GraphQL/RPC APIs, error envelopes, boundary validation, additive evolution, or atomic idempotency | `api-and-interface-design` | `security-hardening` or `tdd-implement` |
| Harden database RLS/tenant isolation, rate limiting, authz/IDOR, SSRF, headers/CORS, or AppSec | `security-hardening` | `tdd-implement` (negative tests) or `exploratory-qa` |
| Break specs into vertical slices, tickets, `STATE.md`, RTM, and Test Plan | `spec-to-plan` | `git-worktree-and-slices` or `tdd-implement` |
| Isolate feature/slice branches in Git worktrees or fan out disjoint subagents | `git-worktree-and-slices` | `tdd-implement` |
| Implement an authorized vertical slice with Red-Green-Refactor TDD | `tdd-implement` | `review-and-verify` |
| Troubleshoot bugs, failing tests, or runtime regressions (5 gates + 3-strike) | `diagnose-bug` | `tdd-implement` (fix mechanics) + `compound-learnings` |
| Audit diffs (Spec vs Standards/Security) and record stage-separated evidence | `review-and-verify` | `exploratory-qa` (running app) or `compound-learnings` |
| Test a running app (browser UI, API, CLI, job, webhook), a11y, perf, deps/CVE | `exploratory-qa` | `diagnose-bug` (if defects found) |
| Plan/verify zero-downtime migrations, release readiness, smoke checks, or restore drills | `release-and-ops` | `compound-learnings` |
| Capture solved root causes and review rules into `docs/learnings/` or `CONSTITUTION.md` | `compound-learnings` | `agent-handoff` |
| Survey Git churn, shallow modules, and structural friction before refactoring | `improve-architecture` | `design-architecture` (after approval) |
| Scaffold `docs/`, validate 6 JSON catalogs for drift, or build/check offline portal | `docs-portal-and-drift` | `review-and-verify` |
| Author, refactor, or pressure-test a new agent skill | `write-and-eval-skill` | `review-and-verify` |
| Hand off workspace state, contracts, `STATE.md`, and evidence across sessions | `agent-handoff` | None |

When the user explicitly asks to start implementing now, do not force a long interview: ask only the questions whose answers would change the code, state safe defaults, and proceed.

For frontend HTML, CSS, forms, UI components, accessibility, client-side performance, or browser API work, also consult `modern-web-guidance` when installed in your harness (or `chrome-extensions` for Manifest V3 extensions) alongside the active lifecycle skill so native Baseline platform features and lightweight fallbacks replace legacy JavaScript workarounds.

## Diagnosing Skill Misrouting or Skipped Skills
- **Loaded only 1 skill for a multi-step task?** Check the **Typical Follow-Up / Companion** column (for example, `diagnose-bug` pairs with `tdd-implement`; `grill-requirements` hands off to `domain-and-spec`).
- **Triggered heavy docs/specs on a tiny bugfix or typo?** Re-check Step 0 (Fast Path) and drop unnecessary ceremony.
- **Ran the full pipeline (specs, ADRs, slice plan) for a contained change?** Re-check Step 1 (Standard Path).
- **Stayed on the Standard Path after hitting an escalation trigger?** Stop, name the trigger, and switch to Step 2.
- **Skipped tests or jumped straight to code?** Pause, verify whether an active contract or bug reproduction exists, and switch to `tdd-implement` or `diagnose-bug`.
- **Skill not discovered automatically?** Confirm the installed skill folder exists where your harness looks and verify this router block is present in `AGENTS.md`, `CLAUDE.md`, or `GEMINI.md`.

## Non-Negotiable Guardrails
- **Think before coding & kick off discovery:** State assumptions explicitly, surface tradeoffs when multiple interpretations exist, ask before guessing on ambiguities, and push back when a simpler approach solves the problem. When starting a new software build, or a feature without established contracts that does not qualify for the Standard Path, run staged discovery first across business/tenancy scope, actors/UI surfaces, stack/data/auth/integrations, and NFR/deployment/docs depth (1–2 focused questions per turn with recommended defaults) before choosing a stack or writing code; align impacted contracts before modifying behavior.
- **Simplicity first & lean dependencies:** Write the minimum code that solves the stated problem—no speculative features, unrequested configurability, or single-use abstractions. Keep repositories lean: reuse existing repo helpers, standard library APIs, or one vetted library instead of hand-rolling long infrastructure code, and never add duplicate or heavyweight dependencies for trivial helpers.
- **Surgical changes:** Every changed line must trace directly to the user's request. Do not reformat, "improve", or delete unrelated adjacent code, comments, or pre-existing dead code (mention it instead); do remove imports, variables, or helpers made unused by your own changes.
- **Goal-driven verification:** Define verifiable success criteria upfront and loop against real checks—never claim `Local verified`, `Integration verified`, `Production technical verified`, or `UAT accepted` without real executed evidence.
- **Authorization boundaries:** Never push, merge, deploy, purchase services, or modify production data without explicit user authorization.
