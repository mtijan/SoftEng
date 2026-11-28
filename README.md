# Software Engineering Skills v2.4

A modular, agent-agnostic suite of **17 software engineering skills** covering the complete software delivery lifecycle—combining **composable, anti-vibe-coding workflows** (Socratic grilling, Ubiquitous Language & brownfield delta-specs, Deep Modules & Design It Twice, Stable API & Interface Design with Hyrum's Law and Atomic Idempotency, Foundational Security Hardening with Database RLS & Rate Limiting, Vertical Slicing + tickets + `STATE.md`, Git Worktree Isolation & Parallel Slices, Red-Green-Refactor TDD, 5-Gate + 3-Strike Debugging, Two-Axis Review, Exploratory App QA across 5 runtime surfaces + operational quality playbooks, Expand-and-Contract Release & Ops, Institutional Compounding, and Meta-Skill Pressure Testing) with **traceable engineering rigor** (stable `FR`/`NFR`/`ADR`/`TC` IDs, 32-diagram catalogue, 18 ISO candidate standards with strict claim levels, stage-separated evidence, 6-catalog JSON drift validation, and verified zero-CDN offline HTML/SVG documentation portals).

Works with **Antigravity**, **Codex**, **Claude Code**, **Cursor**, and any agent supporting `SKILL.md`.

## Lifecycle Pipeline

```text
grill-requirements -> domain-and-spec -> design-architecture -> api-and-interface-design -> security-hardening -> spec-to-plan
                                                                                                                       |
                                                                                                            git-worktree-and-slices
                                                                                                                       |
release-and-ops <- exploratory-qa <- review-and-verify <- tdd-implement / diagnose-bug ────────────────────────────────┘
      |                                     |                         |
agent-handoff <------------------ compound-learnings        improve-architecture
      |                                                     write-and-eval-skill
docs-portal-and-drift
```

Each skill is independent and uses progressive disclosure: concise instructions in `SKILL.md`, detailed templates/catalogues in `references/`, and zero-dependency Node.js tooling in `scripts/`.

### Three Lanes: Not Every Task Runs the Whole Pipeline

The session router picks how much process a task gets before any skill loads:

| Lane | When | What runs |
| --- | --- | --- |
| **Fast Path** | Typo, copy change, config value, requested rename, obvious one-line fix | Just do it, then run the repository's checks |
| **Standard Path** | A contained change with clear intent that extends an existing module or pattern | A short Mini-Spec, then `tdd-implement` and `review-and-verify` |
| **Full Path** | Anything new, ambiguous, or risky | The lifecycle pipeline above, starting wherever the task needs |

A Standard Path task moves to the Full Path as soon as it touches tenant scope or authorization, personal data, secrets, or money, a non-additive schema change, a new or incompatibly changed public API, a new dependency or second module, grows past ~5 acceptance criteria or ~10 files, or raises an open product decision. Bugs always start with `diagnose-bug`. The full rules live in [AGENTS_BOOTSTRAP.md](./skills/write-and-eval-skill/assets/bootstrap/AGENTS_BOOTSTRAP.md).

## Skill Suite (17 Skills)

### 1. Discovery & Specification
| Skill | Purpose | When to Trigger |
| --- | --- | --- |
| [`grill-requirements`](./skills/grill-requirements/SKILL.md) | Socratic 1-question-at-a-time interview + proportional Risk Sweep Gate | Starting a project, clarifying ambiguous requirements, resolving design branches |
| [`domain-and-spec`](./skills/domain-and-spec/SKILL.md) | `GLOSSARY.md`, BRD/PRD/SRS, brownfield delta-specs, and 18-standard ISO tailoring | Locking testable specifications, legacy deltas, and standards baselines |

### 2. Architecture, Security, Modeling & Planning
| Skill | Purpose | When to Trigger |
| --- | --- | --- |
| [`design-architecture`](./skills/design-architecture/SKILL.md) | Deep modules, *Design It Twice* comparisons, ADRs, data/API/security contracts, 32-diagram catalogue | Designing new boundaries, schemas, APIs, or non-trivial architectural changes |
| [`api-and-interface-design`](./skills/api-and-interface-design/SKILL.md) | Hyrum's Law, One-Version Rule, consistent error envelopes, boundary validation (incl. untrusted 3rd-party responses), pagination, `PATCH`, atomic idempotency | Designing or evolving REST/GraphQL/RPC endpoints, payload contracts, or retry-safe writes |
| [`security-hardening`](./skills/security-hardening/SKILL.md) | Database RLS / tenant isolation, layered rate limiting, authz/IDOR, injection/SSRF, headers/CORS, STRIDE & negative tests | Hardening multi-tenant data stores, auth/API boundaries, or auditing security controls |
| [`spec-to-plan`](./skills/spec-to-plan/SKILL.md) | Vertical slices, RTM, Test Plan, assignable slice tickets, and persistent `STATE.md` | Breaking aligned specs and architecture into verifiable delivery slices |
| [`git-worktree-and-slices`](./skills/git-worktree-and-slices/SKILL.md) | Isolated Git worktrees, baseline verification, disjoint parallel subagent slices, safe branch finishing | Preparing isolated branches/worktrees or fanning out independent slices |

### 3. Execution, Verification, QA, Release & Continuous Learning
| Skill | Purpose | When to Trigger |
| --- | --- | --- |
| [`tdd-implement`](./skills/tdd-implement/SKILL.md) | Strict Red-Green-Refactor TDD on public seams with minimal diffs and contract sync | Implementing authorized vertical slices or behavioral changes |
| [`diagnose-bug`](./skills/diagnose-bug/SKILL.md) | Evidence-gated 5-gate debugging loop + 3-strike architectural escalation gate | Troubleshooting defects, failing tests, or runtime regressions |
| [`review-and-verify`](./skills/review-and-verify/SKILL.md) | Two-axis independent review (*Spec* vs *Standards/Security*) + honest stage-separated evidence | Auditing diffs before merge, slice completion, or local sign-off |
| [`exploratory-qa`](./skills/exploratory-qa/SKILL.md) | Report-only or regression QA across browser UI, HTTP API, CLI, jobs & webhooks + a11y, perf, CVE, observability playbooks | Verifying running app behavior, reproducing defects, or gathering operational evidence |
| [`release-and-ops`](./skills/release-and-ops/SKILL.md) | Expand-and-contract migrations, release readiness, `releaseId`/smoke checks, app rollback vs DB restore, backup drills | Preparing staging/production rollouts, schema changes, or ops runbooks |
| [`compound-learnings`](./skills/compound-learnings/SKILL.md) | Distill root causes and review findings into `docs/learnings/` and `CONSTITUTION.md` with pruning | After non-trivial bug fixes, blocker reviews, or production surprises |
| [`improve-architecture`](./skills/improve-architecture/SKILL.md) | Git churn analysis, shallow-module detection, deletion test, and refactor proposals | Periodic architecture health audits before major expansion |

### 4. Documentation Tooling, Meta-Eval & Handoff
| Skill | Purpose | When to Trigger |
| --- | --- | --- |
| [`docs-portal-and-drift`](./skills/docs-portal-and-drift/SKILL.md) | Docs scaffold (`minimal`/`full`), 6 JSON catalogs + TC cross-checks, offline HTML/SVG portal builder & verifier | Bootstrapping, validating, or building structured docs and offline portals |
| [`write-and-eval-skill`](./skills/write-and-eval-skill/SKILL.md) | TDD-inspired skill authoring, rationalization pressure-testing, portable linter, and bootstrap assets | Creating, refactoring, or auditing agent skills |
| [`agent-handoff`](./skills/agent-handoff/SKILL.md) | Verifiable handoff brief (git state, active contracts, evidence, open decisions, authz limits) | Pausing work, switching agents/sessions, or safely packaging skills |

## End-to-End Walkthrough Example

See [examples/url-shortener-feature/README.md](./examples/url-shortener-feature/README.md) for a complete, runnable vertical feature covering specs, ADR, diagram, RTM, ticket (`tasks/TICKET-001.md`), `STATE.md`, deep-module code + TDD tests, catalog validation, and offline portal output.

## Quickstart & Installation

### Codex plugin with namespaced skills

SoftwareSkill is available as a Codex plugin through the [local marketplace](./.agents/plugins/marketplace.json). The plugin groups all 17 skills under the `softwareskill` namespace. After installation, type `$softwareskill:` in the Codex skill picker or use an explicit name such as `$softwareskill:diagnose-bug`.

From the repository root, register the marketplace and install the plugin when you want to enable it:

```bash
codex plugin marketplace add .
codex plugin add softwareskill@softwareskill-local
```

### Standalone skills

Requires **Node.js 18+** (zero external npm dependencies).

```bash
# List available skills
node scripts/install-skills.mjs --list

# Install into Antigravity global (~/.gemini/config/skills)
node scripts/install-skills.mjs --target antigravity-global

# Install into a project workspace and wire the fenced router block directly into AGENTS.md (or CLAUDE.md / GEMINI.md)
node scripts/install-skills.mjs --target workspace --workspace /path/to/project --with-bootstrap --wire-rules AGENTS.md

# Other presets: --target codex | claude | cursor | custom --dest <dir>
```

The installer marks each skill it installs and backs up replaced or removed files in `.skill-backups/` next to the skills folder. A same-named user-owned skill requires `--force`. The installer validates targets before publishing changes and restores previous files if publication fails.

`--with-bootstrap` creates a standalone router. `--wire-rules <file>` manages a fenced block and preserves surrounding user rules. Both managed routers follow the installed suite skills across later installs and uninstalls. When the last suite skill is removed, the installer removes the standalone router and the fenced block.

Cross-harness bootstrap templates ship inside `write-and-eval-skill`: [AGENTS_BOOTSTRAP.md](./skills/write-and-eval-skill/assets/bootstrap/AGENTS_BOOTSTRAP.md) (Fast, Standard, and Full Paths, paired-skill chains, and misrouting diagnosis) and [session-start-hook.example.json](./skills/write-and-eval-skill/assets/bootstrap/session-start-hook.example.json).

## Bundled CLI Utilities

```bash
# Docs workspace scaffold, catalog/TC drift check, offline HTML/SVG portal build & integrity check
node skills/docs-portal-and-drift/scripts/scaffold-docs.mjs --target ./docs --project "My System" --profile full
node skills/docs-portal-and-drift/scripts/validate-catalogs.mjs --docs ./docs --strict
node skills/docs-portal-and-drift/scripts/build-portal.mjs --docs ./docs --out ./docs/portal
node skills/docs-portal-and-drift/scripts/check-portal.mjs --portal ./docs/portal --strict

# Isolated Git worktree helper
node skills/git-worktree-and-slices/scripts/worktree-helper.mjs create --repo . --name slice-01
node skills/git-worktree-and-slices/scripts/worktree-helper.mjs status --repo .
node skills/git-worktree-and-slices/scripts/worktree-helper.mjs clean --repo . --name slice-01 --delete-branch

# Portable skill linter (also works on your own skills after install)
node skills/write-and-eval-skill/scripts/lint-skills.mjs --skills ./skills --strict
```

Inside skill instructions, commands are written as `node <skill-dir>/scripts/...`, where `<skill-dir>` is the installed folder containing that `SKILL.md`.

## Repository Validation, Tests, Routing Eval & Benchmarks

```bash
npm run validate
npm test
npm run eval:routing
npm run benchmark
```

- CI workflow: [.github/workflows/ci.yml](./.github/workflows/ci.yml).
- Routing evaluation (40 prompts covering all 17 skills, the Fast Path, the Standard Path, and escalation out of it): [benchmarks/routing-eval/README.md](./benchmarks/routing-eval/README.md).
- Benchmark report: [benchmarks/BENCHMARK_REPORT.md](./benchmarks/BENCHMARK_REPORT.md) contains a **self-assessed** 14-dimension capability rubric comparing this suite against 7 popular GitHub repositories (`obra/superpowers`, `mattpocock/skills`, `garrytan/gstack`, `bmad-code-org/BMAD-METHOD`, `EveryInc/compound-engineering-plugin`, `github/spec-kit`, `trailofbits/skills`), measured latency/token/fault-injection metrics, and 7 head-to-head empirical evaluation scenarios (`S1`–`S7`, where `S7` tests the Standard Path and escalation out of it) in [benchmarks/scenarios/SCORING_PROTOCOL.md](./benchmarks/scenarios/SCORING_PROTOCOL.md).
- First blind head-to-head LLM trial (`n = 1` per arm, comparing no skills `78`, previous `software-engineering-workflow` `88`, and v2.2 `90` out of `100`): [benchmarks/results/llm-trials-2026-11-28.md](./benchmarks/results/llm-trials-2026-11-28.md).
- Ready-to-distribute packaged bundle of all 17 verified skills: [se-skills-bundle/README.md](./se-skills-bundle/README.md) (regenerable via `npm run package:bundle`).

## Core Engineering Guardrails
- **No domain lock-in:** Stack, database, auth provider, and deployment choices always derive from project requirements.
- **Lean code & reuse before building:** Prefer existing repo helpers, standard library APIs, or one vetted library over hand-rolled infrastructure, while rejecting duplicate or heavyweight dependencies for trivial helpers. For web UI/CSS/browser API implementation, `tdd-implement`, `review-and-verify`, and the session router conditionally pair with Google's [`modern-web-guidance`](https://github.com/GoogleChrome/modern-web-guidance) (and `chrome-extensions`) when installed in the harness.
- **Honest verification claims:** Strictly separate `Planned`, `Local verified`, `Integration verified`, `Production technical verified`, and `UAT accepted`.
- **Honest standards claims:** Distinguish *Referenced*, *Partial alignment*, *Scoped conformance*, and *Certified*.
- **Respect authorization boundaries:** Design, grilling, review, exploratory QA, release planning, and handoff never silently authorize deployments, external purchases, pushes, merges, or production mutations.
