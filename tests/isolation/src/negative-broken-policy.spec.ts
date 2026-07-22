import type { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { assertNoLeak, connectAs, setTenant, TENANT_A, TENANT_B } from "./helpers/db";

/**
 * PRD-01 acceptance: "a deliberately-broken RLS policy fails the build."
 * This spec proves the suite has teeth: it breaks the messages policy,
 * asserts the leak checker DOES detect the cross-tenant exposure, then
 * restores the policy (verified) no matter what.
 */

const BROKEN = "true";
const CORRECT_USING = "tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid";

let su: Client;
let app: Client;

beforeAll(async () => {
  su = await connectAs("superuser");
  app = await connectAs("app_user");
});

afterAll(async () => {
  // Belt-and-braces restore even if the test body failed mid-way.
  await su.query(
    `ALTER POLICY tenant_isolation ON messages USING (${CORRECT_USING}) WITH CHECK (${CORRECT_USING})`,
  );
  await su.end();
  await app.end();
});

describe("negative control: a broken RLS policy is DETECTED", () => {
  it("leak checker throws when the messages policy is opened up", async () => {
    await setTenant(app, TENANT_B.id);
    await assertNoLeak(app, TENANT_A.canary); // sanity: intact policy → clean

    try {
      await su.query(`ALTER POLICY tenant_isolation ON messages USING (${BROKEN})`);
      // Policy is now broken: B's scope can see A's message canary, and the
      // checker MUST catch it. If this expectation fails, the suite is blind.
      await expect(assertNoLeak(app, TENANT_A.canary)).rejects.toThrow(/TENANT LEAK/);
    } finally {
      await su.query(
        `ALTER POLICY tenant_isolation ON messages USING (${CORRECT_USING}) WITH CHECK (${CORRECT_USING})`,
      );
    }

    await assertNoLeak(app, TENANT_A.canary); // restored → clean again
  });
});
