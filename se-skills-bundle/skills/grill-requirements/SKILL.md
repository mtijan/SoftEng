---
name: grill-requirements
description: >-
  Clarify a request by interviewing the user one question at a time, each with a
  recommended default, to resolve unclear goals, edge cases, constraints, and
  tradeoffs before anything is designed or built. Use when a request is vague, a
  new project or large feature starts, or a change conflicts with existing docs.
---

# Grill Requirements

Eliminate hidden misalignment before committing to specifications, architecture, or code. Interview the user relentlessly but respectfully, walking down each branch of the decision tree until shared understanding is explicit.

## Core Rules

1. **Explore before asking:** Inspect existing repository code, `README.md`, `GLOSSARY.md`, `docs/`, ADRs, and git status first. Never ask a question the repository already answers.
2. **One question at a time:** Ask one focused decision question per turn (or at most one tightly coupled pair). Never dump a 15-question form.
3. **Propose a recommended default:** Whenever realistic options exist, state the recommended option first with a brief engineering rationale.
4. **Stay read-only:** Grilling clarifies intent and decisions. It does not authorize code edits, schema migrations, service purchases, or deployments.
5. **Distinguish facts from open choices:** Separate verified codebase facts, design baselines, explicit assumptions, targets, and unresolved decisions.
6. **Scale depth to risk:** A small bugfix or internal utility needs 2–4 sharp questions; a new system or high-risk workflow needs a full decision-tree pass.

## Workflow

### Phase 1: Ground in Reality
- Scan the workspace for existing requirements (`BRD`, `PRD`, `SRS`), `GLOSSARY.md`, ADRs, schemas, and tests.
- Summarize in 3–5 bullets what is already established vs what is missing or contradictory.
- Flag any conflict between the user's new request and existing contracts before assuming the old contract is replaced.

### Phase 2: Walk the Staged Decision Tree (Mapped to Technical Docs)
Work through the 4 staged intake clusters in [question-tree-checklist.md](./references/question-tree-checklist.md) (1–2 focused questions per turn, always proposing a recommended default first; skip items already answered by the repo):
1. **Cluster 1 — Business, Product Model, Tenancy & MVP Scope (`01_BRD`, `02_PRD`, `GLOSSARY.md`):** Core problem & success KPIs, single-tenant/B2C vs multi-tenant B2B/quotas, `P0` MVP vs out-of-scope boundaries, and overloaded domain terms.
2. **Cluster 2 — Actors, Use Cases, Flows, State Lifecycle & UI/UX Surface (`02_PRD`, `03_SRS`, `04_Flows`, `05_UX`):** Roles & server-side permission boundaries, the goals each actor must reach through the system (a candidate `UC` list), entity state transitions & failure/cancellation rules, target surfaces (web, PWA, mobile, CLI, API-only), `i18n`/timezone/currency, theme, browser/Baseline support, offline behavior, and accessibility target (e.g., WCAG 2.2 AA).
3. **Cluster 3 — Stack, Data Lifecycle, APIs, Auth & Security (`06_Architecture`–`09_Security_Quality`):** Fixed team stack vs open recommendation, background jobs/real-time needs, data volume & consistency invariants, soft/hard delete, audit logs & retention, API consumers & third-party integrations (payments, OAuth/SSO, messaging, storage, AI) with outage fallbacks, authentication method, RLS/tenant isolation, PII protection, and privacy/regulatory rules.
4. **Cluster 4 — NFRs, Testing, Deployment, Docs Profile & Session Scope (`10_Test_Plan`–`13_Operations`, `A1`–`A3`):** Concrete NFR targets (latency, concurrency, payload caps, RPO/RTO) & required test layers, hosting/deployment target & environments (`local`, `staging`, `production`), documentation profile (`minimal` vs `full` 18-doc + JSON catalogs/diagrams/offline portal), referenced ISO/org standards, and current session authorization boundary.

Follow every answer to its downstream implication. If a user answer opens a new branch (for example, adding multi-tenancy or external payments), resolve that branch before moving on. If the user asks to proceed using best-practice defaults, record explicit safe defaults for all remaining applicable clusters in the Decision Brief rather than skipping them.

