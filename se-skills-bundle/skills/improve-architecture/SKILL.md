---
name: improve-architecture
description: >-
  Survey a codebase to identify high-churn structural friction, shallow
  modules, leaky abstractions, and untestable seams, then propose targeted
  deep-module refactorings backed by git history and characterization tests.
  Use for periodic architecture health audits or before major feature
  expansion; stay diagnostic until refactoring is approved.
---

# Improve Architecture

Diagnose structural decay where it actually slows delivery. Focus refactoring on high-churn, high-friction seams rather than aesthetic rewrites of stable code.

## Core Rules

1. **Diagnostic first, read-only by default:** Never perform large-scale refactoring without explicit user approval. Produce a concrete, evidence-backed Friction Report first.
2. **Follow change frequency (Git churn):** Code that never changes rarely repays refactoring. Prioritize modules that change frequently, break often, or force synchronized edits across many files.
3. **Hunt shallow modules (Ousterhout):** Flag modules whose interface exposes almost as much complexity as their implementation, pass-through wrappers, and temporal decomposition (splitting one logical concern across files merely by execution step).
4. **Apply the Deletion & Encapsulation Test:** Ask: *"If I inline this module into its callers, does complexity explode, or does boilerplate actually shrink?"* If complexity shrinks, the module is too shallow; if callers must know internal storage/protocol details, the abstraction leaks.
5. **Protect behavior before refactoring:** Every proposed structural refactor must specify characterization/seam tests that lock existing behavior before internal rewiring starts.

## Workflow

### Step 1: Mine Codebase Signals
- Inspect repository structure, module dependency direction, and test coverage boundaries.
- Analyze recent git history (for example, `git log --since="90 days ago" --name-only --pretty=format:` or last 50–100 commits) to identify:
  - **Hotspot files:** Highest modification frequency
  - **Shotgun surgery clusters:** Files repeatedly modified together for single feature changes
  - **Bug magnets:** Modules frequently touched by `fix` commits

### Step 2: Diagnose Structural Friction
Inspect the top hotspots for concrete architectural smells:
- **Shallow pass-through layers:** Controller -> Service -> Repository chains that merely forward identical DTOs without enforcing invariants.
- **Oversized multi-responsibility files (God files):** High-churn production files exceeding ~500 lines (or UI components > ~300 lines) that mix unrelated concerns (e.g., UI, validation, persistence, and domain rules) and repeatedly trigger merge conflicts or regressions. Distinguish these from cohesive single-responsibility engines, schemas, or test files.
- **Scattered domain invariants:** Authorization, state transitions, or quota rules duplicated across multiple endpoints/UI handlers instead of owned by one deep domain module.
- **Leaky infrastructure details:** Database driver shapes, ORM queries, or third-party SDK payloads bleeding into domain logic and tests.
- **Hand-rolled infrastructure & dependency bloat:** Verbose custom parsers, validators, auth/date utilities, or retry/HTTP wrappers reinventing the standard library or vetted packages—or duplicate libraries solving the same concern across the repo—that can be deleted in favor of one canonical library or stdlib call.
- **Untestable seams:** Business rules tightly coupled to global state, clocks, network calls, or framework request objects, forcing heavy mocking.
- **Contract drift:** Code structures diverging from `GLOSSARY.md`, active ADRs, or documented API/data contracts.

### Step 3: Propose Deep-Module Candidates
For each top friction area (limit to the 3–5 highest-leverage candidates):
- **Evidence:** Exact file paths, churn/co-change signal, and concrete smell observed.
- **Proposed Deep Seam:** Simple public interface + complexity encapsulated behind it (optionally pair with `design-architecture` *Design It Twice* for major boundaries).
- **Safety Plan:** Characterization tests to write first, incremental migration steps, backward compatibility, and rollback safety.
- **Expected Payoff vs Cost:** Why this refactor pays back future work (and why lower-priority smells were intentionally left alone).

### Step 4: Present Report & Wait for Authorization
Deliver the Architecture Friction Report (Markdown by default, or standalone offline HTML if the user requests a visual report). Stop and ask which candidate(s), if any, the user authorizes for execution via `design-architecture` + `tdd-implement`.

## Anti-Patterns to Reject
- Refactoring stable code nobody touches because it "looks ugly" — churn, not aesthetics, sets priority.
- Starting the refactor while still writing the report, before the user authorizes a candidate.
- Listing fifteen smells instead of the 3–5 highest-leverage candidates with payoff vs cost.
- Rewiring internals before characterization tests lock today's behavior.
- Claims with no churn or co-change numbers and no file paths behind them.
