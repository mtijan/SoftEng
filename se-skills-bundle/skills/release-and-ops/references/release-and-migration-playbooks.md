# Release, Migration & Recovery Playbooks

## 1. Expand-and-Contract Zero-Downtime Migration Pattern

Use this 4-step sequence whenever renaming columns/fields, changing data types, splitting entities, or tightening constraints on a live database:

| Phase | Database / Storage Change | Application Code Change | Safe Rollback? |
| --- | --- | --- | --- |
| **1. Expand** | Add new nullable field/table/index (online/non-blocking) | No breaking read switch yet; still serves old shape | Yes (app & DB compatible) |
| **2. Dual-Write & Backfill** | Idempotent batched backfill with invariant count check | Write both old & new shapes; read old shape (or fallback) | Yes (old shape still current) |
| **3. Switch Reads** | Verify parity counts (`0` mismatches) | Read new shape with monitored fallback; keep dual-write briefly | Yes (flip read flag back) |
| **4. Contract** | Drop legacy column/field in a **subsequent** release | Remove dual-write and legacy fallback code | Forward-fix / backup restore only |

Never run Phase 1 and Phase 4 in the same deployment on live traffic.

## 2. Release Readiness Gate Checklist

| Gate | Requirement | Evidence Needed |
| --- | --- | --- |
| **Build & Revision** | Immutable artifact tied to exact git commit (`releaseId`) | CI artifact / image digest + commit SHA |
| **Test Baseline** | Impacted unit, integration, authz negative, and migration dry-run tests pass | Recorded commands, exit codes, timestamp |
| **Config & Secrets** | Required env vars validated at boot; zero secrets committed or logged | Env manifest check (keys only, never values) |
| **Pre-Release Backup** | Consistent DB backup + coupled object/media storage versioning confirmed | Backup ID, timestamp, storage location |
| **Health & Smoke** | Readiness probe verifies `releaseId` + critical dependency connectivity | Executed smoke command + HTTP/CLI output |
| **Rollback Plan** | Explicit app rollback command AND separate DB recovery decision criteria | Documented in `13_Operations.md` |
| **Observability** | Error rate, latency, saturation, and critical failure alerts active | Dashboard / alert verification note |

## 3. Backup & Restore Drill Evidence Template

```markdown
## Restore Drill Record

- **Date & Environment:** `<YYYY-MM-DD, isolated staging/sandbox>`
- **Backup Artifact & Timestamp:** `<backup-id, encrypted off-host location>`
- **Coupled Assets Checked:** `<object storage / media / manifests or N/A>`
- **Measured Restore Duration (RTO actual):** `<minutes>` (Target: `<target>`)
- **Data Freshness Gap (RPO actual):** `<hours/minutes>` (Target: `<target>`)
- **Integrity Verification:** `<row/doc counts, checksums, smoke query results>`
- **Outcome & Follow-ups:** `<PASS | FAIL + defects logged>`
```

## 4. Stage Separation Reminder
- Passing deployment + health/smoke checks establishes **`Production technical verified`** only.
- **`UAT accepted`** requires real business acceptance scenarios executed and signed off by the responsible stakeholder.
