import { Client } from "pg";
import { TENANT_A, TENANT_B } from "../../../../infra/scripts/fixtures";

export { TENANT_A, TENANT_B };

const DEFAULTS = {
  superuser: "postgres://postgres:equator_dev_pw@127.0.0.1:5432/equator_dev?sslmode=disable",
  app_user: "postgres://app_user:app_user_dev_pw@127.0.0.1:5432/equator_dev?sslmode=disable",
  service_role:
    "postgres://service_role:service_role_dev_pw@127.0.0.1:5432/equator_dev?sslmode=disable",
};

export async function connectAs(role: keyof typeof DEFAULTS): Promise<Client> {
  const url =
    role === "superuser"
      ? (process.env.DATABASE_URL ?? DEFAULTS.superuser)
      : role === "app_user"
        ? (process.env.CORE_API_DATABASE_URL ?? DEFAULTS.app_user)
        : (process.env.SERVICE_ROLE_DATABASE_URL ?? DEFAULTS.service_role);
  const client = new Client({ connectionString: url });
  await client.connect();
  return client;
}

/** Session-level tenant scope, mirroring core-api's withTenant (SET LOCAL → set_config is_local=false here for test simplicity across statements). */
export async function setTenant(client: Client, tenantId: string): Promise<void> {
  await client.query("SELECT set_config('app.tenant_id', $1, false)", [tenantId]);
}

export async function clearTenant(client: Client): Promise<void> {
  await client.query("RESET app.tenant_id");
}

/** Tables + columns where a leaked canary could surface. Extend as schema grows. */
const CANARY_SURFACES: Array<[table: string, column: string]> = [
  ["messages", "body_ref"],
  ["approvals", "draft_text"],
  ["approvals", "edit_final_text"],
  ["conversations", "wa_thread_key"],
  ["tenants", "name"],
];

/**
 * Scans every canary surface for `canary` under the CURRENT session scope.
 * Throws if found — this is the checker the negative-broken-policy spec
 * deliberately triggers to prove the suite has teeth.
 */
export async function assertNoLeak(client: Client, canary: string): Promise<void> {
  for (const [table, column] of CANARY_SURFACES) {
    const res = await client.query(
      `SELECT count(*)::int AS n FROM ${table} WHERE ${column} LIKE '%' || $1 || '%'`,
      [canary],
    );
    const n = (res.rows[0] as { n: number }).n;
    if (n > 0) {
      throw new Error(
        `TENANT LEAK: canary "${canary}" visible in ${table}.${column} (${n} rows) under current scope`,
      );
    }
  }
}
