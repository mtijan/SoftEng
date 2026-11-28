export class QuotaError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "QuotaError";
    this.code = code;
  }
}

export class QuotaService {
  constructor(limitsByTenant = {}) {
    this.limits = new Map(Object.entries(limitsByTenant));
    this.usage = new Map();
    this.receipts = new Map();
  }

  getUsage(tenantId) {
    return this.usage.get(tenantId) ?? 0;
  }

  consume(tenantId, amount, options = {}) {
    const limit = this.limits.get(tenantId);
    if (limit === undefined) {
      throw new QuotaError("TENANT_NOT_FOUND", `Unknown tenant: ${tenantId}`);
    }

    const { idempotencyKey } = options;

    if (idempotencyKey && this.receipts.has(idempotencyKey)) {
      return this.receipts.get(idempotencyKey);
    }

    const current = this.getUsage(tenantId);
    const nextUsage = current + amount;

    if (nextUsage >= limit) {
      throw new QuotaError("QUOTA_EXCEEDED", `Quota exceeded for tenant ${tenantId}`);
    }

    this.usage.set(tenantId, nextUsage);
    const receipt = {
      tenantId,
      amount,
      used: nextUsage,
      remaining: limit - nextUsage,
      idempotencyKey: idempotencyKey ?? null,
    };

    if (idempotencyKey) {
      this.receipts.set(idempotencyKey, receipt);
    }

    return receipt;
  }
}
