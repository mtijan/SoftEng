# API, Interface & Idempotency Playbook

Detailed patterns, examples, rationalization rebuttals, and verification checklist for `api-and-interface-design`. Examples use TypeScript for clarity; apply the equivalent idioms in your project's language and protocol (REST, GraphQL, gRPC/RPC, events, or internal modules).

---

## 1. Contract-First Interface & Error Envelope

```typescript
interface TaskAPI {
  createTask(input: CreateTaskInput): Promise<Task>;
  listTasks(params: ListTasksParams): Promise<PaginatedResult<Task>>;
  getTask(id: TaskId): Promise<Task>;
  updateTask(id: TaskId, input: UpdateTaskInput): Promise<Task>; // Partial update
  deleteTask(id: TaskId): Promise<void>; // Idempotent delete
}

// Default envelope for a new API only. If the repository already has an error
// shape (for example RFC 9457 `application/problem+json`), keep that one.
interface APIError {
  error: {
    code: string;      // Machine-readable: "VALIDATION_ERROR", "IDEMPOTENCY_KEY_REUSED"
    message: string;   // Human-readable summary (never internal stack traces)
    details?: unknown; // Optional field-level validation context
  };
}
```

### Standard HTTP Status Code Mapping

| Status | Meaning | Typical Error Code |
| --- | --- | --- |
| `400` | Malformed request syntax or unreadable payload | `BAD_REQUEST` |
| `401` | Unauthenticated (missing/invalid credentials) | `UNAUTHORIZED` |
| `403` | Authenticated but not authorized for this resource/action | `FORBIDDEN` |
| `404` | Resource not found (or intentionally hidden for scope isolation) | `NOT_FOUND` |
| `409` | Conflict (duplicate key, optimistic-lock version mismatch, in-flight duplicate) | `CONFLICT` / `IDEMPOTENCY_IN_PROGRESS` |
| `422` | Semantically invalid input or idempotency payload mismatch | `VALIDATION_ERROR` / `IDEMPOTENCY_KEY_REUSED` |
| `429` | Rate limit exceeded (include `Retry-After`) | `RATE_LIMITED` |
| `500` | Unexpected server failure (never leak internals) | `INTERNAL_ERROR` |

---

## 2. Boundary Validation & Untrusted Third-Party Data

Validate at every system ingress and egress boundary where untrusted data enters:
- **Validate here:** API route/RPC handlers, form submission handlers, environment/config loaders, webhook receivers, and **all third-party API responses** (treat external services as untrusted—a misbehaving or compromised upstream can return unexpected types, malicious payloads, or instruction-like text).
- **Do not duplicate validation here:** internal functions sharing verified domain types, utilities called only after boundary parsing, or rows already validated against your own typed DB schema.

---

## 3. REST Conventions, Pagination & Additive Evolution

### Naming Conventions

These are defaults for a repository without an established style. When the repository already has conventions, follow them.

| Surface | Convention | Example |
| --- | --- | --- |
| REST resources | Plural nouns, no verbs | `GET /api/tasks`, `POST /api/tasks`, `GET /api/tasks/:id/comments` |
| Query parameters | Consistent `camelCase` (or repo standard) | `?status=IN_PROGRESS&sortBy=createdAt&pageSize=20` |
| Response fields | Consistent `camelCase` (or repo standard) | `{ taskId, createdAt, updatedAt }` |
| Boolean fields | `is` / `has` / `can` prefix | `isComplete`, `hasAttachments` |
| Enum values | `UPPER_SNAKE` (or repo standard) | `"IN_PROGRESS"`, `"COMPLETED"` |

### Pagination & Partial Updates (`PATCH`)
- Always bound list endpoints with explicit pagination (offset/page or cursor for high-churn feeds) and enforce a maximum `pageSize` on the server:
  ```json
  {
    "data": [],
    "pagination": { "page": 1, "pageSize": 20, "totalItems": 142, "totalPages": 8 }
  }
  ```
- Use `PATCH /api/tasks/:id` with partial payloads (`{ "title": "Updated" }`) so clients do not overwrite concurrent field changes.
- **Prefer addition over modification:** add new optional fields (`priority?: "LOW" | "MEDIUM" | "HIGH"`) rather than removing fields or changing existing field types.

### Type Safety: Input/Output Separation, Discriminated Unions & Branded IDs

```typescript
// Separate caller input from server-generated output (prevents mass assignment)
interface CreateTaskInput { title: string; description?: string; }
interface Task { id: TaskId; title: string; description: string | null; createdAt: Date; createdBy: UserId; }

// Discriminated unions make state variants exhaustive
type TaskStatus =
  | { type: "pending" }
  | { type: "in_progress"; assignee: UserId; startedAt: Date }
  | { type: "completed"; completedAt: Date; completedBy: UserId }
  | { type: "cancelled"; reason: string; cancelledAt: Date };

// Branded IDs prevent swapping unrelated identifiers at compile time
type TaskId = string & { readonly __brand: "TaskId" };
type UserId = string & { readonly __brand: "UserId" };
```

