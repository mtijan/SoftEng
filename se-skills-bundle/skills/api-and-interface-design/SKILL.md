---
name: api-and-interface-design
description: >-
  Design stable REST, GraphQL, RPC, and module interfaces applying Hyrum's Law,
  the One-Version Rule, consistent error envelopes, boundary validation for
  untrusted third-party responses, pagination, PATCH semantics, input/output
  separation, and atomic idempotency keys. Use when creating or evolving
  endpoints, payload shapes, or retry-safe write operations.
---

# API and Interface Design

Design stable, predictable public interfaces—REST endpoints, GraphQL/RPC schemas, event payloads, component props, and module boundaries—that make correct usage easy and misuse hard.

## Core Principles

1. **Contract first:** Define typed input/output schemas, status codes, error shapes, and invariants before writing handler or consumer code.
2. **Hyrum's Law:** Every observable behavior (field ordering, error text, timing, undocumented quirks) becomes a de facto contract once consumers rely on it. Expose intentionally, hide implementation internals, and plan deprecations upfront (pair with `release-and-ops` for safe rollout/removal).
3. **The One-Version Rule & additive evolution:** Avoid forcing consumers to juggle parallel API versions and diamond dependency conflicts. Extend interfaces with optional additive fields rather than mutating field types or removing existing fields.
4. **Consistent error semantics:** Use one machine-readable error envelope across every endpoint. Keep the repository's existing envelope (for example RFC 9457 `application/problem+json`) when it has one; only for a new API with no convention default to `{ error: { code, message, details? } }`. Map statuses consistently (`400`, `401`, `403`, `404`, `409`, `422`, `429`, `500`) without leaking internal traces. Never mix throw, `null`, and `{ error }` patterns across sibling operations.
5. **Validate at trust boundaries only:** Validate external inputs at API routes, form handlers, env/config loaders, and **every third-party API response (always untrusted data)**. Trust typed internal calls after boundary validation rather than re-validating the same payload at every internal layer.
6. **Honour idempotency keys atomically:** Accepting `Idempotency-Key` is a promise that retries are safe. Derive keys from *intent* (never `randomUUID()` or timestamps per attempt), claim atomically via a unique constraint (never `SELECT` then `INSERT`), verify the request payload hash (fail loudly on mismatch), choose an explicit in-flight duplicate policy (`409 Conflict`, bounded wait, or `202` + status URL), record intent before external calls (3 outcomes: success, failure, *unknown*), and set key retention TTL longer than the longest retry/DLQ/dispute chain.

## Workflow

Consult [api-patterns-and-idempotency.md](./references/api-patterns-and-idempotency.md) for concrete REST/typed interface examples, idempotency implementation patterns, rationalization rebuttals, and the full verification checklist.

### Step 1: Lock Resource, Naming & Type Contracts
- **REST resource conventions:** Follow the repository's established naming, casing, and enum style first. Without one, default to plural nouns without verbs (`/api/tasks`, `/api/tasks/:id`, `/api/tasks/:id/comments`), consistent casing across query params and JSON fields, `is`/`has`/`can` booleans, and `UPPER_SNAKE` enums.
- **List endpoints:** Paginate from day one (explicit page/cursor, page size cap, deterministic sort order, and explicit filter parameters).
- **Partial updates:** Prefer `PATCH` (update only supplied fields) over forcing full-object `PUT` replacements unless full replacement semantics are required.
- **Input/Output separation & type safety:** Keep caller input DTOs distinct from server-generated output models (`id`, `createdAt`, `updatedAt`, `createdBy`) to prevent mass assignment; use discriminated unions for state variants and branded/nominal IDs to prevent swapping ID types.

### Step 2: Specify Boundary Validation & Failure Behavior
- Define strict schema validation at every ingress boundary and every third-party response parser before logic or rendering consumes it.
- Map every failure path (invalid syntax, semantic validation failure, unauthenticated, forbidden, not found, duplicate/version conflict, rate limited, upstream timeout) to the single standard error envelope.
- Pair with `security-hardening` for server-side authorization/IDOR, RLS/tenant scoping, rate limiting, and SSRF controls.

### Step 3: Design Retry-Safe Writes & Idempotency
- Mark every state-changing endpoint as either idempotency-key protected or explicitly documented as unsafe to retry.
- Verify the storage backing enforces atomic uniqueness (`INSERT` with unique key constraint -> conflict handler), hashes the canonical request body, defines in-flight duplicate behavior, persists intent before external side effects, and retains keys past maximum queue/DLQ replay windows.

### Step 4: Contract Gate & Handoff
Before handing off to `security-hardening`, `spec-to-plan`, or `tdd-implement`:
- Every endpoint/interface has typed input/output contracts, a single error envelope, boundary validation (including third-party responses), pagination on lists, additive compatibility, and verified idempotency semantics.
- Hand off to `tdd-implement` to lock contracts, negative validation, and concurrent duplicate-key race tests before or alongside implementation, then `review-and-verify` for audit.

## Anti-Patterns & Red Flags
- Returning different response or error shapes conditionally across endpoints, or introducing this skill's default envelope or naming style next to the one the repository already uses.
- Using verbs in REST paths (`/api/createTask`, `/api/getUsers`) or shipping unpaginated list endpoints.
- Consuming third-party API responses without schema validation and sanitization.
- Breaking existing fields (renaming, changing types, removing) instead of adding optional fields with a deprecation plan.
- Implementing idempotency with `SELECT` followed by `INSERT` (TOCTOU race condition).
- Generating idempotency keys from per-attempt UUIDs or timestamps, or collapsing distinct intents into keys like `${userId}:${amount}`.
- Silently replaying a prior response when the same idempotency key is reused with a different request payload.
- Letting a concurrent duplicate proceed because the first in-flight request looks slow, or setting key TTL shorter than DLQ/retry retention.
