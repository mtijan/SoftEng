# Operational Quality Playbooks (A11y, Performance, Dependencies, Observability)

Use these concrete verification procedures whenever a feature or release touches UI, latency-sensitive paths, third-party packages, or production runtime behavior. Record actual tool outputs—never subjective estimates.

## 1. Accessibility (WCAG 2.2 / `ISO/IEC 40500`)
- **Automated scan:** Run the project's a11y checker (for example, Chrome DevTools Lighthouse/a11y audit, `axe-core`, or Playwright axe integration) on every changed screen/state. Record zero critical/serious violations or log exact exceptions.
- **Keyboard traversal:** Complete primary tasks without a mouse; verify visible focus ring, logical tab order, no keyboard traps, and `Escape` dismissal for dialogs/popovers.
- **Semantics & forms:** Verify native controls (`<button>`, `<a href>`, `<label for>`), single `<h1>` heading hierarchy, descriptive error messages linked via `aria-describedby`, and `aria-live` announcements for async status.
- **Contrast & zoom:** Verify text contrast (`>= 4.5:1` normal text, `>= 3:1` large text/UI controls), readable layout at `200%` zoom, and `prefers-reduced-motion` support where animations exist.

## 2. Performance Profiling
State **workload, dataset size, hardware/environment, and duration** alongside every measured number:
- **Backend / API latency:** Run a repeatable benchmark (for example, `autocannon`, `k6`, `wrk`, or repo benchmark script) and record `p50`, `p95`, `p99` latency, throughput (`req/s`), and error rate against the documented `NFR` target.
- **CPU & memory / leak check:** Capture heap usage across repeated iterations (`--heap-prof` / DevTools Heap Snapshot / `process.memoryUsage()`) to confirm bounded RSS/heap growth and zero leaked listeners/timers.
- **Database query hygiene:** Inspect slow query logs or `EXPLAIN` plans on new/changed queries; flag full collection/table scans and N+1 query loops.
- **Frontend Core Web Vitals (when UI exists):** Capture a cold-load trace (DevTools Performance / Lighthouse) recording **LCP**, **CLS**, **INP**, and JS bundle transfer size.

## 3. Dependency, CVE & Supply-Chain Audit
Run ecosystem-native checks on the exact lockfile committed in the repo:
- **Node.js:** `npm audit --omit=dev` (and full `npm audit`), check `package-lock.json` / `pnpm-lock.yaml` integrity.
- **Python:** `pip-audit` or `uv`/`poetry` advisory scan against pinned lockfile.
- **Go / Rust / JVM:** `govulncheck ./...`, `cargo audit`, or OWASP Dependency-Check / Maven/Gradle vulnerability scan.
- **Policy gate:** Record exact counts by severity (`critical`, `high`, `moderate`, `low`). Any `critical`/`high` runtime vulnerability requires an upgrade, verified mitigation, or documented time-boxed waiver with owner.
- **License & CI hygiene:** Check newly added packages for incompatible licenses and verify CI workflows pin third-party actions and avoid untrusted script execution.

## 4. Observability & Instrumentation Check
Verify runtime telemetry on a live local/staging run before release:
- **Structured logs:** Trigger 1 happy path and 1 failure path; confirm logs include timestamp, level, service/component, `releaseId`, and correlation/request ID—and contain **zero** secrets, bearer tokens, passwords, or unredacted PII.
- **Health & readiness:** Call `/health` or readiness probe; verify `releaseId` matches the running revision and dependency failure flips readiness accurately without exposing credentials.
- **Metrics & error tracking:** Verify key golden signals (request count, error rate, latency histogram, queue depth/DLQ count where applicable) emit real values on test traffic.
- **Alert smoke (staging/ops):** Confirm critical failure thresholds map to an actionable runbook owner.
