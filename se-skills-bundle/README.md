# Software Engineering Skills Bundle (`v2.4.0`)

Ready-to-use, self-contained export of all **17 verified Software Engineering Skills** plus [SKILL_ROUTER.md](./SKILL_ROUTER.md), free of benchmark harnesses, examples, and development clutter.

## Included Skills (`skills/`)

| # | Skill | Primary Responsibility |
| --- | --- | --- |
| 1 | [`grill-requirements`](./skills/grill-requirements/SKILL.md) | Socratic clarification & proportional Risk Sweep Gate |
| 2 | [`domain-and-spec`](./skills/domain-and-spec/SKILL.md) | `GLOSSARY.md`, BRD/PRD/SRS, brownfield delta-spec & 18-standard ISO tailoring |
| 3 | [`design-architecture`](./skills/design-architecture/SKILL.md) | Deep modules, *Design It Twice*, ADRs, data/API contracts & 32-diagram catalogue |
| 4 | [`api-and-interface-design`](./skills/api-and-interface-design/SKILL.md) | Hyrum's Law, One-Version Rule, consistent error envelopes, boundary validation, pagination, `PATCH` & atomic idempotency |
| 5 | [`security-hardening`](./skills/security-hardening/SKILL.md) | Database RLS / tenant isolation, layered rate limiting, OWASP ASVS/STRIDE & negative tests |
| 6 | [`spec-to-plan`](./skills/spec-to-plan/SKILL.md) | Vertical slices, RTM, Test Plan, assignable tickets & `STATE.md` |
| 7 | [`git-worktree-and-slices`](./skills/git-worktree-and-slices/SKILL.md) | Isolated Git worktrees, disjoint parallel subagent slices & branch finishing |
| 8 | [`tdd-implement`](./skills/tdd-implement/SKILL.md) | Strict Red-Green-Refactor TDD on public seams |
| 9 | [`diagnose-bug`](./skills/diagnose-bug/SKILL.md) | 5-gate root-cause debugging + input-class sweep + 3-strike escalation |
| 10 | [`review-and-verify`](./skills/review-and-verify/SKILL.md) | Two-axis review (*Spec* vs *Standards/Security*) & stage-separated evidence |
| 11 | [`exploratory-qa`](./skills/exploratory-qa/SKILL.md) | Live app QA (browser, API, CLI, jobs, webhooks) + a11y, perf, CVE & telemetry playbooks |
| 12 | [`release-and-ops`](./skills/release-and-ops/SKILL.md) | Expand-and-contract migrations, `releaseId`/smoke checks, rollback vs DB restore & drills |
| 13 | [`compound-learnings`](./skills/compound-learnings/SKILL.md) | Institutional memory (`docs/learnings/`, `CONSTITUTION.md`) with anti-bloat pruning |
| 14 | [`improve-architecture`](./skills/improve-architecture/SKILL.md) | Git churn hotspots, shallow-module survey & characterization-test refactor plan |
| 15 | [`docs-portal-and-drift`](./skills/docs-portal-and-drift/SKILL.md) | Docs scaffold, 6-catalog drift validator & zero-CDN offline HTML/SVG portal |
| 16 | [`agent-handoff`](./skills/agent-handoff/SKILL.md) | Structured cross-session / cross-agent handoff brief |
| 17 | [`write-and-eval-skill`](./skills/write-and-eval-skill/SKILL.md) | Skill authoring, pressure testing, portable linter & bootstrap assets |

## Quick Usage

1. Copy every folder inside `skills/` into your target agent's skills directory (for example `~/.gemini/config/skills/`, `<project>/.agents/skills/`, `~/.codex/skills/`, `~/.claude/skills/`, or `~/.cursor/skills/`).
2. Reference or embed [SKILL_ROUTER.md](./SKILL_ROUTER.md) in the rules file your agent loads (`AGENTS.md`, `CLAUDE.md`, or `GEMINI.md`).
3. Verify portability anytime with:
   ```bash
   node skills/write-and-eval-skill/scripts/lint-skills.mjs --skills ./skills --strict
   ```
