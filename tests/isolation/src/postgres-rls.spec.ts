import type { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  assertNoLeak,
  clearTenant,
  connectAs,
  setTenant,
  TENANT_A,
  TENANT_B,
} from "./helpers/db";

let app: Client;

beforeAll(async () => {
  app = await connectAs("app_user");
  // Seed must have run (bootstrap.sh locally, seed step in CI).
  const su = await connectAs("superuser");
  const { rows } = await su.query("SELECT count(*)::int AS n FROM tenants WHERE id = ANY($1)", [
    [TENANT_A.id, TENANT_B.id],
  ]);
  await su.end();
  if ((rows[0] as { n: number }).n !== 2) {
    throw new Error("Fixtures missing — run `pnpm bootstrap` (or the CI seed step) first.");
  }
});

afterAll(async () => {
  await app.end();
});

describe("SEC-01/SEC-03: Postgres RLS tenant isolation", () => {
  it("tenant B's scope never sees tenant A's canary (and vice versa)", async () => {
    await setTenant(app, TENANT_B.id);
    await assertNoLeak(app, TENANT_A.canary);
    await setTenant(app, TENANT_A.id);
    await assertNoLeak(app, TENANT_B.canary);
  });

  it("each tenant DOES see its own canary (checker validity control)", async () => {
    await setTenant(app, TENANT_A.id);
    await expect(assertNoLeak(app, TENANT_A.canary)).rejects.toThrow(/TENANT LEAK/);
  });

  it("tenants registry: scope B sees exactly one row — its own", async () => {
    await setTenant(app, TENANT_B.id);
    const { rows } = await app.query("SELECT id, name FROM tenants");
    expect(rows).toHaveLength(1);
    expect((rows[0] as { name: string }).name).toBe(TENANT_B.name);
  });

  it("unset GUC fails CLOSED: zero rows from every tenant table", async () => {
    await clearTenant(app);
    for (const table of [
      "tenants",
      "users",
      "conversations",
      "messages",
      "approvals",
      "scheduled_jobs",
      "metering_daily",
    ]) {
      const { rows } = await app.query(`SELECT count(*)::int AS n FROM ${table}`);
      expect((rows[0] as { n: number }).n, `${table} must be empty without a tenant scope`).toBe(0);
    }
  });

  it("write path: INSERT with a mismatched tenant_id is rejected (WITH CHECK)", async () => {
    await setTenant(app, TENANT_B.id);
    await expect(
      app.query(
        `INSERT INTO conversations (tenant_id, channel, wa_thread_key)
         VALUES ($1, 'customer', 'forged-cross-tenant-write')`,
        [TENANT_A.id],
      ),
    ).rejects.toThrow(/row-level security/);
  });

  it("cross-tenant UPDATE is a no-op (rows invisible under the wrong scope)", async () => {
    await setTenant(app, TENANT_B.id);
    const res = await app.query(`UPDATE messages SET status = 'failed' WHERE tenant_id = $1`, [
      TENANT_A.id,
    ]);
    expect(res.rowCount).toBe(0);
  });
});
