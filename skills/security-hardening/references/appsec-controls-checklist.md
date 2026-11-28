# Foundational Application Security Checklist (OWASP ASVS Companion)

Use this checklist alongside `ISO/IEC 27001`, `27002`, `27034`, and `27701` (explicitly labeling OWASP ASVS as a non-ISO practical companion). Verify every applicable item with code inspection and automated negative tests.

## 1. Authentication, Session & Access Control
- [ ] Passwords hashed with modern memory-hard KDF (`Argon2id` preferred, or `scrypt` / high-cost `bcrypt`); never MD5/SHA-1/unsalted SHA-256.
- [ ] Session cookies set `HttpOnly`, `Secure`, `SameSite=Lax` (or `Strict`), explicit expiration, and rotation on login/privilege change.
- [ ] State-changing cookie-authenticated endpoints enforce CSRF protection (`Origin`/`Referer` check + CSRF token or custom non-simple header).
- [ ] Every endpoint checks **both** authentication (who) and authorization (role + object ownership/tenant scope) on the server (defends BOLA/IDOR and BFLA).
- [ ] Request deserializers allowlist writable fields explicitly to prevent mass assignment (`isAdmin`, `tenantId`, `entitlement` cannot be injected via body).

## 2. Injection, Output & File/Export Defense
- [ ] All SQL/NoSQL/LDAP/OS commands use parameterized bindings or safe typed builders—zero raw string interpolation of user input.
- [ ] HTML/SVG output escapes untrusted strings by default; forbid inline event handlers (`on*=`), `javascript:` URLs, and raw `innerHTML` on user data.
- [ ] CSV/spreadsheet exports neutralize formula-injection prefixes (`=`, `+`, `-`, `@`, tab, CR).
- [ ] File uploads enforce size limits, server-side MIME/magic-byte verification, randomized storage keys (prevent path traversal), and non-executable download headers (`Content-Disposition: attachment`, `X-Content-Type-Options: nosniff`).

## 3. SSRF, Webhooks & External Integrations
- [ ] Outbound user-supplied URLs allow only `https:` (or explicitly justified `http:`) and block loopback (`127.0.0.0/8`, `::1`), RFC1918 private ranges, link-local/cloud metadata (`169.254.169.254`), and unsafe redirects.
- [ ] SSRF validation runs **both** at registration time and at connect time on the resolved IP (prevents DNS rebinding).
- [ ] Inbound webhooks verify cryptographic signatures using constant-time comparison (`crypto.timingSafeEqual`) plus timestamp replay window (`<= 5 min`), and verify server-side order/amount state before granting entitlements.

## 4. Transport, Headers & CORS
- [ ] HTTPS enforced in production with HSTS (`Strict-Transport-Security`), plus `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `X-Frame-Options` / `frame-ancestors`, and a least-privilege `Content-Security-Policy`.
- [ ] CORS uses an explicit origin allowlist; never combine `Access-Control-Allow-Origin: *` with `Access-Control-Allow-Credentials: true`, and never blindly reflect untrusted `Origin` headers.

## 5. Secrets, PII, Logging & Supply Chain
- [ ] Zero secrets/keys committed to Git (verified via `.gitignore` and secret scanning); startup validates required secret env vars without printing their values.
- [ ] Logs and error responses redact bearer tokens, session IDs, password hashes, API keys, and unnecessary PII; sensitive tokens never travel in URL query parameters.
- [ ] Encrypted backups stored off-host with separate key management; dependency/CVE scans (`npm audit` / `pip-audit` / ecosystem scanner) and pinned CI actions checked before release.

## 6. Lightweight Threat Model Table (STRIDE)

| Threat Category | Example Scenario | Control | Negative Test (`TC`) | Status |
| --- | --- | --- | --- | --- |
| **Spoofing** | Forged session or webhook signature | Signed token/cookie + constant-time HMAC check | `TC-SEC-01` | `Planned` |
| **Tampering** | Mass assignment or payload-changed replay | Strict schema allowlist + idempotency payload hash | `TC-SEC-02` | `Planned` |
| **Repudiation** | Unattributed privileged deletion | Tamper-evident audit log with actor, resource, timestamp | `TC-SEC-03` | `Planned` |
| **Information Disclosure** | Cross-tenant read via RLS gap or leaky logs | `FORCE ROW LEVEL SECURITY` + log redaction | `TC-SEC-04` | `Planned` |
| **Denial of Service** | Brute-force login or expensive export flood | Layered rate limiter (`429`) + body/concurrency caps | `TC-SEC-05` | `Planned` |
| **Elevation of Privilege** | Client sends `role: "admin"` or accesses admin route | Server-derived role + deny-by-default authz middleware | `TC-SEC-06` | `Planned` |
