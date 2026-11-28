---
name: design-architecture
description: >-
  Design deep-module architectures, compare radically different interface
  alternatives ("Design It Twice"), author ADRs, define data/API/security
  contracts, and select purpose-driven diagrams from a 32-diagram catalog
  (UML, BPMN, ERD, DFD, C4). Use before implementing non-trivial features or
  changing system boundaries, schemas, or APIs.
---

# Design Architecture

Design clear boundaries, simple interfaces, and verifiable contracts before writing implementation code. Prevent shallow pass-through abstractions and premature technology lock-in.

## Core Principles

1. **Deep modules over shallow wrappers (Ousterhout):** Prefer modules with a small, clean public interface that hides significant internal complexity. Reject pass-through layers whose signature is nearly as complex as their implementation—and equally reject multi-responsibility "God files" (review signal: beyond ~300 lines for UI components or ~500 lines for service/domain modules) by splitting along real responsibility boundaries rather than arbitrary line counts.
2. **Design It Twice:** Never settle on the first interface or architectural shape for a core boundary. Generate 2–3 radically different candidates, compare tradeoffs, and record the winning choice in an ADR.
3. **Requirements drive technology:** Choose SQL/NoSQL, monolith/services, sync/async, and hosting strictly from access patterns, consistency, scale, team skill, and operating cost—never from another project's defaults.
4. **Question-driven diagrams:** Choose diagrams strictly by the engineering question they answer. One diagram may serve multiple viewpoints; never generate 32 redundant drawings.
5. **Failure paths are first-class:** Design authorization boundaries, validation, transactions, concurrency, idempotency, retries, and recovery alongside the happy path.
6. **Diagrams are not runtime proof:** A completed design baseline is not formal approval or proof that code works.
7. **Reuse before building (prevent code & dependency bloat):** Follow a strict build-vs-reuse order before designing custom code: (1) existing repo helper/module -> (2) runtime standard library -> (3) already-installed package in the repo manifest -> (4) one small, active, vetted library for non-trivial infrastructure (auth/crypto, schema validation, date/timezone math, CSV/XML/URL/SQL parsing, rate limiting, HTTP retries) -> (5) custom code only for core domain differentiation or trivial utilities (`~<= 20` lines with no edge-case traps). Reject both hand-rolling complex infrastructure and adding duplicate or heavyweight packages for trivial helpers.

## Workflow

### Step 1: Review Active Contracts & Constraints
- Read active `FR`/`NFR` requirements, `GLOSSARY.md`, existing ADRs, repository boundaries, and the dependency manifest (`package.json`, `pyproject.toml`, `go.mod`, etc.) to inventory reusable helpers and already-installed libraries.
- Identify which contracts are impacted: domain logic, data model, API/events, authorization, integrations, or deployment topology.

### Step 2: Design It Twice (For Core Modules & Interfaces)
For any non-trivial module boundary, API, or architectural decision, produce **2–3 meaningfully distinct options** (use parallel subagents if available and helpful for unbiased exploration):
- **Option A — Minimalist / Caller-Optimized:** Smallest surface area, ergonomic call sites, strict encapsulation.
- **Option B — Extensible / Ports-and-Adapters:** Explicit dependency inversion for testability and swappable infrastructure.
- **Option C — State / Event-Driven (or Domain-Specific Alternative):** Explicit state machine, transactional outbox, or policy-driven separation.

Compare options using the matrix in [adr-and-contract-templates.md](./references/adr-and-contract-templates.md) across: caller ergonomics, depth (complexity hidden), test seam quality, migration/backward compatibility, and operational risk. Lock the decision in an **ADR**.

### Step 3: Model Views & Diagrams
Consult [diagram-catalogue-32.md](./references/diagram-catalogue-32.md) to pick only the views needed:
- **Core spine for most systems:** Use Case -> Activity/Flow -> Sequence -> Class/Domain -> ERD/Data Model -> Component -> Deployment/Context.
- Distinguish control flow, data flow, message sequence, state transitions, and static structure.
- Label adapted notations honestly (for example, Mermaid flowchart adaptations of UML component/deployment views are *adaptations*, not formal UML conformance).
- Keep all entity names, actor names, states, endpoints, and `FR` IDs synchronized across diagrams and text.

### Step 4: Lock Data, API/Event & Security Contracts
Using templates in [adr-and-contract-templates.md](./references/adr-and-contract-templates.md), define:
- **Data Model & Dictionary:** Conceptual/logical/physical distinction, keys, indexes, nullability, ownership/scope, PII classification, retention, and explicit invariant enforcement (do not assume logical references imply database foreign keys or cascades).
- **API / Event Contracts:** Namespace, method/path or topic, server-side auth/role/scope, request/response schemas, error catalog, pagination, versioning, idempotency keys, and retry/reconciliation semantics. For detailed REST/GraphQL/RPC contract design, consistent error envelopes, boundary validation of third-party responses, additive evolution, and atomic idempotency implementation, pair with `api-and-interface-design`.
- **Security & Resilience Controls:** Trust boundaries, server-side authorization checks (UI hiding is never access control), secret handling, safe logging, and degraded/fallback behavior. For deep database RLS, tenant isolation, layered rate limiting, SSRF, or OWASP ASVS controls, pair with `security-hardening`.

### Step 5: Design Gate Checklist
Before handing off to `spec-to-plan`:
- Every impacted `FR`/`NFR` maps to explicit components, data structures, and interfaces.
- Every major architectural tradeoff has an ADR with explicit review triggers.
- Non-trivial infrastructure reuses existing helpers, standard library, or a single vetted dependency (no custom boilerplate reinvention and no duplicate libraries).
- Failure paths (unauthorized, duplicate, concurrent conflict, external timeout) are specified.
- Every diagram has an editable source and declared notation limits.

## Anti-Patterns to Reject
- "Options B and C are obviously worse, so I will only write up A" — straw-man alternatives defeat *Design It Twice*.
- Choosing the stack or database from habit or another project instead of the stated access patterns and constraints.
- Hand-rolling hundreds of lines of custom parsers, validators, date/timezone math, auth/crypto, or retry plumbing when the standard library or one vetted library already solves it safely.
- Installing a heavyweight package for a 5-line helper, or adding a second library that duplicates an already-installed dependency.
- Drawing queues, caches, or microservices the requirements do not need, to make the design look "enterprise".
- Specifying only the happy path and leaving unauthorized, duplicate, concurrent, and timeout behavior "for implementation".
- Treating "the UI hides the button" as access control.
- Labelling a Mermaid flowchart adaptation as formal UML/BPMN conformance.
