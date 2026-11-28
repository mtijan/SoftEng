# Handoff Template & Cross-Agent Packaging Guide

## 1. Structured Handoff Brief Template

Fill every field from verified workspace state. Mark genuinely unavailable items as `Not run` or `N/A` with a reason.

```markdown
## Agent Handoff Brief

- **Workspace / Project:** `<project name & relative root>`
- **Git Branch & Commit:** `<branch> @ <short-sha> (<clean|dirty>)`
- **Authorized Scope:** `<what the user authorized vs explicitly excluded>`
- **Impacted Contract IDs:** `<FR-xxx, NFR-xxx, ADR-xxx, TC-xxx>`

### Active Contracts & Decision Changes
- **Active baseline:** `<paths to active spec, glossary, ADRs, catalogs>`
- **Decisions changed/superseded:** `<old -> new + rationale, or None>`

### File Changes
- **Modified in this session:** `<list of paths>`
- **Pre-existing user changes to preserve:** `<list of paths or None>`

### Executed Verification Evidence
- **Environment & Timestamp:** `<OS, runtime, YYYY-MM-DD HH:MM TZ>`
- **Commands & Actual Results:**
  - `<command>` -> `<exit code, exact pass/fail summary>`
- **Checks Not Run / Blocked:** `<what was skipped or blocked and why>`
- **Evidence Artifacts:** `<paths to logs/reports>`

### Stage Status
- **Design baseline:** `<Planned | Baseline for Review | Approved>`
- **Local verified:** `<Yes (scope) | Partial | No>`
- **Integration verified (integration or staging env):** `<Yes | No | N/A>`
- **Production technical verified:** `<Yes | No | N/A>`
- **UAT accepted:** `<Yes | No | N/A>`

### Next Steps & Open Decisions
- **Immediate next action / skill:** `<concrete next slice or skill>`
- **Dependencies / Blockers:** `<external inputs or failures>`
- **Open user decisions:** `<unresolved commercial/product/architecture questions>`
```

## 2. Prompt Starter for Receiving Agent

```text
Continue this project from the Handoff Brief below.
Inspect git status and the referenced active contracts before making edits.
Preserve existing user changes. Align impacted contracts before changing
behavior, keep diffs minimal, and report only newly executed verification
evidence with stage separation.

Current task: [insert exact next slice and authorized actions]
```

## 3. Safe Packaging Checklist (ZIP / Repo Transfer)
- Include only: `SKILL.md`, `references/`, `scripts/`, `examples/`, `resources/`, and optional agent metadata.
- Exclude strictly: `.env*`, credentials/tokens, local databases, `node_modules/`, `.git/`, browser profiles, private chat transcripts, and project operational data.
- Confirm zero hardcoded user-home or OS-specific absolute paths (drive-rooted or home-directory paths) exist inside skill instructions or scripts.
