---
name: release-and-ops
description: >-
  Plan and verify safe software releases, backward-compatible schema migrations
  (expand-and-contract), release readiness checks, health/smoke verification,
  observability, incident triage, and backup/restore separation. Use before
  staging/production releases, schema changes, or operational handoffs; never
  execute production deploys or destructive mutations without explicit user
  authorization.
---

# Release and Operations

Ship changes safely without breaking running traffic, corrupting persistent data, or conflating application rollback with database recovery.

## Core Rules

1. **Authorization hard gate:** Designing a release plan, migration script, or runbook NEVER authorizes deploying to staging/production, running production migrations, provisioning infrastructure, or rotating live secrets. Require explicit user approval for every live operation.
2. **Expand-and-contract migrations:** Never ship a breaking schema drop/rename in the same release as application code still reading the old shape. Split breaking schema changes across backward-compatible phases: **Expand -> Dual-Write/Backfill -> Switch Reads -> Contract**.
3. **App rollback is NOT database restore:** Rolling back a container image or binary only restores code; it does not undo committed data mutations. Keep database backup/restore as a distinct, tested procedure.
4. **Backups without restore drills are unverified:** Never claim RPO/RTO targets are met until an actual restore drill onto an isolated target confirms data integrity and measures both recovery time (RTO) and data-loss window (RPO). Backups must be encrypted and stored off-host, in a separate failure domain from the primary.
5. **Artifact & stage honesty:** Every deployment must expose an immutable artifact/revision identifier (`releaseId`). Keep `Local verified`, `Integration verified`, `Production technical verified`, and `UAT accepted` strictly separated.

## Workflow

### Step 1: Assess Release & Migration Risk
Consult [release-and-migration-playbooks.md](./references/release-and-migration-playbooks.md):
- Classify the release impact: stateless code only, config/env change, additive schema migration, destructive/backfill schema migration, or external integration change.
- Verify secret and configuration readiness across target environments (zero hardcoded credentials, explicit env var validation at startup).

### Step 2: Build the Release Readiness Checklist
Before any staging or production rollout, confirm:
- **Contracts & tests:** Impacted `FR`/`NFR` and `TC` are `Local verified` (and `Integration verified` where staging exists) with recorded commands and commit SHA.
- **Migration safety:** Pre-migration backup strategy, dry-run tested on realistic non-production data, lock/downtime impact assessed, and rollback/forward-fix decision documented.
- **Health & observability:** Health/readiness endpoint reports `releaseId` and dependency readiness without leaking secrets; structured logs, error alerts, and key latency/error metrics are mapped.

### Step 3: Execute Authorized Rollout & Smoke Verification
Only when explicitly authorized by the user:
1. Build or identify the immutable release artifact (`releaseId` / commit SHA).
2. Confirm fresh consistent backup (database + external object/file storage if coupled) before applying migrations.
3. Run additive migrations, deploy artifact, and verify `/health` / readiness reports the expected `releaseId`.
4. Run minimal non-destructive smoke checks covering critical paths and record timestamp, environment, command, and actual result in the project's verification log (`14_Verification.md` in the `full` docs profile, `04_Verification.md` in `minimal`).

### Step 4: Rollback, Recovery & Post-Release Sync
- If smoke fails: stop rollout, execute the pre-agreed **app rollback** or **forward-fix** path, and never blindly restore a stale DB backup without evaluating data-loss impact (RPO).
- Update the operations runbook (`13_Operations.md` in the `full` profile; the `minimal` profile has none, so record it in the verification log or the release notes) and the verification log with actual observed evidence; route any production surprise or near-miss to `compound-learnings`.

## Anti-Patterns to Reject
- "It is only staging, no need to ask" — every live operation needs explicit authorization.
- Dropping or renaming a column in the same release as code that still reads it.
- "We can always roll back" for a release with a destructive migration — app rollback never undoes committed data changes.
- Claiming RPO/RTO targets are met because backups exist, without a restore drill.
- Marking `Production technical verified` from a green CI build, or `UAT accepted` from smoke checks.
- Restoring a stale backup over production during an incident without evaluating the data-loss window.
