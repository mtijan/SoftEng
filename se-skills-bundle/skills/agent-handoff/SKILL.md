---
name: agent-handoff
description: >-
  Create a concise, verifiable cross-agent handoff brief capturing active
  contracts, preserved git changes, executed verification evidence, stage
  statuses, open decisions, and explicit authorization boundaries. Use when
  pausing work, switching agents/sessions, or packaging skills safely.
---

# Agent Handoff

Transfer engineering context cleanly across sessions or agents without dumping raw chat transcripts, leaking secrets, or losing contract alignment.

## Core Rules

1. **Snapshot reality, not memory:** Run `git status` and inspect actual modified files before writing a handoff. Never copy historical dates, commit hashes, or pass counts from an earlier session.
2. **State authorization limits explicitly:** Separate actions already authorized by the user from actions still requiring approval (deployments, pushes/merges, purchases, migrations, external messages).
3. **Preserve untouched user work:** Explicitly list pre-existing modified or untracked files that the next agent must preserve.
4. **Respect repository ignore rules:** Never force-add ignored agent artifacts (`.agents/`, `AGENTS.md`, local skills, `.cache/`) or alter `.gitignore` unless the user explicitly asks.
5. **Zero secret leakage:** Never include `.env` contents, API tokens, credentials, private keys, browser profiles, or real customer PII in handoff briefs or packaged skill archives.

## Workflow

### Step 1: Collect Current Workspace State
- Identify workspace root, current branch, HEAD commit hash, and `git status --short`.
- List active contract documents (`GLOSSARY.md`, `SRS`, `ADR`, `RTM`, catalogs) and which `FR`/`NFR`/`TC` IDs were touched.

### Step 2: Fill the Handoff Brief
Use the structured template in [handoff-and-packaging.md](./references/handoff-and-packaging.md) covering:
1. **Workspace & Objective:** Root context and exact authorized scope.
2. **Active & Replaced Decisions:** Contracts currently in force and any superseded decisions with rationale.
3. **Changes Made & Work to Preserve:** Exact file paths modified in this session vs pre-existing user changes.
4. **Actual Verification Evidence:** Commands executed, environment, timestamp, revision, pass/fail output, and explicit list of checks not run or blocked.
5. **Stage Status:** Separate `Planned`, `Local verified`, `Integration verified`, `Production technical verified`, and `UAT accepted`.
6. **Next Concrete Step & Open Decisions:** Immediate next slice/skill to invoke, dependencies, and blockers.

### Step 3: Cross-Agent Portability Check (When Transferring Skills)
When moving or packaging skills for another agent runtime (Antigravity, Codex, Claude Code, Cursor), verify:
- Every skill folder is self-contained (`SKILL.md` + relative `references/` + `scripts/`), with zero hardcoded machine-specific absolute paths.
- Packaged archives contain only skill instructions, metadata, templates, and scripts—never `.env`, databases, build caches, or transcripts.

## Anti-Patterns to Reject
- "I remember the state from earlier in this session" — re-run `git status` and re-read the files; memory is not evidence.
- Copying test counts or "all green" from an earlier run instead of the output of a command executed for this brief.
- Pasting the raw chat transcript or full diffs instead of filling the structured brief.
- Writing "next agent can push/deploy" when the user never authorized it.
- Omitting pre-existing user changes because "they are not part of my task" — those are exactly what the next agent may overwrite.
