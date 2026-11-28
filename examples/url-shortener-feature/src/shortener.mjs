// Deep-module example implementation for Tenant-Scoped Expiring Link Shortener (SLICE-01).
import crypto from "node:crypto";

export class ShortenerError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "ShortenerError";
    this.code = code;
  }
}

function validateTargetUrl(rawUrl) {
  if (typeof rawUrl !== "string" || !rawUrl.trim()) {
    throw new ShortenerError("INVALID_URL", "Target URL must be a non-empty string");
  }
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new ShortenerError("INVALID_URL", "Target URL is malformed");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new ShortenerError("INVALID_URL", `Disallowed URL protocol: ${parsed.protocol}`);
  }
  return parsed.toString();
}

function validateTtlSeconds(ttlSeconds) {
  if (!Number.isInteger(ttlSeconds) || ttlSeconds <= 0 || ttlSeconds > 31_536_000) {
    throw new ShortenerError("INVALID_TTL", "ttlSeconds must be an integer between 1 and 31536000");
  }
}

export class LinkShortenerService {
  constructor({ clock = () => Date.now() } = {}) {
    this.clock = clock;
    this.linksByCode = new Map();
    this.idempotency = new Map();
  }

  createLink({ tenantId, targetUrl, ttlSeconds = 3600, idempotencyKey = null }) {
    if (typeof tenantId !== "string" || !tenantId.trim()) {
      throw new ShortenerError("UNAUTHORIZED", "Server-resolved tenantId is required");
    }
    const normalizedUrl = validateTargetUrl(targetUrl);
    validateTtlSeconds(ttlSeconds);

    if (idempotencyKey) {
      const scopedKey = `${tenantId}:${idempotencyKey}`;
      const prior = this.idempotency.get(scopedKey);
      if (prior) {
        if (prior.targetUrl !== normalizedUrl || prior.ttlSeconds !== ttlSeconds) {
          throw new ShortenerError("IDEMPOTENCY_CONFLICT", "Idempotency key reused with different payload");
        }
        return { ...prior.record };
      }
    }

    const now = this.clock();
    const code = crypto.randomBytes(4).toString("hex");
    const record = {
      code,
      tenantId,
      targetUrl: normalizedUrl,
      createdAt: now,
      expiresAt: now + ttlSeconds * 1000,
      revokedAt: null,
    };

    this.linksByCode.set(code, record);
    if (idempotencyKey) {
      this.idempotency.set(`${tenantId}:${idempotencyKey}`, {
        targetUrl: normalizedUrl,
        ttlSeconds,
        record,
      });
    }
    return { ...record };
  }

  resolveLink(code) {
    const record = this.linksByCode.get(code);
    if (!record || record.revokedAt !== null) {
      throw new ShortenerError("NOT_FOUND", `Short link not found: ${code}`);
    }
    if (this.clock() >= record.expiresAt) {
      throw new ShortenerError("LINK_EXPIRED", `Short link expired: ${code}`);
    }
    return { code: record.code, targetUrl: record.targetUrl, expiresAt: record.expiresAt };
  }

  revokeLink({ tenantId, code }) {
    if (typeof tenantId !== "string" || !tenantId.trim()) {
      throw new ShortenerError("UNAUTHORIZED", "Server-resolved tenantId is required");
    }
    const record = this.linksByCode.get(code);
    if (!record) {
      throw new ShortenerError("NOT_FOUND", `Short link not found: ${code}`);
    }
    if (record.tenantId !== tenantId) {
      throw new ShortenerError("FORBIDDEN", "Actor cannot revoke a link owned by another tenant");
    }
    if (record.revokedAt === null) {
      record.revokedAt = this.clock();
    }
    return { code: record.code, revokedAt: record.revokedAt };
  }
}
