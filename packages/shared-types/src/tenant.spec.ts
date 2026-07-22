import { describe, expect, it } from "vitest";
import { redisKey, tenantId } from "./tenant";

const A = "0198c7a0-0000-7000-8000-000000000a01";

describe("tenantId", () => {
  it("accepts a UUID and lowercases it", () => {
    expect(tenantId(A.toUpperCase())).toBe(A);
  });

  it("rejects non-UUID values", () => {
    expect(() => tenantId("not-a-uuid")).toThrow(/Invalid tenant id/);
    expect(() => tenantId("")).toThrow(/Invalid tenant id/);
  });
});

describe("redisKey", () => {
  it("prefixes every key with tenant:{id}:", () => {
    expect(redisKey(tenantId(A), "canary")).toBe(`tenant:${A}:canary`);
    expect(redisKey(tenantId(A), "session", "wa123")).toBe(`tenant:${A}:session:wa123`);
  });

  it("rejects glob/whitespace segments that could escape the tenant scope", () => {
    expect(() => redisKey(tenantId(A), "*")).toThrow(/Invalid redis key segment/);
    expect(() => redisKey(tenantId(A), "a b")).toThrow(/Invalid redis key segment/);
    expect(() => redisKey(tenantId(A), "")).toThrow(/Invalid redis key segment/);
  });
});
