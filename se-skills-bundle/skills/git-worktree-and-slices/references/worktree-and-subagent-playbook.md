# Worktree Isolation & Parallel Subagent Playbook

## 1. Pre-Fan-Out Disjoint Ownership Checklist

Before running two or more slices in parallel subagents, verify every item:

- [ ] Shared contracts (`FR`/`NFR`, `GLOSSARY.md`, shared types, DB schema migrations, API interfaces) are already committed on the base branch.
- [ ] Slice dependency graph has no circular dependencies (`SLICE-A` does not wait on files modified by `SLICE-B`).
- [ ] Each slice lists an explicit **Owned Paths** set with zero file overlap.
- [ ] Shared registry files (for example `package.json`, router indexes, catalog JSONs) are assigned to **one** integration step after parallel workers finish—never edited concurrently by multiple workers.
- [ ] Each worker runs in its own isolated Git worktree (`worktree-helper.mjs create`).
- [ ] Each worktree has its own dependency install and local config (worktrees do not share `node_modules/`, virtualenvs, build output, or ignored `.env` files).

## 2. Subagent Slice Dispatch Brief Template

```markdown
## Slice Assignment: `<SLICE-ID>`

- **Worktree Path:** `<path>`
- **Branch:** `<branch-name>`
- **Base Commit:** `<short-sha>`
- **Covered Contracts:** `<FR-xxx, API-xxx, TC-xxx>`
- **Owned Files (Allowed to Edit):** `<explicit paths or directories>`
- **Read-Only / Do Not Edit:** `<shared files outside this slice>`

### Execution Rules
1. Install dependencies and recreate local config in this worktree, then confirm baseline tests pass before editing.
2. Follow `tdd-implement` (Red -> Green -> Refactor on public seams).
3. Do not push, merge, or modify files outside Owned Files.
4. Report exact commands run, actual test output, git diff summary, and any discovered contract gaps.
```

## 3. Branch Finishing Decision Matrix

| Authorized Option | Required Pre-Checks | Actions |
| --- | --- | --- |
| **Keep open** | Verification logged | Leave worktree intact; hand off via `agent-handoff` |
| **Merge locally** | Clean working tree, tests pass after rebase/merge | Fast-forward or merge into base branch, re-run verification, remove worktree |
| **Push / PR** | Explicit user authorization to push | Push branch to remote, provide review summary + evidence ledger |
| **Discard** | Explicit user confirmation to drop unmerged work | `clean --name <slug> --delete-branch` (add `--force` only if the user confirmed dropping unmerged work) |
