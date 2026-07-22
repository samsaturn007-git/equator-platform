import { afterEach, describe, expect, it } from "vitest";
import { z } from "zod";
import { loadEnv } from "./env";

const KEY = "EQ_TEST_ONLY_VAR";

afterEach(() => {
  delete process.env[KEY];
});

describe("loadEnv", () => {
  it("returns validated values from process.env", () => {
    process.env[KEY] = "8080";
    const env = loadEnv(z.object({ [KEY]: z.coerce.number() }));
    expect(env[KEY]).toBe(8080);
  });

  it("throws a readable error listing missing vars", () => {
    expect(() => loadEnv(z.object({ EQ_DEFINITELY_MISSING: z.string() }))).toThrow(
      /Invalid environment configuration[\s\S]*EQ_DEFINITELY_MISSING/,
    );
  });
});
