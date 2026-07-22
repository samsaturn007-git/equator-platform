import { createHmac } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { buildServer } from "./server";

let app: FastifyInstance;

beforeAll(async () => {
  app = await buildServer();
});

afterAll(async () => {
  await app.close();
});

describe("GET /webhooks/meta (verification handshake)", () => {
  it("echoes hub.challenge when the verify token matches", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/webhooks/meta?hub.mode=subscribe&hub.verify_token=test-verify-token&hub.challenge=12345",
    });
    expect(res.statusCode).toBe(200);
    expect(res.body).toBe("12345");
  });

  it("rejects a wrong verify token", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/webhooks/meta?hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=12345",
    });
    expect(res.statusCode).toBe(403);
    expect(res.json().error.code).toBe("VERIFY_FAILED");
  });
});

describe("POST /webhooks/meta (signed events)", () => {
  const payload = '{"object":"whatsapp_business_account","entry":[]}';
  const sig = `sha256=${createHmac("sha256", "test-app-secret").update(payload).digest("hex")}`;

  it("ACKs a correctly signed event", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/webhooks/meta",
      payload,
      headers: { "content-type": "application/json", "x-hub-signature-256": sig },
    });
    expect(res.statusCode).toBe(200);
    expect(res.body).toBe("EVENT_RECEIVED");
  });

  it("rejects an unsigned event", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/webhooks/meta",
      payload,
      headers: { "content-type": "application/json" },
    });
    expect(res.statusCode).toBe(401);
    expect(res.json().error.code).toBe("BAD_SIGNATURE");
  });
});