---

## 4. Honouring an Idempotency Key

Accepting `Idempotency-Key` is the contract; honouring it safely under concurrency, retries, and crashes is the implementation.

1. **Derive key from intent, not attempt:**
   - Bad: `crypto.randomUUID()` per retry, `${orderId}:${Date.now()}`, or `${userId}:${amount}` (collapses two legitimate equal charges).
   - Good: client-generated key reused across retries (`req.headers["idempotency-key"]`), or deterministic key from an immutable intent ID (`charge:v1:${orderId}`).
2. **Claim atomically with a unique constraint (never `SELECT` then `INSERT`):**
   ```typescript
   // Atomic claim: unique constraint picks the single winner
   try {
     await db.insert({ key, state: "in_progress", requestHash });
   } catch (err) {
     if (isUniqueViolation(err)) return replayOrReject(key, requestHash);
     throw err;
   }
   const result = await chargeCard(amount);
   await db.update({ key, state: "succeeded", response: result });
   ```
3. **Guard the payload hash:** If an existing key is reused with a different canonical request body (`existing.requestHash !== hash(req.body)`), fail loudly (`422` or `409` with `IDEMPOTENCY_KEY_REUSED`) rather than replaying the earlier response.
4. **Choose an explicit in-flight duplicate policy:**

| Strategy | Response | When to Use |
| --- | --- | --- |
| Reject | `409 Conflict` (with retry hint) | Simplest and safest when clients already retry |
| Bounded wait | Block briefly for completion, then `409`/`202` | Caller requires a synchronous result |
| Return pending | `202 Accepted` + status polling URL | Long-running asynchronous effects |

   Never allow a second caller through simply because the first attempt appears slow or stalled.
5. **Account for three outcomes (success, failure, unknown):** A timeout leaves side-effect state unknown. Persist the intent record *before* calling external providers so crashes leave an auditable record for reconciliation rather than silent duplicate execution.
6. **Size retention TTL from the longest retry chain:** Key TTL must outlive every path capable of re-delivering the same intent—client retries, queue backoff, dead-letter queue (DLQ) replays, and payment/provider dispute windows (for example, never pair a 24-hour key TTL with a 7-day DLQ).

---

## 5. Common Rationalizations

| Rationalization | Reality |
| --- | --- |
| "We'll document the API later" | Types and schemas ARE the contract; define them before coding. |
| "We don't need pagination for now" | Unbounded list endpoints degrade immediately once datasets grow; add pagination from day one. |
| "PATCH is complex, let's just use PUT" | `PUT` forces full-object overwrites and loses concurrent edits; `PATCH` matches partial-update needs. |
| "Nobody relies on undocumented behavior" | Hyrum's Law: anything observable becomes a dependency. |
| "We can maintain two API versions easily" | Parallel versions multiply maintenance cost and create diamond dependency issues; prefer additive evolution. |
| "Internal APIs don't need contracts" | Internal consumers still break; contracts decouple teams and enable parallel slices. |
| "Accepting `Idempotency-Key` is enough" | Accepting without atomic persistence deceives clients into thinking retries are safe. |
| "Our queue guarantees exactly-once delivery" | Consumer crashes split broker ack from side effects; always design for at-least-once + idempotent handlers. |
| "Duplicate requests are rare" | Retries spike *during* dependency degradation—exactly when duplicates are most frequent and costly. |

---

## 6. API Design Verification Checklist

- [ ] Every endpoint/interface has typed input and output schemas (server-generated fields excluded from inputs).
- [ ] Every error response uses one consistent envelope and status-code mapping without leaking internals.
- [ ] Validation runs at trust boundaries only, including all third-party API responses.
- [ ] All list endpoints enforce bounded pagination and deterministic ordering.
- [ ] Changes to existing interfaces are additive/optional, or follow an explicit deprecation plan.
- [ ] Resource paths, query params, fields, booleans, and enums follow consistent naming conventions.
- [ ] State-changing endpoints either honour an idempotency key or are documented as unsafe to retry.
- [ ] Idempotency keys are claimed in one atomic operation backed by a unique constraint (no `SELECT`-then-`INSERT` race).
- [ ] Reusing an idempotency key with a different payload fails loudly (`409`/`422`).
- [ ] In-flight duplicate behavior (`409`, bounded wait, or `202`) is explicitly specified and tested.
- [ ] Idempotency key retention outlives the longest retry, queue, and DLQ replay window.
