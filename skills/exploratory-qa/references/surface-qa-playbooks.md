# Surface QA Playbooks & Reproducible Defect Format

Choose only the surfaces that exist in the target application.

## 1. Browser UI Surface
When a browser automation or DevTools tool is available in the host harness, drive the live rendered page directly:
- **Core user journeys:** Complete primary create/read/update/delete flows end-to-end and reload the page to confirm persistence.
- **UI states:** Explicitly trigger **empty**, **loading**, **validation error**, **server 500/offline**, and **unauthorized** states.
- **Responsive layout:** Inspect at `375px` (mobile), `768px` (tablet), and `1440px` (desktop); check overflow, clipped controls, and broken modals.
- **Runtime hygiene:** Verify `0` uncaught console errors, `0` unhandled promise rejections, and no unexpected `4xx`/`5xx` network requests.
- **Keyboard & focus:** Complete the critical journey using `Tab`, `Shift+Tab`, `Enter`, `Space`, and `Escape` only (modals trap focus and restore it on close).

## 2. HTTP API Surface
- **Contract shape:** Verify status codes, headers (`Content-Type`, cache headers), response schema, and pagination bounds.
- **Negative authz & isolation:** Call endpoints with missing token (`401`), wrong role (`403`), and cross-tenant resource IDs (`403`/`404` with zero data leak and zero mutation).
- **Abuse & malformed input:** Send oversized payloads, wrong JSON types, missing required fields, duplicate `Idempotency-Key` with altered payload (`409`), and rapid repeated requests.
- **Error hygiene:** Confirm `500` responses do not leak stack traces, SQL/DB errors, or internal secrets.

## 3. CLI Surface
- **Help & exit codes:** Verify `--help` works, valid commands return `0`, invalid flags/missing inputs return non-zero with actionable `stderr`.
- **Idempotency & safety:** Re-run commands on existing directories/files and confirm destructive actions require explicit `--force` or confirmation; verify `--dry-run` writes zero files.
- **Path & shell edge cases:** Test paths with spaces, relative vs absolute paths, missing parent dirs, and non-TTY/piped output (`--json`).

## 4. Background Jobs & Workers
- **Idempotent retry:** Execute the same job payload twice and confirm no duplicate side effects (double charges, duplicate emails).
- **Failure & dead-letter:** Inject a transient failure (timeout/503) and a permanent failure (invalid payload); confirm backoff retry, bounded attempts, and dead-letter visibility.
- **Graceful shutdown / lease expiry:** Verify an interrupted worker releases or reclaims in-flight jobs without losing or corrupting state.

## 5. Webhooks (Inbound & Outbound)
- **Signature & replay:** Reject invalid signatures, missing timestamps, and expired replay windows; accept valid signed requests.
- **Duplicate & out-of-order delivery:** Replay identical webhook events and deliver an older event after a newer terminal state (for example, `pending` after `paid`); confirm state never regresses.
- **Outbound SSRF & timeout:** Confirm redirects/internal IP targets are blocked and receiver timeouts do not block the calling request path.

## Reproducible Defect Report Template

```markdown
### DEF-XXX: <Concise Defect Title>

- **Severity:** `Blocker | Major | Minor`
- **Surface:** `Browser UI | HTTP API | CLI | Job | Webhook`
- **Linked Contract:** `<FR-xxx / NFR-xxx / TC-xxx or Unspecified>`
- **Environment & Commit:** `<OS, runtime, browser/tool, git-sha>`

#### Reproduction Steps (Exact)
1. `<Exact command, URL, or UI action>`
2. `<Input payload or state>`

#### Expected vs Actual
- **Expected:** `<Observable contract behavior>`
- **Actual:** `<Observed output, status code, console/log excerpt>`
```
