import test from "node:test";
import assert from "node:assert/strict";
import { LinkShortenerService, ShortenerError } from "../src/shortener.mjs";

test("TC-001: authorized tenant creates short link and resolves it before expiry", () => {
  let now = 1_700_000_000_000;
  const svc = new LinkShortenerService({ clock: () => now });
  const created = svc.createLink({
    tenantId: "tenant-a",
    targetUrl: "https://example.invalid/docs/welcome",
    ttlSeconds: 60,
    idempotencyKey: "req-1",
  });

  const resolved = svc.resolveLink(created.code);
  assert.equal(resolved.targetUrl, "https://example.invalid/docs/welcome");
  assert.equal(resolved.code, created.code);
});

test("TC-002: resolving a link at or after expiry throws LINK_EXPIRED", () => {
  let now = 1_700_000_000_000;
  const svc = new LinkShortenerService({ clock: () => now });
  const created = svc.createLink({
    tenantId: "tenant-a",
    targetUrl: "https://example.invalid/report",
    ttlSeconds: 30,
  });

  now += 30_000;
  assert.throws(
    () => svc.resolveLink(created.code),
    (err) => err instanceof ShortenerError && err.code === "LINK_EXPIRED"
  );
});

test("TC-003: unsafe URL schemes and invalid TTLs are rejected", () => {
  const svc = new LinkShortenerService();
  assert.throws(
    () => svc.createLink({ tenantId: "tenant-a", targetUrl: "javascript:alert(1)", ttlSeconds: 60 }),
    (err) => err instanceof ShortenerError && err.code === "INVALID_URL"
  );
  assert.throws(
    () => svc.createLink({ tenantId: "tenant-a", targetUrl: "https://example.invalid/", ttlSeconds: 0 }),
    (err) => err instanceof ShortenerError && err.code === "INVALID_TTL"
  );
});

test("TC-004: cross-tenant revocation is denied with FORBIDDEN and zero state change", () => {
  const svc = new LinkShortenerService();
  const created = svc.createLink({
    tenantId: "tenant-a",
    targetUrl: "https://example.invalid/private",
    ttlSeconds: 300,
  });

  assert.throws(
    () => svc.revokeLink({ tenantId: "tenant-b", code: created.code }),
    (err) => err instanceof ShortenerError && err.code === "FORBIDDEN"
  );

  // Confirm link remained active and unrevoked after denied cross-tenant call
  const stillActive = svc.resolveLink(created.code);
  assert.equal(stillActive.targetUrl, "https://example.invalid/private");

  // Owner revocation succeeds and prevents future resolution
  const revoked = svc.revokeLink({ tenantId: "tenant-a", code: created.code });
  assert.ok(revoked.revokedAt !== null);
  assert.throws(
    () => svc.resolveLink(created.code),
    (err) => err instanceof ShortenerError && err.code === "NOT_FOUND"
  );
});

test("TC-005: idempotency key replay returns same link; payload mismatch raises IDEMPOTENCY_CONFLICT", () => {
  const svc = new LinkShortenerService();
  const first = svc.createLink({
    tenantId: "tenant-a",
    targetUrl: "https://example.invalid/a",
    ttlSeconds: 120,
    idempotencyKey: "key-1",
  });
  const replay = svc.createLink({
    tenantId: "tenant-a",
    targetUrl: "https://example.invalid/a",
    ttlSeconds: 120,
    idempotencyKey: "key-1",
  });
  assert.deepEqual(replay, first);

  assert.throws(
    () =>
      svc.createLink({
        tenantId: "tenant-a",
        targetUrl: "https://example.invalid/different",
        ttlSeconds: 120,
        idempotencyKey: "key-1",
      }),
    (err) => err instanceof ShortenerError && err.code === "IDEMPOTENCY_CONFLICT"
  );
});
