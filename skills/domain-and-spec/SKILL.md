---
name: domain-and-spec
description: >-
  Turn clarified goals into testable contracts: a glossary of domain terms,
  requirements (PRD, SRS, or a delta-spec for a legacy codebase) with stable
  FR/NFR IDs and pass/fail acceptance criteria, and honest mapping to standards
  such as ISO. Use after requirements are clarified and before architecture or
  implementation.
---

# Domain and Specification

Turn clarified goals into crisp, testable, domain-consistent contracts before technical design or code begins. Maintain a single ubiquitous language and proportional documentation depth.

## Core Rules

1. **Business before technology:** Follow the logical reading order from business intent to testable requirements before prescribing technical solutions. See [documentation-order.md](./references/documentation-order.md).
2. **Proportional depth:** Never force the full 18-document set (see [documentation-order.md](./references/documentation-order.md)) onto a small feature or single-module change. Scale artifacts to project risk, maturity, and organizational obligations.
3. **Stable contract IDs:** Assign and preserve stable identifiers (`UC-001`, `FR-001`, `NFR-001`, `BR-001`). Number each type once across the whole system, never restarting per feature or document; feature headings group IDs for reading. Never renumber active IDs when reordering files; explicitly mark deprecated contracts and explain replacements.
4. **Testable requirements only:** Every FR must have verifiable acceptance criteria. Every NFR must specify metric, unit, target, workload/conditions, and measurement method. Reject vague adjectives ("fast", "secure", "scalable").
5. **Honest standard claims:** Standards are selected references with explicit tailoring and evidence mappings. Never claim full ISO compliance, certification, or clause conformance without inspecting normative text and verifying evidence.
6. **Contracts do not wait for code:** When no codebase or answers are available yet, still draft the glossary and `FR`/`NFR` with explicit assumption markers; mark them `Draft` rather than skipping them.
7. **Language alignment:** Keep technical identifiers, IDs, and code tokens consistent in English; author narrative documentation in the user's or repository's established language.

## Workflow

### Step 1: Establish or Sync Ubiquitous Language (`GLOSSARY.md`)
- Audit terminology across user requests, existing docs, schemas, and code.
- Resolve ambiguous or overloaded terms (for example, distinguish `Workspace` vs `Tenant`, `Order` vs `Payment`, `Draft` vs `Archived`).
- Record canonical term definitions, aliases to avoid, and bounded contexts in `GLOSSARY.md` (or the glossary section of the spec).

### Step 2: Author or Update Requirements (`BRD` / `PRD` / `SRS` / Brownfield Delta)
Select the minimum required templates from [spec-templates.md](./references/spec-templates.md):
- **Brownfield change on an existing/legacy repo:** Use a compact **Delta-Spec (`propose -> apply -> archive`)** listing `Added`, `Modified`, `Removed` behaviors and `Invariants Preserved` against current code—without forcing a full 18-document rewrite first. Archive the delta into living specs once merged.
- **Small change / single feature:** One unified Feature Spec / PRD containing Problem, Scope/Out-of-Scope, User Stories, `FR`/`NFR` table, Acceptance Criteria, and Risks.
- **Full system / multi-module baseline:** Separate `01_BRD.md` (why & business outcomes), `02_PRD.md` (user journeys, capabilities, release boundaries), and `03_SRS.md` (atomic `FR`/`NFR`, business rules, RBAC/access rules, constraints, dependencies).

For new systems and features (not delta-specs), structure use cases and requirements the same way at every depth:
- **Use cases:** one global `UC` catalog mapping actors to goals (`02_PRD` or the compact spec), and one specification per use case with actor, trigger, preconditions, main, alternative, and failure flows, and postconditions (`04_Flows` or the compact spec).
- **Functional requirements:** grouped under feature or module headings, each tracing to a `UC` or `BR`.
- **Non-functional requirements:** a system-wide section every feature inherits, plus a feature-specific section only where a feature tightens or adds to a system-wide `NFR`, naming the one it overrides.
- If `grill-requirements` agreed a requirements inventory, follow it. When the specification adds, drops, or merges items, show the change to the user instead of making it silently.

For every behavioral change to an existing system:
- Identify affected `FR`/`NFR` IDs first.
- Check downstream impact across UI, domain rules, API/events, data, authorization, and operations.
- Separate **established implementation facts**, **design baseline**, **targets**, and **open commercial/product decisions**. Never invent prices, quotas, SLAs, or provider choices.

### Step 3: Tailor Standards and Quality Baselines (When Relevant)
When the project involves quality governance, compliance expectations, or a new baseline, read [iso-standards-tailoring.md](./references/iso-standards-tailoring.md):
- Classify candidate standards as **Mandatory by contract/regulation**, **Org baseline**, **Selected reference**, or **Not applicable**.
- Record verified edition/status, applicability rationale, tailoring exclusions, mapped artifacts, and known gaps.
- Never allow an early-stage ISO gap to block already-authorized local engineering work unless it violates an explicit contract gate.

### Step 4: Self-Check Before Handoff
Verify that:
- Every term matches `GLOSSARY.md`.
- Every `FR` is singular, prioritized, traceable to a business need, and has pass/fail acceptance criteria.
- Every `UC` has at least one `FR`, and every `FR` traces to a `UC` or `BR`.
- Every `NFR` distinguishes *target* from *measured proof*, and every feature-specific `NFR` names the system-wide `NFR` it tightens or adds to.
- No stack, database, or deployment choice is prematurely hardcoded as a requirement unless mandated by a real constraint.
- Next step is clear: hand off to `design-architecture` to design interfaces, ADRs, data/API contracts, and diagrams.

## Anti-Patterns to Reject
- NFRs such as "fast", "secure", or "scalable" with no metric, unit, target, workload, and measurement method.
- Inventing prices, quotas, SLAs, or provider choices to fill a template — mark them `TBD` with an owner instead.
- Renumbering active `FR`/`NFR` IDs while reorganizing documents, or restarting numbering in each feature section.
- Splitting, merging, or padding requirements to reach a count nobody mandated.
- Copying a system-wide `NFR` into every feature section instead of stating it once and listing only real feature-specific differences.
- Claiming "ISO compliant" or citing clause numbers from memory without reading the normative text.
- Producing separate BRD, PRD, and SRS documents for a single-feature change.
- Encoding the chosen framework or database as a requirement when no real constraint mandates it.
