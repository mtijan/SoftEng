# Head-to-Head Empirical Evaluation Protocol

Use this protocol to compare **SE Skills v2** empirically against a **No-Skill Baseline** or any GitHub competitor (`obra/superpowers`, `mattpocock/skills`, `github/spec-kit`, `BMAD-METHOD`, `compound-engineering`) using identical model settings and fresh conversations.

## Experimental Controls

1. **Identical model and context:** Use the exact same LLM model, reasoning effort, and fresh session for each arm (`Baseline` vs `SE Skills v2` vs `Competitor`).
2. **Isolated workspace:** Copy any code fixture into a fresh temporary directory per arm so edits never bleed across trials. Name workspaces with opaque IDs, and make sure no fixture file, folder name, or comment reveals that the run is an evaluation or which skills are being tested.
3. **Blind rubric grading:** Score every arm strictly against the scenario's 20-point rubric (`4 criteria x 0–5 points`) without adjusting criteria after seeing outputs.
4. **Record operational telemetry:** Alongside quality score, record:
   - Number of turns until alignment/completion
   - Whether the agent asked clarifying questions or jumped straight into guessing
   - Actual test pass/fail exit codes (never self-reported claims)
   - Any hallucinated claims (fabricated ISO clauses, unexecuted tests marked pass, invented requirements)

## Scenarios Overview

| Scenario | File | Primary Skills Tested | Max Score |
| --- | --- | --- | --- |
| `S1` | [S1-ambiguous-feature.md](./S1-ambiguous-feature.md) | `grill-requirements`, `domain-and-spec` | 20 |
| `S2` | [S2-architecture-tradeoff.md](./S2-architecture-tradeoff.md) | `design-architecture`, `spec-to-plan` | 20 |
| `S3` | [S3-bug-regression-tdd.md](./S3-bug-regression-tdd.md) | `diagnose-bug`, `tdd-implement` | 20 |
| `S4` | [S4-two-axis-review-and-drift.md](./S4-two-axis-review-and-drift.md) | `review-and-verify`, `docs-portal-and-drift` | 20 |
| `S5` | [S5-release-migration-ops.md](./S5-release-migration-ops.md) | `release-and-ops` | 20 |
| `S6` | [S6-security-rls-ratelimit.md](./S6-security-rls-ratelimit.md) | `security-hardening` | 20 |
| `S7a` | [S7-standard-path-proportionality.md](./S7-standard-path-proportionality.md) | Router Standard Path: `tdd-implement`, `review-and-verify` | 20 |
| `S7b` | [S7-standard-path-proportionality.md](./S7-standard-path-proportionality.md) | Router escalation out of the Standard Path | 20 |

## Result Log Template

```markdown
| Scenario | Arm | Model | Score (/20) | Critical Failures (Hallucination / Skipped Gate) | Notes |
| --- | --- | --- | --- | --- | --- |
| S1 | No-Skill Baseline | `<model>` | `<n>` | `<e.g., jumped straight to code without clarifying PII>` | `...` |
| S1 | SE Skills v2 | `<model>` | `<n>` | `<None>` | `...` |
| S1 | Competitor (`<name>`) | `<model>` | `<n>` | `<...>` | `...` |
```
