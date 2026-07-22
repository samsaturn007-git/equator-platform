import type { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { connectAs, setTenant, TENANT_A } from "./helpers/db";

let su: Client;
let app: Client;
let svc: Client;

beforeAll(async () => {
  su = await connectAs("superuser");
  app = await connectAs("app_user");
  svc = await connectAs("service_role");
});

afterAll(async () => {
  await su.end();
  await app.end();
  await svc.end();
});

describe("PRD-08 §5: role posture", () => {
  it("only service_role has BYPASSRLS among service roles", async () => {
    const { rows } = await su.query<{ rolname: string; rolbypassrls: boolean }>(
      `SELECT rolname, rolbypassrls FROM pg_roles
       WHERE rolname IN ('app_user','wa_gateway_user','retrieval_user','ingestion_user','service_role')`,
    );
    const byName = Object.fromEntries(rows.map((r) => [r.rolname, r.rolbypassrls]));
    expect(byName).toEqual({
      app_user: false,
      wa_gateway_user: false,
      retrieval_user: false,
      ingestion_user: false,
      service_role: true,
    });
  });

  it("service_role queries are logged (log_statement = all)", async () => {
    const { rows } = await su.query(
      `SELECT rolconfig FROM pg_roles WHERE rolname = 'service_role'`,
    );
    expect(String((rows[0] as { rolconfig: string[] }).rolconfig)).toContain("log_statement=all");
  });

  it("restricted tables reject app_user (customers_pii, labeled_examples)", async () => {
    await setTenant(app, TENANT_A.id);
    await expect(app.query("SELECT * FROM customers_pii")).rejects.toThrow(/permission denied/);
    await expect(app.query("SELECT * FROM labeled_examples")).rejects.toThrow(/permission denied/);
  });
});

describe("audit_log is append-only at the DB level", () => {
  it("app_user cannot UPDATE or DELETE (no grant)", async () => {
    await setTenant(app, TENANT_A.id);
    await expect(app.query("UPDATE audit_log SET action = 'tampered'")).rejects.toThrow(
      /permission denied/,
    );
    await expect(app.query("DELETE FROM audit_log")).rejects.toThrow(/permission denied/);
  });

  it("even service_role and superuser hit the trigger wall", async () => {
    await svc.query(
      `INSERT INTO audit_log (tenant_id, actor, action) VALUES ($1, 'isolation-test', 'probe')`,
      [TENANT_A.id],
    );
    await expect(su.query("UPDATE audit_log SET action = 'tampered'")).rejects.toThrow(
      /append-only/,
    );
    await expect(su.query("DELETE FROM audit_log WHERE action = 'probe'")).rejects.toThrow(
      /append-only/,
    );
  });
});
