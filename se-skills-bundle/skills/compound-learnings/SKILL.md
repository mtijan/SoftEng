---
name: compound-learnings
description: >-
  Distill root causes, escaped edge cases, review findings, and architectural
  gotchas into searchable, low-noise repository memory (docs/learnings/ and
  durable project rules in CONSTITUTION.md or AGENTS.md) so past mistakes never
  repeat. Use after resolving non-trivial bugs, completing hard reviews, or
  finishing complex vertical slices.
---

# Compound Learnings

Turn hard-won debugging and review lessons into durable institutional memory so every completed task makes future engineering runs faster, safer, and less error-prone.

## Core Rules

1. **Signal over noise:** Only record lessons that would genuinely prevent a future agent or engineer from repeating a costly mistake. Skip trivial typos or one-off environment glitches.
2. **Evidence-backed only:** Every learning entry must cite the concrete root cause, file/module seam, and regression test or verification check that proved the fix.
3. **Keep persistent rules short and scannable:** Detailed incident context belongs in `docs/learnings/LEARNING-xxx.md`. Only concise, durable invariants should be promoted to `CONSTITUTION.md` or `AGENTS.md`.
4. **Never bloat or contradict active contracts:** Check existing `GLOSSARY.md`, ADRs, `CONSTITUTION.md`, and `docs/learnings/` before writing. Update or supersede stale learnings instead of appending conflicting rules.
5. **Respect repo ignore and authorization rules:** Never alter `.gitignore`, force-add ignored agent files (`AGENTS.md`), or embed secrets, tokens, or real user PII in learning notes.

## Workflow

### Step 1: Decide What Deserves Compounding
Trigger a learning entry when one or more conditions hold:
- A bug slipped past initial tests (`diagnose-bug` root cause).
- `review-and-verify` caught a `Blocker` or `Major` security, concurrency, or contract-drift defect.
- A framework, database, or external provider exhibited a subtle non-obvious behavior.
- Multiple attempts were needed before finding the right abstraction or test seam.

### Step 2: Write a Compact Learning Note (`docs/learnings/LEARNING-xxx.md`)
Use the template in [learning-and-constitution-templates.md](./references/learning-and-constitution-templates.md):
- **Trigger Keywords / Area:** Exact domain terms, APIs, or modules so future searches find it fast.
- **Symptom vs Root Cause:** One sentence each—no chat transcript dumps.
- **Durable Prevention Rule:** Clear imperative rule ("Always scope key deletion queries by both `workspaceId` and `keyId`").
- **Verification Link:** Regression test ID (`TC-xxx` / test file path) or automated lint/validator check.

### Step 3: Promote High-Leverage Invariants (Selectively)
If a lesson applies repository-wide (not just one module):
- Add one crisp bullet to `CONSTITUTION.md` (non-negotiable engineering principles) or the project's agent rules file (`AGENTS.md` / `GEMINI.md` / `CLAUDE.md`) if authorized.
- Better yet, enforce the invariant automatically in code, types, lint rules, or catalog checks (`validate-catalogs.mjs`) so memory is backed by automation.

### Step 4: Prune Stale Memory Periodically
When updating `docs/learnings/` or `CONSTITUTION.md`, check for:
- Rules already enforced automatically by types/linters/tests (mark `Automated` and slim down prose).
- Outdated workarounds for removed libraries or superseded ADRs (mark `Superseded` with link).
- Duplicate entries saying the same thing in different words (merge into one crisp rule).

## Anti-Patterns to Reject
- Logging every fix ("fixed a typo") — noise buries the lessons that actually prevent repeat failures.
- Writing a rule with no linked regression test or check ("be careful with X").
- Appending a new rule that contradicts an existing ADR or `CONSTITUTION.md` entry instead of superseding it explicitly.
- Promoting a one-module quirk into repository-wide `CONSTITUTION.md`.
- Recording prose when the invariant could be enforced by a type, lint rule, test, or validator.
