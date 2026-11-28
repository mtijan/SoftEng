---
name: grill-requirements
description: >-
  Conduct a structured Socratic interview asking clarifying questions to resolve
  unclear requirements, ambiguities, edge cases, constraints, and tradeoffs
  before designing or writing specifications, diagrams, or code. Use when
  starting a new project, shaping a fuzzy feature idea, aligning a change
  against existing repository documentation, or resolving open design decisions.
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
2. **Cluster 2 — Actors, Flows, State Lifecycle & UI/UX Surface (`03_SRS`, `04_Flows`, `05_UX`):** Roles & server-side permission boundaries, entity state transitions & failure/cancellation rules, target surfaces (web, PWA, mobile, CLI, API-only), `i18n`/timezone/currency, theme, browser/Baseline support, offline behavior, and accessibility target (e.g., WCAG 2.2 AA).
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

### Phase 4: Lock the Decision Brief
Stop interviewing once no decision-changing ambiguities remain. Produce a concise **Decision Brief** in the user's language containing:
- **Goal & Problem Statement**
- **Actors & Scope / Out-of-Scope** (including tenancy model & target UI/API surfaces)
- **Resolved Decisions** (across product/UX, stack/data/integrations/auth, NFRs/deployment, with rationale)
- **Documentation Profile & Session Scope** (`minimal` vs `full` docs baseline, referenced standards, and authorized stopping point)
- **Explicit Safe Assumptions** (details reversible later)
- **Open Decisions / Blockers** (if deferred intentionally)
- **Risk Sweep Results** (one line per applicable Phase 3 item)
- **Draft Contract Skeleton (When Proceeding Without a Separate Spec Turn):** If the user asks to proceed on defaults before formal specification, include compact glossary entries for overloaded terms plus draft `FR-xxx` / `NFR-xxx` stubs with measurable targets marked *assumed* and pass/fail acceptance criteria—then hand off to `domain-and-spec` to formalize. A missing codebase is not a reason to skip writing draft contracts.
- **Recommended Next Skill:** Route to `domain-and-spec` (for formal specs/GLOSSARY/ISO tailoring), `design-architecture` (for interface/diagram/ADR design), or `spec-to-plan` (if contracts already exist).

## Anti-Patterns to Reject
- Jumping straight into implementation or library selection while acceptance criteria are vague.
- Carrying stack, database, or business assumptions from an unrelated project.
- Asking trivial questions whose answers do not change architecture, contracts, or behavior.
- Running a full interview when the user explicitly asked to start now and the request is clear: ask only the questions that would change the code, state safe assumptions, and proceed.
- Treating a draft decision brief as formal release approval or authorization to deploy.
- "There is no codebase yet, so there is nothing to specify" — write the draft contract skeleton from the request and your stated defaults.
- Listing the checklist branches you considered instead of the concrete decision or default for each risk-sweep item.
