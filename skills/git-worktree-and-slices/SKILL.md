---
name: git-worktree-and-slices
description: >-
  Isolate feature or vertical-slice development in dedicated Git worktrees,
  verify a clean baseline before editing, coordinate parallel subagents only on
  disjoint file scopes, and safely finish or clean up branches with explicit
  user authorization. Use after spec-to-plan before executing multi-slice work
  or whenever workspace isolation is needed.
---

# Git Worktree and Parallel Slices

Isolate active engineering work from the main working tree so experiments, TDD cycles, and parallel vertical slices never corrupt unrelated user changes.

## Core Rules

1. **Isolate before editing non-trivial work:** Create a dedicated Git worktree and branch from a clean base commit before implementing multi-file features or parallel slices.
2. **Verify a clean baseline first:** Run the repository's existing test/build baseline inside the new worktree *before* writing code. Never mix pre-existing broken tests with new slice failures.
3. **Parallelize only disjoint write scopes:** Only dispatch parallel subagents across vertical slices when their dependency edges are clear and their file ownership sets do not overlap. Shared contracts (`GLOSSARY.md`, schemas, shared types) must be locked before fanning out.
4. **Keep worktrees ignored by Git:** Store project-local worktrees under `.worktrees/` (verified in `.gitignore`) or an explicit sibling directory—never accidentally commit a nested worktree directory.
5. **Never push, merge, or force-delete without explicit authorization:** Present clear branch-finishing options and execute only the option the user authorizes.

## Bundled Helper Script

Use the zero-dependency helper in [worktree-helper.mjs](./scripts/worktree-helper.mjs):

```bash
# List active worktrees
node <skill-dir>/scripts/worktree-helper.mjs list --repo .

# Create an isolated worktree under .worktrees/<slug> on branch slice/<slug>
node <skill-dir>/scripts/worktree-helper.mjs create --repo . --name slice-01 --branch slice/01-records

# Check git status across worktrees
node <skill-dir>/scripts/worktree-helper.mjs status --repo .

# Safely remove a clean worktree after finishing
node <skill-dir>/scripts/worktree-helper.mjs clean --repo . --name slice-01
```

Supports `--dry-run` on mutating commands and refuses to remove dirty worktrees unless `--force` is explicitly authorized.

## Workflow

### Step 1: Prepare Isolated Workspace
- Inspect `git status` and `.gitignore` (ensure `.worktrees/` is ignored if using repo-local worktrees).
- Create the slice worktree, then set it up like a fresh clone: install dependencies with the repository's own command (`npm ci`, `pnpm install --frozen-lockfile`, `pip install -r ...`, etc.) and recreate required local config from its example file (`.env.example` -> `.env`) without copying real secrets. Git worktrees share history, not `node_modules/`, virtualenvs, build output, or ignored env files.
- Run the baseline tests inside the worktree; if they fail before any edit, report the pre-existing failure instead of mixing it with slice work.

### Step 2: Sequence or Fan Out Slices
Consult [worktree-and-subagent-playbook.md](./references/worktree-and-subagent-playbook.md):
- **Single-slice / sequential:** Execute inside one worktree using `tdd-implement`.
- **Parallel independent slices:** Confirm each slice owns disjoint files, lock shared interfaces first, spawn one subagent per worktree with an explicit contract brief, and wait for completion without editing overlapping files.

### Step 3: Integrate & Verify
- Run targeted + full affected test suites inside each worktree, then run `review-and-verify` on the resulting diff.
- When integrating multiple parallel slice branches, merge into an integration branch first and re-run the combined verification suite before declaring `Local verified`.

### Step 4: Finish Branch Safely (User Choice Required)
Present the verified summary and ask the user which completion action is authorized:
1. **Keep branch/worktree open** for further review or manual handling.
2. **Merge locally** into target branch and remove the temporary worktree.
3. **Prepare PR/push** (only when user explicitly authorizes pushing to remote).
4. **Discard slice** and clean up worktree + branch with `clean --name <slug> --delete-branch` (unmerged work additionally needs `--force`, and only after explicit user confirmation).

## Anti-Patterns to Reject
- Fanning out parallel subagents before shared contracts, schemas, and types are committed on the base branch.
- Letting two workers edit the same shared file (`package.json`, router index, catalog JSON) concurrently.
- Skipping the baseline run because "main was green yesterday" — a fresh worktree has no installed dependencies or local env files yet.
- Committing the `.worktrees/` folder because nobody checked `.gitignore`.
- Running `clean --force` or `--delete-branch --force` on unmerged work without the user's explicit confirmation.
- Pushing or merging because "the user will obviously want it".
