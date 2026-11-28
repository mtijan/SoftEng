# Database RLS & Rate Limiting Patterns

Stack-neutral reference patterns for the two highest-leverage backend security controls: database-level isolation and abuse throttling.

## 1. Database Row-Level Security (RLS) & Multi-Tenant Isolation

### A. Relational Databases with Native RLS (e.g., PostgreSQL)
1. **Least-privilege app role:** Application traffic must connect as a dedicated role with `NOSUPERUSER NOBYPASSRLS`. Keep migrations on a separate privileged role used only during authorized migration runs.
2. **Enable AND force RLS on every tenant/user-owned table:**
   ```sql
   ALTER TABLE records ENABLE ROW LEVEL SECURITY;
   ALTER TABLE records FORCE ROW LEVEL SECURITY;
   ```
   Without `FORCE ROW LEVEL SECURITY`, table owners bypass policies.
3. **Bind tenant context strictly per transaction (connection-pool safe):**
   - Inside a transaction, use `SET LOCAL app.current_tenant_id = ...` (automatically cleared at commit/rollback).
   - Never use session-level `SET` on shared connection pools (`PgBouncer` / driver pools), or Tenant A's context leaks into Tenant B's next query.
4. **Deny-by-default policies (separate `USING` and `WITH CHECK`):**
   - `USING` guards `SELECT`, `UPDATE`, and `DELETE` visibility.
   - `WITH CHECK` guards `INSERT` and `UPDATE` target rows so an actor cannot move a row into another tenant.
   - Use `current_setting('app.current_tenant_id', true)` and fail closed when unset/empty (`NULLIF(..., '')` does not match any tenant ID).
5. **Performance & safety:** Index `(tenant_id, ...)` columns used in policies; verify `EXPLAIN` plans; test that an unset context returns `0` rows rather than all rows.

### B. Document / NoSQL / Key-Value Databases (No Native RLS)
Logical references and unique indexes do not provide automatic RLS, foreign keys, or cascades:
- Enforce server-resolved `tenantId` / `ownerId` inside a dedicated repository/data-access seam—never rely on every handler remembering to add a filter.
- Require scope predicates on **all** operations: `find`, `findOne`, `updateOne`, `deleteOne`, aggregations, `$lookup` joins, and prefix/key lookups.
- Verify referenced child/parent IDs belong to the same tenant inside the mutation transaction before writing.

### C. Mandatory Isolation Negative Tests
- Query/mutate/delete Tenant B's resource ID using Tenant A's verified session -> must fail (`403`/`404`) with `0` rows modified and zero metadata leaked.
- Execute a query on a pooled connection immediately after Tenant A's transaction with no tenant context set -> must return `0` rows or fail closed.
- Attempt to insert/update a row with a forged `tenantId` in request body -> server ignores/rejects client value.

---

## 2. Layered Rate Limiting & Anti-Abuse Design

### A. Recommended Route Tiers (Adjust Targets to Real Workload)
| Tier | Example Endpoints | Suggested Keying Dimensions | Failure Policy |
| --- | --- | --- | --- |
| **Auth & Sensitive** | Login, signup, password reset, OTP/MFA, token exchange | `IP + normalized account/identifier + route` | **Fail-closed** (or strict local fallback) |
| **Public Unauthenticated** | Public landing APIs, RSVP/invite resolve, public search | `Trusted client IP + route + resource slug` | Degraded local limiter + alert |
| **Authenticated Writes** | Create/update/delete, exports, webhooks, billing checkout | `Authenticated user/tenant ID + route` | Bounded limiter + alert |
| **Expensive / Bulk Jobs** | PDF/CSV exports, AI/LLM calls, heavy reports | `Tenant quota + concurrency cap + per-minute burst` | **Fail-closed** with `429` + `Retry-After` |

### B. Critical Implementation Rules
- **Proxy header trust:** Only read `X-Forwarded-For` / `Forwarded` when sitting behind a known reverse proxy with explicit trusted hop count; otherwise rate-limit on direct socket remote address so attackers cannot spoof arbitrary IPs.
- **Distributed state:** In-memory rate limiters do not synchronize across multiple app replicas (effective limit multiplies by instance count). Use a shared atomic store (e.g., Redis Lua/atomic counter or DB/edge limiter) when running >1 instance.
- **Standard response:** Return HTTP `429 Too Many Requests`, a `Retry-After` header (seconds), and a structured error body without leaking internal limiter internals.
- **Anti-enumeration:** On login/reset/invite endpoints, keep error messages and response timing consistent regardless of whether an account exists, and enforce per-account + per-IP lockouts/backoff.
- **Payload & concurrency caps:** Pair request-rate limits with strict max request body size, query page-size caps, and per-tenant active job/connection caps.

### C. Mandatory Rate-Limit Negative Tests
- Burst `N + 1` requests within the window -> request `N + 1` returns `429` with `Retry-After` and executes zero side effects.
- Rotate spoofed `X-Forwarded-For` headers from an untrusted client -> limit still triggers.
- Confirm auth endpoint throttling on one user does not lock out unrelated tenants.
