---
name: grill-requirements
description: >-
  Clarify a request by interviewing the user one question at a time, each with a
  recommended default, to resolve unclear goals, edge cases, constraints, and
  tradeoffs before anything is designed or built. Use when a request is vague, a
  new project or large feature starts, or a change conflicts with existing docs.
---

# Grill Requirements

Eliminate hidden misalignment before committing to specifications, architecture, or code. Interview the user one decision at a time until shared understanding is explicit.

## Core Rules

1. **Explore before asking:** Inspect repository code, `README.md`, `GLOSSARY.md`, `docs/`, ADRs, and git status first. Never ask what the repository already answers.
2. **One question at a time:** Ask one focused decision question per turn (at most one coupled pair). Never dump a long questionnaire.
3. **Propose a recommended default:** Put the recommended option first with a one-line engineering rationale.
4. **Stay read-only:** Grilling clarifies intent and decisions; never edit code, migrate schemas, buy services, or deploy.
5. **Distinguish facts from open choices:** Separate verified codebase facts, design baselines, explicit assumptions, targets, and open decisions.
6. **Scale depth to risk:** A small utility needs 2–4 questions; a new system or high-risk workflow gets the full tree.

## Workflow

### Phase 1: Ground in Reality
- Scan existing requirements (`BRD`, `PRD`, `SRS`), `GLOSSARY.md`, ADRs, schemas, and tests.
- Summarize in 3–5 bullets what is established vs missing or contradictory, flagging any conflict with active contracts before assuming replacement.

### Phase 2: Walk the Staged Decision Tree
Work through the 4 clusters in [question-tree-checklist.md](./references/question-tree-checklist.md) (1–2 questions per turn with defaults; skip what the repo answers):
1. **Cluster 1 — Business, Tenancy & MVP Scope (`01_BRD`, `02_PRD`, `GLOSSARY.md`):** Problem, KPIs, single- vs multi-tenant quotas, `P0` vs out-of-scope, and overloaded terms.
2. **Cluster 2 — Actors, Use Cases, Flows & Surface (`02_PRD`–`05_UX`):** Roles & server-side permissions, candidate `UC` goals, entity state lifecycle & failure rules, UI/API surfaces, `i18n`, offline, and accessibility target.
3. **Cluster 3 — Stack, Data, APIs, Auth & Security (`06_Architecture`–`09_Security_Quality`):** Stack constraints, jobs/real-time, data invariants/retention/deletion, external integrations & fallbacks, auth, RLS/tenant isolation, and PII/regulatory rules.
4. **Cluster 4 — NFRs, Testing, Deployment & Session Scope (`10_Test_Plan`–`13_Operations`, `A1`–`A3`):** Concrete NFR targets & test layers, environments (`local`/`staging`/`production`), `minimal` vs `full` docs profile, standards, and session stop boundary.

Resolve any new branch an answer opens before moving on. If the user asks to proceed on defaults, record explicit safe defaults for remaining clusters in the brief.

### Phase 3: Risk Sweep Gate (Before Any Brief)
State a concrete decision/default (or `N/A` with a one-line reason) for each applicable risk:
- Server-enforced tenant / ownership scope
- Personal or sensitive data in inputs, outputs, logs, and exports
- Interface-specific abuse, injection, upload, enumeration, and rate-limit risks
- Scale bounds and sync-vs-async thresholds for bulk or "fast" work
- Retention, expiry, and deletion lifecycle for stored records, links, or tokens

### Phase 4: Agree the Requirements Inventory (New System or Large Feature)
Skip on Fast and Standard Paths. Propose each list for the user to correct, ending each step with one question (details in [question-tree-checklist.md](./references/question-tree-checklist.md)):
1. **Global use cases:** map actors to goals (`UC-001`, ...). Ask once if a contract, tender, course, or template mandates a count or format; otherwise never ask the user for a target number or pad/merge items to hit one.
2. **System-wide NFRs:** baseline security, performance, availability, and accessibility targets inherited by every feature, stated once.
3. **Per use case:** global `FR`s grouped by feature plus any feature-specific `NFR` overriding a system-wide one. With about five use cases or fewer, show them all in one table; with more, batch routine auth/CRUD defaults and discuss only risky or undecided ones individually.
4. **Global review:** show per-feature counts, resolve duplicates, gaps (actor without `UC`, `FR` without `UC`/`BR`), and the `P0` cut.

If the user proceeds on defaults, mark unconfirmed items *assumed*. For exploratory products, mark the inventory `Draft` and revisit it after the first prototype.

### Phase 5: Lock the Decision Brief
Produce a concise **Decision Brief** in the user's language:
- **Goal & Problem Statement**
- **Actors & Scope / Out-of-Scope** (tenancy & surfaces)
- **Resolved Decisions** (with brief rationale)
- **Documentation Profile & Session Scope** (`minimal` vs `full`, standards, authorized stop point)
- **Explicit Safe Assumptions** & **Open Decisions / Blockers**
- **Risk Sweep Results** (one line per Phase 3 item)
- **Requirements Inventory** (from Phase 4: agreed `UC` list, `FR` counts per feature, system-wide vs feature-specific `NFR`s, mandated rules, or `Not agreed yet`)
- **Draft Contract Skeleton (When Proceeding Without a Separate Spec Turn):** Glossary terms, candidate `UC`s, and draft `FR-xxx`/`NFR-xxx` stubs with *assumed* measurable targets and pass/fail criteria before handing off to `domain-and-spec`.
- **Recommended Next Skill:** `domain-and-spec`, `design-architecture`, or `spec-to-plan`.

## Anti-Patterns to Reject
- Choosing libraries or coding while acceptance criteria are vague, or importing assumptions from unrelated projects.
- Asking trivial questions that do not change architecture, contracts, or behavior, or forcing a long interview after `"start now"` on a clear request.
- Treating a Decision Brief as deployment or merge authorization, or skipping draft contracts because no codebase exists yet.
- Listing risk-sweep topics considered instead of the concrete decision/default for each.
- Asking `"How many FRs do you want?"` without an external mandate, restarting `FR-001` per feature, or locking an inventory the user never saw.
