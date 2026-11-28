# Learning Note & Project Constitution Templates

## 1. Compact Learning Note (`docs/learnings/LEARNING-XXX.md`)

```markdown
# LEARNING-XXX: <Concise Rule Title>

- **Date:** `<YYYY-MM-DD>`
- **Area / Tags:** `<authz, idempotency, database, testing>`
- **Source:** `<diagnose-bug | review-and-verify | slice-retro>`
- **Related Contracts / Tests:** `<FR-xxx, ADR-xxx, path/to/regression.test>`
- **Status:** `Active | Automated | Superseded by LEARNING-YYY`

## Symptom
What failed or almost shipped?

## Root Cause
Why did the original code or design allow this failure?

## Prevention Rule
One concrete imperative rule to follow next time.

## Automated Guardrail (Preferred)
Link to the regression test, schema check, lint rule, or catalog check that now catches this automatically.
```

## 2. Project Engineering Constitution (`CONSTITUTION.md`)

Keep `CONSTITUTION.md` under ~60 lines so it remains cheap to load across all engineering phases (specification, architecture, TDD, and review).

```markdown
# Project Engineering Constitution

Non-negotiable invariants enforced across every spec, design, implementation, and review in this repository.

## 1. Domain & Contract Integrity
- Align impacted `FR`/`NFR`, `GLOSSARY.md`, data/API contracts, and RTM before changing behavior.
- Never silently drop or renumber active contract IDs.

## 2. Architecture & Security Invariants
- Enforce authorization and tenant/user scope strictly on the server for every query and mutation.
- Prefer deep modules with simple public seams; reject pass-through wrappers.
- Reuse existing helpers, standard library APIs, or one vetted library before writing custom infrastructure; avoid duplicate or bloated dependencies for trivial helpers.
- Never log secrets, raw tokens, or unredacted PII.

## 3. Verification & Honesty
- Write a failing test on a public seam before implementing new behavior or bug fixes.
- Separate `Planned`, `Local verified`, `Integration verified`, `Production technical verified`, and `UAT accepted`.
- Never claim checks passed without executing real commands on the current checkout.
```

## 3. Anti-Bloat Pruning Rules
- **Promote to code first:** If a rule can be enforced by a type signature, unit test, lint rule, or CI validator, automate it instead of relying solely on Markdown prose.
- **Cap durable constitution bullets:** Aim for <= 15 high-leverage rules in `CONSTITUTION.md`.
- **One source per lesson:** Consolidate overlapping `LEARNING-xxx.md` notes when a pattern repeats.
