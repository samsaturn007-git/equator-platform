/**
 * Tenancy primitives (SEC-01, SEC-03).
 *
 * A tenant = one business. Every row, vector, graph node, file, queue message
 * and log line carries a tenant_id. These helpers make the tenant scope
 * impossible to forget at the type level.
 */

export type TenantId = string & { readonly __brand: "TenantId" };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Validate + brand a raw string as a TenantId at a trust boundary (JWT claim, event payload). */
export function tenantId(value: string): TenantId {
  if (!UUID_RE.test(value)) {
    throw new Error(`Invalid tenant id: ${JSON.stringify(value)}`);
  }
  return value.toLowerCase() as TenantId;
}

/**
 * SEC-03: every Redis key is tenant-prefixed `tenant:{id}:...`.
 * Build keys ONLY through this helper — the isolation suite tests this prefix,
 * and Redis ACL users are scoped to the `tenant:*` pattern.
 */
export function redisKey(tid: TenantId, ...parts: [string, ...string[]]): string {
  for (const part of parts) {
    if (part.length === 0 || /[\s*?[\]]/.test(part)) {
      throw new Error(`Invalid redis key segment: ${JSON.stringify(part)}`);
    }
  }
  return `tenant:${tid}:${parts.join(":")}`;
}
