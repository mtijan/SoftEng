---
name: security-hardening
description: >-
  Design, implement, and audit foundational application and database security
  controls including database Row-Level Security (RLS) and tenant isolation,
  layered rate limiting and anti-abuse budgets, server-side authorization and
  IDOR defense, injection and SSRF mitigation, secret/PII hygiene, and security
  headers/CORS. Use when designing auth or multi-tenant data stores, hardening
  APIs before release, or conducting a focused security audit.
---

# Security Hardening

Build defense-in-depth directly into data access, API boundaries, and runtime configuration—never rely on UI hiding, client-supplied IDs, or default permissive settings.

## Core Rules

1. **Enforce tenant and owner isolation in depth:** On relational databases supporting native Row-Level Security (for example PostgreSQL), enable `ROW LEVEL SECURITY` and `FORCE ROW LEVEL SECURITY` with deny-by-default policies scoped to transaction-local session context (`SET LOCAL`), using a non-`BYPASSRLS` app role. On databases without native RLS (document/key-value/graph stores), enforce server-derived tenant/owner predicates on every query, update, delete, lookup, and aggregation.
2. **Never trust client-supplied identity or proxy headers:** Derive actor identity, roles, and tenant scope strictly from verified server sessions or signed tokens. Trust `X-Forwarded-For` / client IP headers only from explicitly configured reverse proxies.
3. **Rate-limit every public, auth, and expensive boundary:** Apply layered limits (IP + account/tenant + route tier) with stricter budgets on login, password reset, OTP/MFA, webhook/export, and unauthenticated endpoints. Return `429 Too Many Requests` with `Retry-After` and constant-shape anti-enumeration responses.
4. **Validate at every trust boundary:** Enforce strict input schemas, payload size limits, parameterized queries, output encoding, safe file/export handling, and two-stage SSRF protection (registration check + connect-time resolved IP egress check).
5. **Zero secret or PII leakage:** Never commit secrets, log raw tokens/passwords/unredacted PII, pass bearer/RSVP tokens in URL query strings, or enable wildcard CORS (`*`) with credentials.
6. **Prove controls with negative tests:** A security control is `Planned` until automated negative tests (cross-tenant IDOR, RLS bypass attempt, `429` threshold, malformed/injection input, SSRF internal IP) actually run and pass (`Local verified` / `Integration verified`).

## Workflow

### Step 1: Map Trust Boundaries & Threat Surface
- Identify actors, untrusted inputs, multi-tenant data stores, external egress points, and sensitive assets (credentials, tokens, PII, billing/entitlement state).
- Classify applicable standards via `domain-and-spec` (`ISO/IEC 27001`, `27002`, `27034`, `27701`, plus OWASP ASVS as an explicit non-ISO companion).

### Step 2: Harden Data Isolation (RLS / Scope) & Rate Limits
Consult [rls-and-rate-limiting-patterns.md](./references/rls-and-rate-limiting-patterns.md):
- **Database RLS / Scope:** Lock down app DB role permissions (no `SUPERUSER`/`BYPASSRLS`), scope pooled connections with transaction-local `SET LOCAL` context, add indexes on policy columns, and verify zero cross-tenant reads/writes.
- **Rate Limiting & Anti-Abuse:** Define route-tier buckets (auth, write, public read, heavy compute), shared backing store for multi-instance apps, explicit fail-closed vs fail-open policy, and proxy-trust configuration.

### Step 3: Apply Foundational AppSec Controls
Walk through [appsec-controls-checklist.md](./references/appsec-controls-checklist.md) covering:
- Authentication, session cookies (`HttpOnly`, `Secure`, `SameSite`), CSRF, and object-level authorization (BOLA/IDOR, mass assignment).
- Parameterized data access, XSS/CSP/CSV-formula neutralization, SSRF DNS-rebinding defense, and upload hardening.
- Password hashing (`Argon2id`/`scrypt`/`bcrypt`), constant-time HMAC verification, TLS/encryption at rest, security headers, strict CORS, and dependency/CI supply-chain checks.

### Step 4: Lock With Negative Security Tests & Evidence
- Add failing negative tests first (`tdd-implement`) for every critical invariant: cross-tenant read/write/delete, spoofed scope ID, rate-limit `429` trigger, invalid/spoofed proxy header, unsafe URL/SSRF target, and secret-free log assertion.
- Run tests and record exact commands, environment, commit SHA, and stage status (`Local verified` only from local runs; never claim `ISO 27001 certified` from code controls).

## Anti-Patterns to Reject
- Enabling RLS while connecting the application as a `SUPERUSER` or `BYPASSRLS` role (silently disables every policy).
- Setting session-wide `SET app.tenant_id` on a pooled database connection without transaction-local `SET LOCAL` or reset (leaks Tenant A's context to Tenant B's next request).
- Trusting raw `X-Forwarded-For` from untrusted clients to key rate limits (lets attackers bypass limits by rotating a header).
- Using UI visibility or a client-sent `tenantId` / `role` field as authorization instead of server-side membership checks.
- Configuring `Access-Control-Allow-Origin: *` alongside `Access-Control-Allow-Credentials: true`, or reflecting arbitrary `Origin` headers.
- Hand-rolling custom cryptography, JWT/signature verification, password hashing, HTML sanitizers, or distributed rate-limit plumbing instead of using vetted standard libraries or maintained security packages.
- Claiming a system is "secure" or "ISO compliant" without negative test evidence and documented gaps.
