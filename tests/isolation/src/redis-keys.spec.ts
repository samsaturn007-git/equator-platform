import { createClient, type RedisClientType } from "redis";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { TENANT_A, TENANT_B } from "./helpers/db";

/**
 * SEC-03 Redis arm: keys are tenant-prefixed and service ACL users are
 * scoped to `tenant:*` with admin/dangerous commands stripped. The ACL user
 * is (re)created at runtime so this works against both the compose stack
 * and CI's vanilla redis service container.
 */

const REDIS_URL = process.env.REDIS_URL ?? "redis://default:equator_dev_pw@127.0.0.1:6379";

let admin: RedisClientType;
let scoped: RedisClientType;

beforeAll(async () => {
  admin = createClient({ url: REDIS_URL });
  await admin.connect();

  await admin.sendCommand([
    "ACL", "SETUSER", "isolation_probe", "on", ">probe_pw", "resetkeys",
    "~tenant:*", "&*", "+@all", "-@admin", "-@dangerous",
  ]);

  const base = new URL(REDIS_URL);
  base.username = "isolation_probe";
  base.password = "probe_pw";
  // No reconnects: if auth/teardown races, fail fast instead of hanging the hook.
  scoped = createClient({ url: base.toString(), socket: { reconnectStrategy: false } });
  await scoped.connect();

  await admin.set(`tenant:${TENANT_A.id}:canary`, TENANT_A.canary);
  await admin.set(`tenant:${TENANT_B.id}:canary`, TENANT_B.canary);
  await admin.set("platform:not-tenant-scoped", "outside-tenant-prefix");
});

afterAll(async () => {
  // Disconnect the scoped client BEFORE deleting its user — DELUSER kills its
  // connection and a client mid-reconnect makes quit() hang forever.
  await scoped.disconnect().catch(() => undefined);
  await admin.sendCommand(["ACL", "DELUSER", "isolation_probe"]);
  await admin.quit();
});

describe("SEC-03: Redis tenant key scoping", () => {
  it("control: canaries exist for the admin user", async () => {
    expect(await admin.get(`tenant:${TENANT_A.id}:canary`)).toBe(TENANT_A.canary);
  });

  it("scoped user reads tenant-prefixed keys but nothing outside the prefix", async () => {
    expect(await scoped.get(`tenant:${TENANT_A.id}:canary`)).toBe(TENANT_A.canary);
    await expect(scoped.get("platform:not-tenant-scoped")).rejects.toThrow(/NOPERM|no permissions/i);
  });

  it("scoped user is denied admin and dangerous commands", async () => {
    await expect(scoped.sendCommand(["CONFIG", "GET", "maxmemory"])).rejects.toThrow(
      /NOPERM|no permissions/i,
    );
    await expect(scoped.sendCommand(["FLUSHALL"])).rejects.toThrow(/NOPERM|no permissions/i);
    await expect(scoped.sendCommand(["KEYS", "*"])).rejects.toThrow(/NOPERM|no permissions/i);
  });

  it("application code cannot even CONSTRUCT a cross-prefix key via redisKey()", async () => {
    const { redisKey, tenantId } = await import("@equator/shared-types");
    expect(() => redisKey(tenantId(TENANT_A.id), "..", "*")).toThrow(/Invalid redis key segment/);
  });
});