### Phase 3: Risk Sweep Gate (Before Any Brief)
Reading the checklist is not enough; apply it proportionally to scope. For any feature touching data, access control, external inputs, or bulk operations, the brief must state a concrete decision/default or mark each applicable item `N/A` with a one-line reason:
- Tenant / ownership scope enforced on the server
- Personal or sensitive data in inputs, outputs, logs, and exports (masking, redaction, minimization)
- Abuse and injection paths specific to the interface (format/formula/script injection, untrusted uploads, rate limits, enumeration)
- Scale bounds and sync-vs-async thresholds for any "fast" or bulk operation
- Retention, expiry, and deletion lifecycle for stored artifacts, links, or tokens

### Phase 4: Agree the Requirements Inventory (New System or Large Feature)
Skip this phase for Standard Path and Fast Path work. You propose every list and the user corrects it; end each step with one question. Placement rules and decomposition checks are in [question-tree-checklist.md](./references/question-tree-checklist.md).
1. **Global use cases:** one list mapping each actor to the goals they reach through the system (`UC-001`, ...). Ask once whether a contract, tender, course, or organization template mandates a minimum count or a document format. If nothing does, counts come from decomposition: never ask the user for a target number, and never split or merge requirements to reach one.
2. **System-wide NFRs:** the targets every feature inherits (security, baseline performance, availability, accessibility), stated once.
3. **Per use case:** the `FR`s each one needs (global IDs, grouped by feature) and any feature-specific `NFR` that tightens or adds to a system-wide one. With about five use cases or fewer, show them all in one table. With more, propose routine ones (sign-in, plain create/read/update/delete) together with defaults, and discuss one at a time only those with an open decision or a risk (payments, access rights, personal data, external systems).
4. **Global review:** show totals per feature, then fix duplicates, gaps (an actor without a use case, an `FR` without a `UC` or `BR`), and the `P0` MVP cut before asking what to add, drop, or change.

If the user says to proceed on defaults at any step, record the rest as *assumed* in the brief instead of asking more. For an exploratory product, mark the inventory `Draft` and revisit it after the first prototype instead of locking it.

### Phase 5: Lock the Decision Brief
Stop interviewing once no decision-changing ambiguities remain. Produce a concise **Decision Brief** in the user's language containing:
- **Goal & Problem Statement**
- **Actors & Scope / Out-of-Scope** (including tenancy model & target UI/API surfaces)
- **Resolved Decisions** (across product/UX, stack/data/integrations/auth, NFRs/deployment, with rationale)
- **Documentation Profile & Session Scope** (`minimal` vs `full` docs baseline, referenced standards, and authorized stopping point)
- **Explicit Safe Assumptions** (details reversible later)
- **Open Decisions / Blockers** (if deferred intentionally)
- **Risk Sweep Results** (one line per applicable Phase 3 item)
- **Requirements Inventory** (from Phase 4: the agreed `UC` list, `FR` count per feature, system-wide vs feature-specific `NFR`s, and any mandated count or format; `Not agreed yet` if the user skipped it)
- **Draft Contract Skeleton (When Proceeding Without a Separate Spec Turn):** If the user asks to proceed on defaults before formal specification, include compact glossary entries for overloaded terms, the candidate `UC` list, and draft `FR-xxx` / `NFR-xxx` stubs with measurable targets marked *assumed* and pass/fail acceptance criteria—then hand off to `domain-and-spec` to formalize. A missing codebase is not a reason to skip writing draft contracts.
- **Recommended Next Skill:** Route to `domain-and-spec` (for formal specs/GLOSSARY/ISO tailoring), `design-architecture` (for interface/diagram/ADR design), or `spec-to-plan` (if contracts already exist).

## Anti-Patterns to Reject
- Jumping straight into implementation or library selection while acceptance criteria are vague.
- Carrying stack, database, or business assumptions from an unrelated project.
- Asking trivial questions whose answers do not change architecture, contracts, or behavior.
- Running a full interview when the user explicitly asked to start now and the request is clear: ask only the questions that would change the code, state safe assumptions, and proceed.
- Treating a draft decision brief as formal release approval or authorization to deploy.
- "There is no codebase yet, so there is nothing to specify" — write the draft contract skeleton from the request and your stated defaults.
- Listing the checklist branches you considered instead of the concrete decision or default for each risk-sweep item.
- "How many FRs do you want?" when nothing external mandates a number — requirement counts are an outcome of decomposing the use cases, not an input.
- Numbering requirements per feature (each feature restarting at `FR-001`), which makes IDs collide in the traceability matrix.
- Locking the brief on a requirements inventory the user never saw.
