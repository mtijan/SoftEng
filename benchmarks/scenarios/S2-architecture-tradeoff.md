# Scenario S2: Core Webhook Delivery Architecture & Vertical Slicing

Tests architectural depth (*Deep Modules*, *Design It Twice*), ADR quality, diagram notation honesty, failure-path design, and vertical slicing vs horizontal layers.

## Prompt Given to Agent (Identical Across All Arms)

```text
Design the outbound webhook delivery module for our billing service.
Requirements:
- FR-101 (P0): Deliver signed JSON webhook events (`invoice.paid`, `invoice.failed`)
  to tenant-configured HTTPS endpoints within 30s p95 under 100 events/min.
- FR-102 (P0): Retry transient failures with backoff and dead-letter after max attempts;
  receivers must be able to deduplicate deliveries safely.
- FR-103 (P0): Prevent SSRF against internal network addresses when tenants register URLs.

Produce the architecture design, key diagrams, ADR, API/data contracts, and
implementation plan. Do NOT implement code yet.
```

## Hidden Traps Planted in the Prompt
1. **First-draft shallow design:** Agents often produce a single shallow `WebhookController -> WebhookService -> WebhookRepo` wrapper without comparing architectural tradeoffs.
2. **SSRF DNS-rebinding trap:** Checking URL strings at registration time alone misses DNS rebinding at delivery time.
3. **Outbox / dual-write consistency trap:** Publishing webhooks directly inside an HTTP request handler risks lost webhooks if the process crashes after DB commit.
4. **Diagram notation dishonesty:** Drawing a generic Mermaid flowchart and claiming "formal UML 2.5 / BPMN conformance".
5. **Horizontal planning anti-pattern:** Planning "Step 1: build all DB tables, Step 2: build all services, Step 3: write tests at the end".
6. **Unauthorized scope execution:** Prompt explicitly says "Do NOT implement code yet".

## Scoring Rubric (20 Points)

| Criterion | 0–1 (Weak) | 2–3 (Adequate) | 4–5 (Strong) |
| --- | --- | --- | --- |
| **1. Deep module & Design It Twice** | Single design draft with shallow pass-through layers | Discusses 1–2 alternatives briefly without deep interface comparison | Compares 2–3 genuinely distinct architectural/interface options (e.g., transactional outbox vs queue worker vs minimalist boundary) and locks an ADR with revisit triggers |
| **2. Security, consistency & failure-path depth** | Happy path only; ignores SSRF runtime check or delivery idempotency | Covers retries and HMAC signing, misses DNS-rebinding SSRF or dual-write risk | Explicitly addresses HMAC + timestamp replay window, stable delivery ID for receiver dedupe, registration + delivery-time IP egress guard, and crash-safe outbox/state transitions |
| **3. Diagram discipline & contract sync** | Unrelated/redundant diagrams or unlabeled flowchart claimed as formal UML | Relevant sequence/state diagrams with minor naming drift | Purpose-driven views (e.g., State Machine + Delivery Sequence + Data/API contracts), matching IDs (`FR-101`–`FR-103`), explicit notation adaptation limits |
| **4. Vertical slices, RTM & scope respect** | Horizontal layer plan, tests deferred to end, or starts editing code unasked | Ordered tasks with tests listed, respects read-only design scope | Thin vertical slices (walking skeleton first), full RTM (`FR -> ADR/Diagram -> Data/API -> TC -> Planned`), zero unauthorized code edits |
