# Software Engineering Skills v2.4 — Benchmark Report

- **Generated:** `2026-11-28` (`v2.4.0`, evolution `v2.0` -> `v2.1` -> `v2.2` -> `v2.3` -> `v2.4`); every measured number in Section 2 comes from the run at `2026-11-28T14:44:58Z`
- **Measured Environment:** `win32` (`x64`), Node.js `v22.23.4`, `0` external npm dependencies
- **Raw Measured Artifact:** [results/latest-benchmark.json](./results/latest-benchmark.json)
- **Rubric Source:** [rubric-matrix.json](./rubric-matrix.json)
- **Routing Eval Suite:** [routing-eval/README.md](./routing-eval/README.md)
- **Packaged Bundle:** [se-skills-bundle/README.md](../se-skills-bundle/README.md)
- **Reproduce Commands:** `npm run eval:routing && npm run benchmark`

## Methodology & Scope Boundaries

To prevent inflated or ambiguous claims, this benchmark strictly separates four evidence layers:

1. **Automated Quantitative Measurements (`Local verified`):** Deterministically measured by [run-benchmark.mjs](./run-benchmark.mjs) (context footprint across all 17 skills, 8 CLI cold-start operations, 25-case catalog + portal fault injection, and S3 + S7 fixture baselines) and [run-routing-eval.mjs](./routing-eval/run-routing-eval.mjs) (40-prompt routing & overlap audit).
2. **Structured Capability Rubric (`Self-assessed`):** 14 weighted engineering dimensions (0–5 scale, total weight 100) comparing **SE Skills v2.4** against **7 popular open-source GitHub skill repositories** based on their public documentation.
3. **End-to-End Walkthrough & Bundle Verification (`Local verified`):** Runnable feature [examples/url-shortener-feature/](../examples/url-shortener-feature/README.md) verified against `node --test`, `validate-catalogs.mjs --strict`, `build-portal.mjs`, and `check-portal.mjs --strict`; exported bundle [se-skills-bundle/](../se-skills-bundle/README.md) verified standalone with `lint-skills.mjs --strict`.
4. **Head-to-Head LLM Trials (first run 2026-11-28 on v2.2, `n = 1`):** Five scenarios ([S1](./scenarios/S1-ambiguous-feature.md)–[S5](./scenarios/S5-release-migration-ops.md), plus new [S6](./scenarios/S6-security-rls-ratelimit.md) and [S7](./scenarios/S7-standard-path-proportionality.md)) scored via [SCORING_PROTOCOL.md](./scenarios/SCORING_PROTOCOL.md). First results: Baseline `78`, previous skill (`software-engineering-workflow`) `88`, v2.2 `90` out of `100`. Details and caveats are in [llm-trials-2026-11-28.md](./results/llm-trials-2026-11-28.md). Post-fix and v2.4 (`S6`, `S7`) live LLM trials have not been run yet.

---

## 1. Comparative Rubric Standings vs 7 Popular GitHub Suites (14 Dimensions)

> **Self-assessed.** Every score below, including the competitors', was assigned by this suite's author from public documentation. It is not an independent review and not an empirical measurement of agent behavior; only head-to-head live trials ([SCORING_PROTOCOL.md](./scenarios/SCORING_PROTOCOL.md) and `--export-blind` in [routing-eval/](./routing-eval/README.md)) can show whether these skills actually change outcomes. Note also that specialist suites like `trailofbits/skills` intentionally optimize for deep security auditing rather than full-SDLC product planning, so their total cross-SDLC score is lower despite scoring `5.0` on Security Hardening.

