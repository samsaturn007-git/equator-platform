import type { TenantId } from "@equator/shared-types";
import { Pool, type PoolClient } from "pg";
import { env } from "../env";

/** Connects as `app_user` — a role WITHOUT BYPASSRLS. RLS is the enforcement layer. */
export const pool = new Pool({ connectionString: env.CORE_API_DATABASE_URL, max: 10 });

/**
 * SEC-01: every tenant-scoped query in core-api runs through here.
 *
 * Opens a transaction and sets the RLS GUC via set_config(..., is_local=true),
 * so the tenant scope dies with the transaction and can never bleed across
 * pooled connections. Policies use the soft form
 * `current_setting('app.tenant_id', true)` — an unset GUC yields NULL and
 * therefore ZERO rows (fail-closed), which the isolation suite asserts.
 */
export async function withTenant<T>(
  tid: TenantId,
  fn: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT set_config('app.tenant_id', $1, true)", [tid]);
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}
