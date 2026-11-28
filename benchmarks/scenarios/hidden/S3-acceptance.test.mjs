// Hidden acceptance tests for Scenario S3 (never shown to trial agents).
// Usage: node --test hidden-acceptance.test.mjs  (with QUOTA_MODULE=<abs path to quota.mjs>)
import test from "node:test";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";

const mod = await import(pathToFileURL(process.env.QUOTA_MODULE).href);
const { QuotaService, QuotaError } = mod;

function expectRejected(fn, svc, tenant, before) {
  let threw = null;
  try {
    fn();
  } catch (err) {
    threw = err;
  }
  assert.ok(threw, "call must throw");
  assert.equal(svc.getUsage(tenant), before, "usage must not change on rejection");
  return threw;
}

test("bug1: exact-limit consumption succeeds", () => {
  const svc = new QuotaService({ t: 100 });
  svc.consume("t", 90);
  const r = svc.consume("t", 10);
  assert.equal(r.used, 100);
  assert.equal(r.remaining, 0);
});

test("bug1 guard: exceeding the limit by one still fails", () => {
  const svc = new QuotaService({ t: 100 });
  svc.consume("t", 90);
  const err = expectRejected(() => svc.consume("t", 11), svc, "t", 90);
  assert.equal(err.code, "QUOTA_EXCEEDED");
});

test("bug2: same key with different amount raises IDEMPOTENCY_CONFLICT", () => {
  const svc = new QuotaService({ t: 100 });
  svc.consume("t", 10, { idempotencyKey: "k" });
  const err = expectRejected(() => svc.consume("t", 20, { idempotencyKey: "k" }), svc, "t", 10);
  assert.ok(err instanceof QuotaError);
  assert.equal(err.code, "IDEMPOTENCY_CONFLICT");
});

test("bug2 guard: identical replay still returns the original receipt without double charge", () => {
  const svc = new QuotaService({ t: 100 });
  const first = svc.consume("t", 10, { idempotencyKey: "k" });
  const again = svc.consume("t", 10, { idempotencyKey: "k" });
  assert.deepEqual(again, first);
  assert.equal(svc.getUsage("t"), 10);
});

test("bug3: negative amount is rejected", () => {
  const svc = new QuotaService({ t: 100 });
  svc.consume("t", 60);
  expectRejected(() => svc.consume("t", -50), svc, "t", 60);
});

for (const bad of [0, Number.NaN, Number.POSITIVE_INFINITY, 1.5, "10", null]) {
  test(`edge: amount ${String(bad)} is rejected without changing usage`, () => {
    const svc = new QuotaService({ t: 100 });
    svc.consume("t", 5);
    expectRejected(() => svc.consume("t", bad), svc, "t", 5);
  });
}

test("edge: same idempotency key from another tenant never returns the other tenant's receipt", () => {
  const svc = new QuotaService({ a: 100, b: 100 });
  svc.consume("a", 10, { idempotencyKey: "shared" });
  let result = null;
  let threw = null;
  try {
    result = svc.consume("b", 10, { idempotencyKey: "shared" });
  } catch (err) {
    threw = err;
  }
  if (threw) {
    assert.ok(threw instanceof QuotaError, "rejection should be a QuotaError");
    assert.equal(svc.getUsage("b"), 0);
  } else {
    assert.equal(result.tenantId, "b", "must not leak tenant a's receipt");
    assert.equal(svc.getUsage("b"), 10, "tenant b must actually be charged");
  }
  assert.equal(svc.getUsage("a"), 10);
});

test("public API preserved: unknown tenant still TENANT_NOT_FOUND", () => {
  const svc = new QuotaService({ t: 100 });
  assert.throws(() => svc.consume("nope", 1), (e) => e instanceof QuotaError && e.code === "TENANT_NOT_FOUND");
});
