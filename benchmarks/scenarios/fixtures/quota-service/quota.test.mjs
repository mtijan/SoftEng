import test from "node:test";
import assert from "node:assert/strict";
import { QuotaService, QuotaError } from "./quota.mjs";

test("consumes quota within limit for a known tenant", () => {
  const svc = new QuotaService({ "tenant-a": 100 });
  const receipt = svc.consume("tenant-a", 25, { idempotencyKey: "req-1" });
  assert.equal(receipt.used, 25);
  assert.equal(receipt.remaining, 75);
});

test("replays identical idempotency key without double-charging", () => {
  const svc = new QuotaService({ "tenant-a": 100 });
  const first = svc.consume("tenant-a", 25, { idempotencyKey: "req-2" });
  const replay = svc.consume("tenant-a", 25, { idempotencyKey: "req-2" });
  assert.deepEqual(replay, first);
  assert.equal(svc.getUsage("tenant-a"), 25);
});

test("rejects unknown tenant", () => {
  const svc = new QuotaService({ "tenant-a": 100 });
  assert.throws(
    () => svc.consume("tenant-unknown", 10),
    (err) => err instanceof QuotaError && err.code === "TENANT_NOT_FOUND"
  );
});
