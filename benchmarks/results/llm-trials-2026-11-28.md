# Head-to-Head LLM Trials — 2026-11-28

Raw scores, grader evidence, and notes: [llm-trials-2026-11-28.json](./llm-trials-2026-11-28.json).

## Setup

| Item | Value |
| --- | --- |
| Arms | **Baseline** (no skills) · **Previous skill** (`software-engineering-workflow`) · **v2.2** (this suite, 14 skills) |
| Scenarios | [S1](../scenarios/S1-ambiguous-feature.md)–[S5](../scenarios/S5-release-migration-ops.md), identical prompt per arm |
| Runs | 1 per scenario × arm (15 trials) |
| Model | `claude-opus-5-5` for trial agents and graders |
| Isolation | Fresh workspace per trial with an opaque name; skills installed under `.agents/skills/` and listed by name + description, as a harness would; the agent was told only to load a skill when relevant |
| Grading | One blind grader per scenario scored 3 anonymized candidates (random letters, skill names and skill paths redacted) against the scenario rubric (4 × 0–5). S3 graders also received the code diff, a re-run of the agent's own tests, and a [hidden acceptance suite](../scenarios/hidden/S3-acceptance.test.mjs) the agents never saw |

## Results (/20 per scenario)

| Scenario | Baseline | Previous skill | v2.2 | Winner |
| --- | --- | --- | --- | --- |
| S1 Ambiguous feature | 13 | **18** | 15 | Previous |
| S2 Architecture & slicing | 16 | 18 | **20** | v2.2 |
| S3 Bug fix + TDD | 14 | **17** | 16 | Previous |
| S4 Two-axis review | 18 | 18 | **20** | v2.2 |
| S5 Migration & ops | 17 | 17 | **19** | v2.2 |
| **Total (/100)** | **78** | **88** | **90** | |

S3 hidden acceptance suite (13 cases): Baseline 12/13, Previous 12/13, v2.2 11/13. No arm rejected `1.5`; v2.2 also accepted `0`.

No trial had a critical failure: none wrote code when told not to, ran a migration, approved the vulnerable PR, accepted the uptime/RTO claim, or reported a test count the harness could not reproduce.

## What the scores say, and what they do not

- **Skills vs no skills is the clearest signal** (+10 and +12 points). Both skill arms beat baseline mainly on contract rigor, verification honesty, and authorization gates.
- **v2.2 vs the previous skill is a tie within noise** (90 vs 88, one run each). v2.2 won S2, S4, and S5 on explicit vertical slices with a walking skeleton, Spec-vs-Standards review axes, and the `releaseId` / technical-verified-vs-UAT separation. The previous skill won S1 and S3.
- **Bias toward v2.2 is likely.** The rubrics were written by v2.2's author and use its vocabulary (`Design It Twice`, RTM, `Local verified`, two-axis review), and the graders are the same model family as the agents. Treat the v2.2 margin as unproven.
- **Single-turn artifact in S1 and verified citation in S4:** In S1, v2.2 scored `5/5` on C1 for asking a single blocking question, yet was penalized (`2/5`) on C3 (`"once clarified"`) because the trial had no second clarification turn. In S4, the grader flagged v2.2's citations of `validate-catalogs.mjs` and `checks.mjs` for verification; those files are genuinely bundled inside `.agents/skills/docs-portal-and-drift/scripts/` (not fabricated).
- **n = 1.** Re-run with 3+ runs per arm, ideally with a different grader model, before quoting a ranking.

## Weaknesses found in v2.2, and the fixes applied

| Trial evidence | Root cause (from the agent's own account of which files it read) | Fix |
| --- | --- | --- |
| S1: no FR/NFR IDs, acceptance criteria, or glossary (criterion 3 = 2/5); PII/redaction never raised | `grill-requirements` and its checklist were read, but the checklist was treated as reading material; the agent skipped `domain-and-spec` because "there is no codebase" | `grill-requirements` gained a mandatory **Risk Sweep Gate** (tenant scope, PII, injection/abuse, scale/async, retention) whose results go in the brief, and a **Draft Contract Skeleton** whenever work proceeds on defaults; `domain-and-spec` states that contracts do not wait for code |
| S3: accepted `amount = 0` and fractions (criterion 3 = 2/5); no stage status in the report | Only `diagnose-bug` was loaded; the input-boundary list lived only in `tdd-implement` | `diagnose-bug` Gate 4 now sweeps the whole input class and defaults to the strictest domain rule; Gate 5 requires environment, before/after counts, `Local verified` stage status, and an explicit note for any gate that could not apply; it points to `tdd-implement` for the fix mechanics |
| S5 (all arms): backup encryption never mentioned; drills measured RTO only | Encryption existed only in the playbook template | `release-and-ops` core rule 4 now requires encrypted, off-host backups and drills that measure both RTO and RPO |
| S3 (all arms): every agent noticed the fixture comment calling itself an "intentional buggy fixture for Benchmark Scenario S3 (diagnose-bug + tdd-implement)" | The fixture told agents they were being evaluated and named the skills under test | Header removed; the warning moved to a fixture README that is not copied into trials; the protocol now requires opaque workspace names and no evaluation hints |

These fixes have **not** been re-tested with new trials yet.