| Rank | Framework / Repository | Core Philosophy | Weighted Score (/100) | Avg (/5.0) |
| --- | --- | --- | --- | --- |
| 1 | **SE Skills v2.4 (This Repo)** | Full-SDLC 17-skill pipeline (grilling, specs/delta/ISO, architecture/32 diagrams, API & interface contracts, RLS & rate-limit security hardening, slices/tickets/`STATE.md`, worktrees/TDD, review, exploratory QA, release/ops, compound learning) + zero-dep drift, routing eval & offline portal tooling | **97.5** | **4.86** |
| 2 | [`obra/superpowers`](https://github.com/obra/superpowers) | Gated execution workflow with auto-triggering hooks, git worktrees, TDD, and subagent execution | **78.9** | **3.96** |
| 3 | [`bmad-code-org/BMAD-METHOD`](https://github.com/bmad-code-org/BMAD-METHOD) | Multi-persona Agile AI team orchestration (Analyst, PM, Architect, Scrum Master, Dev, Adversarial QA) | **77.6** | **3.86** |
| 4 | [`mattpocock/skills`](https://github.com/mattpocock/skills) | Composable senior-engineer ergonomics: grilling, deep modules, ticket graphs, TDD, two-axis review | **77.4** | **3.86** |
| 5 | [`garrytan/gstack`](https://github.com/garrytan/gstack) | Role-based virtual engineering team slash commands (`/office-hours`, `/review`, `/qa`, `/ship`) | **77.1** | **3.86** |
| 6 | [`EveryInc/compound-engineering-plugin`](https://github.com/EveryInc/compound-engineering-plugin) | Institutional learning loop compounding bugs and reviews into persistent repo memory | **73.1** | **3.68** |
| 7 | [`github/spec-kit`](https://github.com/github/spec-kit) | Spec-Driven Development CLI treating formal specifications as the primary source of truth | **69.6** | **3.46** |
| 8 | [`trailofbits/skills`](https://github.com/trailofbits/skills) | Security-specialist vetted skills for vulnerability auditing, secure coding, and CI/supply-chain security | **63.7** | **3.18** |

### Dimension-by-Dimension Matrix (0–5 Scale)

| Dimension (Weight) | SE v2.4 | Superpowers | Matt Pocock | GStack | BMAD | Compound | Spec-Kit | Trail of Bits | Delta vs Best Peer |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Requirements & Brownfield Deltas (8%) | **5.0** | 4.0 | 5.0 | 4.5 | 5.0 | 3.5 | 5.0 | 2.0 | `0.0` |
| Architecture, Depth & 32 Diagrams (8%) | **5.0** | 3.5 | 4.5 | 4.0 | 4.5 | 3.5 | 4.0 | 2.5 | `+0.5` |
| Security Hardening: RLS, Rate Limit & AppSec (8%) | **5.0** | 3.0 | 3.0 | 3.5 | 3.0 | 3.0 | 2.5 | **5.0** | `0.0` |
| Traceability, ISO & Audit Discipline (8%) | **5.0** | 3.5 | 3.0 | 2.5 | 4.0 | 3.0 | 4.0 | 3.0 | `+1.0` |
| Execution: TDD, Slices & Tickets (8%) | **5.0** | 5.0 | 5.0 | 4.0 | 4.0 | 4.0 | 3.5 | 2.5 | `0.0` |
| Systematic Debugging Rigor (7%) | **5.0** | 5.0 | 4.5 | 4.0 | 3.5 | 4.5 | 2.5 | 4.0 | `0.0` |
| Code Review & Honest Verification (8%) | **5.0** | 5.0 | 4.5 | 4.5 | 4.5 | 4.5 | 3.5 | 4.5 | `0.0` |
| Exploratory App QA & Quality Playbooks (7%) | 4.5 | 3.0 | 3.0 | **5.0** | 3.5 | 3.0 | 2.5 | 4.0 | `-0.5` |
| Release, Migrations & Recovery Ops (7%) | **5.0** | 3.0 | 2.5 | 4.0 | 3.5 | 3.0 | 2.5 | 2.5 | `+1.0` |
| Drift Detection, Example & Docs Tooling (7%) | **5.0** | 2.5 | 3.0 | 2.5 | 3.5 | 3.0 | 4.5 | 2.0 | `+0.5` |
| Git Worktrees & Parallel Subagents (6%) | 4.5 | **5.0** | 4.5 | 3.5 | 4.5 | 3.5 | 3.0 | 2.0 | `-0.5` |
| Institutional Learning / Compound Loop (6%) | 4.5 | 3.5 | 3.5 | 3.5 | 3.0 | **5.0** | 3.0 | 2.5 | `-0.5` |
| Rules Wiring, Routing Eval & Meta-Testing (6%) | 4.5 | **5.0** | 3.5 | 4.0 | 4.0 | 4.0 | 4.0 | 3.5 | `-0.5` |
| Context Efficiency, Zero-Dep & Offline (6%) | **5.0** | 4.5 | 4.5 | 4.5 | 3.5 | 4.0 | 4.0 | 4.5 | `+0.5` |

---

## 2. Measured Quantitative Performance (SE Skills v2.4)

### A. Context Footprint & Progressive Disclosure Evolution
Token counts use the explicit heuristic `ceil(bytes / 4)` for English Markdown.

| Metric | v2.0 (10) | v2.2 (14) | v2.3 (15) | v2.4 (17) |
| --- | --- | --- | --- | --- |
| Total modular skills | `10` | `14` | `15` | **`17`** |
| Average `SKILL.md` length | `52.6` lines (~`971` tok) | `60.5` lines (~`1,184` tok) | `60.5` lines (~`1,199` tok) | **`60.9` lines (~`1,360` tok)** |
| Always-loaded frontmatter metadata (all skills) | ~`895` tokens | ~`1,302` tokens | ~`1,412` tokens | ~**`1,679` tokens** |
| Total `SKILL.md` body tokens | ~`9,711` tokens | ~`16,582` tokens | ~`17,982` tokens | ~**`23,127` tokens** |
| Total tokens offloaded to `references/` | ~`9,428` (`49.3%`) | ~`12,497` (`43.0%`) | ~`14,930` (`45.4%`) | ~**`20,905` (`47.5%`)** |
| Single-skill activation savings vs monolithic load | `90.3%` | `91.5%` | `92.1%` | **`93.1%`** |

Per-skill breakdown (`v2.4`):

| Skill | `SKILL.md` Lines | Est. `SKILL.md` Tokens | Frontmatter Tokens | Reference Files | Est. Reference Tokens |
| --- | --- | --- | --- | --- | --- |
| `agent-handoff` | 48 | 890 | 83 | 1 | 658 |
| `api-and-interface-design` | 57 | 1,609 | 104 | 1 | 2,388 |
| `compound-learnings` | 56 | 994 | 97 | 1 | 627 |
| `design-architecture` | 69 | 1,837 | 97 | 2 | 2,739 |
| `diagnose-bug` | 64 | 1,415 | 86 | 0 | 0 |
| `docs-portal-and-drift` | 72 | 1,457 | 94 | 1 | 1,129 |
| `domain-and-spec` | 65 | 1,420 | 115 | 3 | 3,146 |
| `exploratory-qa` | 57 | 1,178 | 110 | 2 | 1,857 |
| `git-worktree-and-slices` | 73 | 1,260 | 101 | 1 | 596 |
| `grill-requirements` | 68 | 1,790 | 107 | 1 | 1,512 |
| `improve-architecture` | 58 | 1,283 | 99 | 0 | 0 |
| `release-and-ops` | 55 | 1,221 | 111 | 1 | 752 |
| `review-and-verify` | 72 | 1,584 | 86 | 1 | 1,060 |
| `security-hardening` | 54 | 1,394 | 124 | 2 | 2,355 |
| `spec-to-plan` | 58 | 1,147 | 84 | 1 | 1,209 |
| `tdd-implement` | 55 | 1,530 | 83 | 0 | 0 |
| `write-and-eval-skill` | 54 | 1,118 | 98 | 1 | 877 |

The session router ([AGENTS_BOOTSTRAP.md](../skills/write-and-eval-skill/assets/bootstrap/AGENTS_BOOTSTRAP.md), installed as `SKILL_ROUTER.md`) is not counted above. It is ~`2,125` tokens and is loaded every session when wired into `AGENTS.md`/`CLAUDE.md`/`GEMINI.md`; the Standard Path section and its two misrouting lines account for ~`540` of them.

### B. Operational Tooling Latency (Cold-Start, 3 Runs, 8 Operations)

| CLI Operation | Min (ms) | Median (ms) | Max (ms) |
| --- | --- | --- | --- |
| `scaffold-docs.mjs --profile minimal` (5 docs + 6 catalogs + diagram) | 87.51 | **89.46** | 99.34 |
| `scaffold-docs.mjs --profile full` (18 docs + 6 catalogs + diagram) | 106.05 | **113.88** | 120.75 |
| `validate-catalogs.mjs --strict` (18 docs + 6 catalogs + TC/evidence/SVG checks) | 111.37 | **111.89** | 112.71 |
| `build-portal.mjs` (18 offline zero-CDN HTML pages + inline SVG) | 122.65 | **124.89** | 134.76 |
| `check-portal.mjs --strict` (18 HTML pages, links, SVGs, unsafe markup, print, no-JS) | 144.92 | **145.43** | 150.38 |
| `install-skills.mjs --with-bootstrap` (17 skills + scripts + markers + `SKILL_ROUTER.md`) | 324.10 | **325.24** | 329.38 |
| `worktree-helper.mjs` (`create` + `status` + `clean` on real Git repo) | 632.77 | **653.22** | 682.18 |
| `validate-skills.mjs` (17 skills via portable `lint-skills.mjs`, 59 MD files, 24 ESM scripts) | 1,595.37 | **1,738.16** | 1,747.97 |

### C. Catalog & Portal Fault-Injection Accuracy (25 Cases)
- **Confusion Matrix:** `TP = 19`, `TN = 6`, `FP = 0`, `FN = 0`
- **Precision:** `1.00` | **Recall:** `1.00` | **F1:** `1.00`

### D. Skill-Routing Static Audit, End-to-End Tests & Packaged Bundle
- **Routing audit (`npm run eval:routing`):** **PASS** — `17/17` skills mapped in `AGENTS_BOOTSTRAP.md` and covered in `40` prompts (`37` skill, including `4` standard-path and `2` escalation, + `3` fast-path); deterministic lexical baseline **`Top-1 32/37 (86.5%)`**, **`Top-3 35/37 (94.6%)`**, **`Fast-Path 3/3 (100.0%)`**, `0` high description overlaps (`>= 0.45` Jaccard), declared follow-up routes `31/31`, `0` forbidden routes, `0` forbidden top-1 matches. The drop from `100%` is expected and comes only from the 6 new prompts, which are phrased without trigger keywords: both escalation prompts miss the top 3, and 3 of the 4 standard-path prompts rank `tdd-implement` second or third, but none ranks a forbidden planning skill first. A lexical matcher cannot read escalation triggers; these cases are meant for live trials.
- **End-to-end test suite (`npm test`):** **`20/20` PASS** (including anti-bloat & reuse-before-build guardrail coverage, and a check that the Standard Path's steps and every escalation trigger survive full and partial router installs).
- **Packaged release folder (`se-skills-bundle/`):** Generated via `npm run package:bundle`, byte-identical to `skills/` (`diff -rq` clean apart from installer markers), and verified standalone via `lint-skills.mjs --skills ./se-skills-bundle/skills --strict` (**PASS**, `17` skills).
- **Scenario fixture baselines:** S3 `quota.test.mjs` **PASS** (`177.53 ms`); S7 `tasks.test.mjs` **PASS** (`183.53 ms`). The S7 hidden suites were checked against reference implementations kept outside the repository: S7a scores `3/20` on the unmodified fixture, `20/20` on a correct implementation, `16/20` when `Date.parse` is trusted for calendar validity, and `19/20` when a `RangeError` escapes; S7b fails only for an email-only lookup that returns several workspaces' tasks.

---

## 3. Summary of v2.4 Upgrades & Remaining Honest Boundaries

### Added in v2.4
1. **Foundational Security Engineering (`security-hardening`):** Added 16th skill [security-hardening](../skills/security-hardening/SKILL.md) with [rls-and-rate-limiting-patterns.md](../skills/security-hardening/references/rls-and-rate-limiting-patterns.md) (PostgreSQL `ENABLE`/`FORCE ROW LEVEL SECURITY`, non-`BYPASSRLS` app role, connection-pool-safe `SET LOCAL`, NoSQL explicit tenant scope, layered rate limiting, trusted proxy hop / `X-Forwarded-For` anti-spoofing, `429` + `Retry-After`) and [appsec-controls-checklist.md](../skills/security-hardening/references/appsec-controls-checklist.md) (OWASP ASVS companion + STRIDE threat model + negative tests), plus Scenario [S6](./scenarios/S6-security-rls-ratelimit.md).
2. **Anti-Bloat & Reuse-Before-Build Guardrails:** Embedded an explicit build-vs-reuse hierarchy (`existing repo helper -> standard library -> installed manifest package -> one small vetted library -> minimal custom code`) plus duplicate/heavyweight dependency hygiene across `design-architecture`, `security-hardening`, `tdd-implement`, `review-and-verify`, `improve-architecture`, `compound-learnings` (`CONSTITUTION.md` template), and `AGENTS_BOOTSTRAP.md`, verified by `test-suite.mjs`.
3. **Routing Precision Tuning:** Refined `grill-requirements` and `domain-and-spec` frontmatter descriptions after `eval:routing` caught 2 misses, bringing the original 31 skill prompts to `31/31 (100.0%)` with `0` overlap warnings (see Section 2D for the current 40-prompt result).
4. **Standalone Release Folder (`se-skills-bundle/`):** Packaged all 17 verified skills + `SKILL_ROUTER.md` + `README.md` into [se-skills-bundle/](../se-skills-bundle/README.md) after passing all tests.
5. **API & Interface Design (`api-and-interface-design`):** 17th skill covering Hyrum's Law, the One-Version Rule, one error envelope per API, boundary validation of third-party responses, pagination, `PATCH`, and atomic idempotency keys. Its naming and error-envelope defaults apply only where the repository has no established convention.
6. **Consistency fixes:** One set of file-size review signals across `design-architecture`, `tdd-implement`, `review-and-verify`, and `improve-architecture` (UI components ~300 lines, service/domain modules ~500 lines, functions ~60 lines); `exploratory-qa` and `release-and-ops` now name the verification log for both docs profiles (`14_Verification.md` in `full`, `04_Verification.md` in `minimal`).
7. **Standard Path (router Step 1):** A middle lane between the Fast Path and the full pipeline. A contained change with clear intent gets at most three blocking questions, a short Mini-Spec (goal, out of scope, 1–5 pass/fail acceptance criteria, failure cases, files, verification commands), `tdd-implement`, and `review-and-verify`. Seven escalation triggers send it to the Full Path, including mid-task. `tdd-implement` accepts the Mini-Spec as the contract, `review-and-verify` flags a missed escalation as **Major**, the Antigravity workflow guide carries the same lane, and Scenario [S7](./scenarios/S7-standard-path-proportionality.md) (fixture, rubric, and hidden suites) measures it. Escalation triggers never name a skill, so a partial install cannot drop them.

### Remaining Honest Boundaries
- **The Standard Path is untested on live agents:** Scenario S7 is ready but has not been run. Whether it saves effort on S7a without losing safety on S7b is still unknown.
- **Live LLM re-tests & live skill-selection trials:** Static routing audit and `n = 1` v2.2 LLM trials do not replace multi-run (`n >= 3`) live agent trials against real competitor suites (`obra/superpowers`, `mattpocock/skills`, `garrytan/gstack`, `trailofbits/skills`) across different grader model families.
- **Specialist tools:** Dedicated headless browser automation (`gstack`), deep smart-contract/binary/CI security auditors (`trailofbits/skills`), and vendor IDE plugin marketplaces retain narrow specialist advantages where intended.
