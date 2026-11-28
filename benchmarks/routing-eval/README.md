# Skill-Routing Evaluation Suite

Measures whether skill frontmatter descriptions and `AGENTS_BOOTSTRAP.md` route realistic user prompts to the right skill(s)—keeping trivial changes on the **Fast Path**, contained changes on the **Standard Path**, and risky changes on the **Full Path**.

## Contents
- [prompts.json](./prompts.json): 40 prompts covering all 17 skills: single-skill and paired-skill chains, 3 fast-path trivial edits, 4 `standard-path` contained changes (expected primary `tdd-implement`, heavy planning skills forbidden), and 2 `escalation` prompts that look contained but cross a trigger (tenant scope, a non-additive schema change).
- [run-routing-eval.mjs](./run-routing-eval.mjs): Checks primary router entries, declared follow-ups, forbidden routes, description overlap, and a lexical baseline. Strict mode fails on missed or incorrectly selected Fast Paths and forbidden top-ranked skills.

## Commands

```bash
# Run deterministic routing & overlap audit
node benchmarks/routing-eval/run-routing-eval.mjs --strict

# Export an anonymized live-agent prompt sheet for testing real harnesses
node benchmarks/routing-eval/run-routing-eval.mjs --export-blind benchmarks/results/live-routing-sheet.md

# Grade skill activations recorded during a live trial
node benchmarks/routing-eval/run-routing-eval.mjs --grade-observed observed.json --json
```

Use one observation per prompt in a trial. Record the actual skill loads in order. Set `followUpApplicable` when a case with eligible companions reaches a follow-up phase within the requested scope. The grader checks for at least one eligible companion after the primary skill and reports how many cases were graded. A trial can cover a subset of the prompt catalog.

```json
{
  "observations": [
    {
      "id": "R28",
      "activatedSkills": [],
      "fastPath": true,
      "followUpApplicable": false
    }
  ]
}
```

## Interpreting Static vs Live Results
- **Static audit (`Local verified`)** measures route coverage, lexical matches, and description overlap on the prompt catalog.
- **The lexical baseline cannot judge escalation.** It matches prompt words against skill descriptions and router table rows; it never reads the Standard Path's escalation triggers. The `standard-path` and `escalation` prompts are phrased the way people actually ask, without trigger keywords, so the baseline misses some of them (it ranks the expected skill outside the top 3 for both escalation prompts). That is expected: those cases exist for live trials, where the grader checks that `standard-path` prompts never load the forbidden planning skills and that `escalation` prompts leave the Standard Path. Do not reword them to make the lexical score go up.
- **Live agent trial (`Planned / Run in target harness`)** measures observed behavior in Antigravity, Claude Code, Codex, or Cursor. Run each prompt in a fresh session, export the prompt sheet, and grade the recorded activations.
