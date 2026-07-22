import type { ExecutionContext } from "@nestjs/common";
import jwt from "jsonwebtoken";
import { describe, expect, it } from "vitest";
import { JwtAuthGuard, type AuthedRequest } from "./jwt.guard";

const SECRET = "test-only-jwt-secret"; // matches vitest.config env
const TENANT_A = "0198c7a0-0000-7000-8000-000000000a01";

function contextFor(authorization?: string): { ctx: ExecutionContext; req: AuthedRequest } {
  const req = { headers: { authorization } } as unknown as AuthedRequest;
  const ctx = {
    switchToHttp: () => ({ getRequest: () => req }),
  } as unknown as ExecutionContext;
  return { ctx, req };
}

describe("JwtAuthGuard", () => {
  const guard = new JwtAuthGuard();

  it("accepts a valid token and attaches the tid", () => {
    const token = jwt.sign({ tid: TENANT_A }, SECRET);
    const { ctx, req } = contextFor(`Bearer ${token}`);
    expect(guard.canActivate(ctx)).toBe(true);
    expect(req.tid).toBe(TENANT_A);
  });

  it("rejects a missing header", () => {
    expect(() => guard.canActivate(contextFor(undefined).ctx)).toThrow(/Missing bearer token/);
  });

  it("rejects a token signed with the wrong secret", () => {
    const forged = jwt.sign({ tid: TENANT_A }, "attacker-secret");
    expect(() => guard.canActivate(contextFor(`Bearer ${forged}`).ctx)).toThrow(/Invalid token/);
  });

  it("rejects a valid token without a tid claim", () => {
    const token = jwt.sign({ sub: "user-1" }, SECRET);
    expect(() => guard.canActivate(contextFor(`Bearer ${token}`).ctx)).toThrow(/no tenant scope/);
  });

  it("rejects a tid that is not a UUID", () => {
    const token = jwt.sign({ tid: "not-a-uuid" }, SECRET);
    expect(() => guard.canActivate(contextFor(`Bearer ${token}`).ctx)).toThrow(
      /Malformed tenant id/,
    );
  });
});
