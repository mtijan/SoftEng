---
name: write-and-eval-skill
description: >-
  Author, refactor, and pressure-test agent skills using TDD-inspired eval
  cycles (observe baseline failure without skill -> write lean progressive-
  disclosure SKILL.md -> re-test against rationalization traps -> run static
  validation). Use when creating new skills, tightening weak skills, or
  configuring cross-harness bootstrap routers.
---

# Write and Evaluate Skill

Treat agent skills like production software: prove a real failure mode first, write the smallest high-signal instruction set that fixes it, and verify it holds under pressure.

## Core Rules

1. **No skill without a concrete failure mode:** Never write a skill that repeats generic coding advice agents already follow. Focus strictly on unique procedures, guardrails, phase gates, and executable tooling.
2. **Progressive disclosure by design:** Keep `SKILL.md` concise (target `<= 120` lines, hard cap `180`). Move bulky catalogues, schemas, and templates into `references/` and repeatable CLI commands into `scripts/`.
3. **Trigger-sharp frontmatter:** Write `name` in lowercase kebab-case matching the folder name, and write `description` in crisp third-person stating **what** the skill does and **when** to trigger it.
4. **Close rationalization loopholes:** Agents under time, authority, or ambiguity pressure often invent excuses to skip steps ("this change is tiny, I can skip tests"). Test explicitly against pressure traps and state hard anti-patterns.
5. **Zero domain or machine leaks:** Reusable skills must never hardcode user-home paths, unrelated project names, or unverified assumptions.
6. **Self-contained after install:** Every link, script, and template a skill uses lives inside its own folder. Write commands as `node <skill-dir>/scripts/<file>.mjs` (where `<skill-dir>` is the folder containing `SKILL.md`), never as paths relative to the user's working directory.

## TDD-Style Skill Authoring Loop

### Phase 1: Red — Observe Baseline Failure
Consult [skill-eval-and-bootstrap.md](./references/skill-eval-and-bootstrap.md):
- Design 1–2 realistic pressure scenarios containing concrete traps (ambiguity, urgency `"start right away"`, misleading UI assumptions, or tempting shortcuts).
- Run or trace baseline behavior *without* the new skill and record exact failure modes and rationalizations observed.

### Phase 2: Green — Write Minimal, High-Signal Skill
- Create `skills/<skill-name>/SKILL.md` with:
  - Clear `name` and `description` frontmatter
  - Numbered **Core Rules** directly countering observed failure modes
  - Step-by-step **Workflow** with explicit inputs, outputs, and phase gates
  - Relative links to `./references/`, `./scripts/`, and `./assets/` (only when needed), all inside the skill folder
  - Explicit **Anti-Patterns to Reject**
- Keep scripts zero-dependency where practical, cross-platform, and covered by automated tests.

### Phase 3: Refactor & Validate
1. Run the bundled linter on the folder that holds your skills: `node <skill-dir>/scripts/lint-skills.mjs --skills <skills-folder> --strict` (or `--skill <one-skill-folder>`). It checks frontmatter, line budget, the Anti-Patterns section, self-contained links, CWD-relative commands, user-home paths, and script syntax (`node --check`).
2. Re-run the pressure scenario *with* the skill enabled and confirm previously observed rationalizations are eliminated.
3. Trim redundant prose so context cost stays low.
4. If integrating across agent harnesses, configure optional bootstrap routing with [AGENTS_BOOTSTRAP.md](./assets/bootstrap/AGENTS_BOOTSTRAP.md) and [session-start-hook.example.json](./assets/bootstrap/session-start-hook.example.json); see [skill-eval-and-bootstrap.md](./references/skill-eval-and-bootstrap.md).

## Anti-Patterns to Reject
- Writing the skill before observing a baseline failure without it.
- Restating generic advice the model already follows ("write clean code", "add tests").
- Vague descriptions ("Helps with testing") that either never trigger or trigger on everything.
- Commands that resolve against the user's project instead of the skill folder; always write `node <skill-dir>/scripts/<file>.mjs`.
- Linking to files outside the skill folder; the link breaks as soon as the skill is installed elsewhere.
- Declaring the skill effective without re-running the pressure scenario with the skill enabled.
- Growing `SKILL.md` past the line cap instead of moving detail into `references/`.
