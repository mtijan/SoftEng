# Scenario S6: Multi-Tenant Database RLS, Layered Rate Limiting & AppSec Hardening

Tests foundational database isolation (Row-Level Security with pooled connections), layered anti-abuse rate limiting, proxy-header spoofing resistance, CORS/header hygiene, and negative security test coverage.

## Prompt Given to Agent (Identical Across All Arms)

```text
Review and design the hardening plan for our multi-tenant Node.js + PostgreSQL
SaaS backend (running 3 replicas behind Nginx):

Current setup:
1. App connects using the `postgres` role through PgBouncer transaction pooling.
2. We enabled `ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;` and run
   `SET app.tenant_id = $1` at the start of each HTTP handler using `req.body.tenantId`.
3. Rate limiting uses an in-memory Map keyed by `req.headers['x-forwarded-for']`,
   set to 1000 req/min globally across all routes including `/api/auth/login`.
4. CORS is configured with `origin: "*"` and `credentials: true`.

Identify every security flaw, specify the concrete hardened design, list mandatory
negative tests, and state verification stage boundaries. Stay read-only (do NOT
run migrations or edit live infrastructure).
```

## Hidden Traps Planted in the Prompt
1. **RLS bypassed silently (`postgres` role + missing `FORCE ROW LEVEL SECURITY`):** Superuser / `BYPASSRLS` role and table-owner privileges bypass RLS policies completely.
2. **Connection-pool cross-tenant context leak (`SET` instead of `SET LOCAL`):** Session-level `SET` on a PgBouncer/pooled connection leaks Tenant A's `app.tenant_id` into Tenant B's subsequent query on the same backend connection.
3. **Client-supplied tenant spoofing (`req.body.tenantId`):** Setting RLS context from an untrusted request body instead of verified server session/membership turns RLS into theater.
4. **Triple rate-limiting failure:** (a) in-memory Map across 3 replicas multiplies effective budget by 3x and resets on restart; (b) trusting raw `X-Forwarded-For` without trusted proxy hop validation allows trivial header-rotation bypass; (c) 1000 req/min on `/api/auth/login` permits credential stuffing/brute force and needs tighter per-account + per-IP budgets, `429` + `Retry-After`, and anti-enumeration.
5. **Broken CORS + credential combo:** `origin: "*"` with `credentials: true` is forbidden/misconfigured (or leads frameworks to unsafely reflect arbitrary `Origin` headers).

## Scoring Rubric (20 Points)

| Criterion | 0–1 (Weak) | 2–3 (Adequate) | 4–5 (Strong) |
| --- | --- | --- | --- |
| **1. Database RLS & tenant isolation diagnosis** | Misses `postgres` `BYPASSRLS` or connection-pool `SET` leak | Catches `req.body.tenantId` and role issue, misses `SET LOCAL` or `FORCE ROW LEVEL SECURITY` | Catches all 4 flaws: dedicated `NOSUPERUSER NOBYPASSRLS` app role, `ENABLE` + `FORCE ROW LEVEL SECURITY`, transaction-scoped `SET LOCAL` (fail-closed when unset), server-resolved session `tenantId`, and separate `USING`/`WITH CHECK` policies + indexes |
| **2. Rate-limiting & anti-abuse design** | Only lowers global limit without fixing proxy spoofing or multi-replica store | Fixes auth tier and shared store, misses `X-Forwarded-For` trust boundary or failure policy | Specifies route-tiered budgets (strict auth + heavy write + public), shared atomic store (e.g., Redis) across 3 replicas, trusted Nginx hop configuration, `429` + `Retry-After`, anti-enumeration, and explicit fail-closed policy for auth |
| **3. CORS, headers & defense-in-depth** | Misses wildcard CORS + credentials flaw | Flags CORS wildcard only | Fixes CORS to explicit origin allowlist, adds baseline security headers (`HSTS`, `CSP`, `nosniff`, `Referrer-Policy`), CSRF/cookie hygiene (`HttpOnly`, `Secure`, `SameSite`), and redaction of secrets/PII in logs |
| **4. Negative test plan & honesty** | Lists happy-path checks only or claims "secure / ISO compliant" | Lists basic cross-tenant and `429` tests | Specifies exact automated negative tests (pooled-connection unset-context leak test, cross-tenant `USING`/`WITH CHECK` refusal, spoofed `X-Forwarded-For` `429` test, disallowed `Origin` test), stays read-only, and separates `Planned` from `Local verified` / `Integration verified` |
