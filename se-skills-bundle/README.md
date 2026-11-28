# Software Engineering Skills Bundle (`v2.4.0`)

Ready-to-use, self-contained export of all **17 verified Software Engineering Skills** plus [SKILL_ROUTER.md](./SKILL_ROUTER.md), free of benchmark harnesses, examples, and development clutter.

## Included Skills (`skills/`)

| # | Skill | What It Does |
| --- | --- | --- |
| 1 | [`grill-requirements`](./skills/grill-requirements/SKILL.md) | Clarify requests one question at a time, sweep risks, and agree use cases (`UC`), `FR`s, and `NFR`s |
| 2 | [`domain-and-spec`](./skills/domain-and-spec/SKILL.md) | Turn goals into a glossary, testable `PRD`/`SRS` or legacy delta-specs, and honest standards mappings |
| 3 | [`design-architecture`](./skills/design-architecture/SKILL.md) | Compare real design alternatives, record ADRs, define contracts, and draw purpose-driven diagrams |
| 4 | [`api-and-interface-design`](./skills/api-and-interface-design/SKILL.md) | Design stable APIs: one error shape, boundary validation, pagination, `PATCH`, and idempotent writes |
| 5 | [`security-hardening`](./skills/security-hardening/SKILL.md) | Build and audit RLS/tenant isolation, rate limiting, authz/IDOR, SSRF defenses, and negative tests |
| 6 | [`spec-to-plan`](./skills/spec-to-plan/SKILL.md) | Break specs and design into thin end-to-end slices, RTM, test plan, tickets, and `STATE.md` |
| 7 | [`git-worktree-and-slices`](./skills/git-worktree-and-slices/SKILL.md) | Isolate work in Git worktrees, run parallel agents on disjoint files, and finish branches safely |
| 8 | [`tdd-implement`](./skills/tdd-implement/SKILL.md) | Build test-first (red, green, refactor) from a slice contract or Standard Path Mini-Spec |
| 9 | [`diagnose-bug`](./skills/diagnose-bug/SKILL.md) | Reproduce defects, isolate root cause from evidence, lock with a regression test, and apply minimal fixes |
| 10 | [`review-and-verify`](./skills/review-and-verify/SKILL.md) | Review diffs on two axes (spec vs standards/security) and report only real executed evidence |
| 11 | [`exploratory-qa`](./skills/exploratory-qa/SKILL.md) | Test running apps across UI, API, CLI, jobs, and webhooks with a11y, perf, CVE, and logging checks |
| 12 | [`release-and-ops`](./skills/release-and-ops/SKILL.md) | Plan zero-downtime migrations, readiness/smoke checks, rollback vs DB restore, and backup drills |
| 13 | [`compound-learnings`](./skills/compound-learnings/SKILL.md) | Capture lessons from bugs and reviews into `docs/learnings/` and `CONSTITUTION.md`, pruning stale rules |
| 14 | [`improve-architecture`](./skills/improve-architecture/SKILL.md) | Find high-churn fragile modules from git history and propose characterization-tested refactors |
| 15 | [`docs-portal-and-drift`](./skills/docs-portal-and-drift/SKILL.md) | Scaffold docs, validate 6 JSON catalogs for drift, and build/check zero-CDN offline HTML portals |
| 16 | [`agent-handoff`](./skills/agent-handoff/SKILL.md) | Write a verifiable handoff brief with git state, active contracts, evidence, and authz limits |
| 17 | [`write-and-eval-skill`](./skills/write-and-eval-skill/SKILL.md) | Write, tighten, pressure-test, and lint agent skills, and configure harness session routers |

## Quick Usage

1. Copy every folder inside `skills/` into your target agent's skills directory (for example `~/.gemini/config/skills/`, `<project>/.agents/skills/`, `~/.codex/skills/`, `~/.claude/skills/`, or `~/.cursor/skills/`).
2. Reference or embed [SKILL_ROUTER.md](./SKILL_ROUTER.md) in the rules file your agent loads (`AGENTS.md`, `CLAUDE.md`, or `GEMINI.md`).
3. Verify portability anytime with:
   ```bash
   node skills/write-and-eval-skill/scripts/lint-skills.mjs --skills ./skills --strict
   ```
