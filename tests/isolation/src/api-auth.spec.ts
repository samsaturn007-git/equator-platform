import jwt from "jsonwebtoken";
import { describe, expect, it } from "vitest";
import { TENANT_A, TENANT_B } from "./helpers/db";

/**
 * The API arm of the isolation suite (PRD-01 §8.3): a validly-signed JWT for
 * tenant B must never surface tenant A's data, forged/unsigned tokens are
 * rejected outright. Runs against core-api started by globalSetup.
 */

const API = process.env.CORE_API_URL ?? "http://127.0.0.1:3000";
const SECRET = process.env.JWT_SECRET ?? "dev-only-jwt-secret-change-me";

function get(path: string, token?: string): Promise<Response> {
  return fetch(`${API}${path}`, {
    headers: token ? { authorization: `Bearer ${token}` } : {},
  });
}

describe("API tenant scoping via JWT tid claim", () => {
  it("healthz is open", async () => {
    expect((await get("/healthz")).status).toBe(200);
  });

  it("no token → 401 with the error envelope", async () => {
    const res = await get("/v1/tenant/profile");
    expect(res.status).toBe(401);
    const body = (await res.json()) as { error: { code: string; retriable: boolean } };
    expect(body.error.code).toBe("UNAUTHORIZED");
  });

  it("token signed with the wrong secret → 401", async () => {
    const forged = jwt.sign({ tid: TENANT_A.id }, "attacker-secret");
    expect((await get("/v1/tenant/profile", forged)).status).toBe(401);
  });

  it("valid token without tid → 401", async () => {
    const token = jwt.sign({ sub: "someone" }, SECRET);
    expect((await get("/v1/tenant/profile", token)).status).toBe(401);
  });

  it("FORGED-TID PROBE: a valid JWT for B returns only B — never A's name", async () => {
    const tokenB = jwt.sign({ tid: TENANT_B.id }, SECRET);
    const res = await get("/v1/tenant/profile", tokenB);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { id: string; name: string };
    expect(body.id).toBe(TENANT_B.id);
    expect(body.name).toBe(TENANT_B.name);
    expect(JSON.stringify(body)).not.toContain(TENANT_A.name);
    expect(JSON.stringify(body)).not.toContain(TENANT_A.canary);
  });

  it("both tenants resolve their own profile through the same endpoint", async () => {
    for (const t of [TENANT_A, TENANT_B]) {
      const res = await get("/v1/tenant/profile", jwt.sign({ tid: t.id }, SECRET));
      const body = (await res.json()) as { name: string };
      expect(body.name).toBe(t.name);
    }
  });
});
