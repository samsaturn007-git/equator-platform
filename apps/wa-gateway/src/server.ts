import Fastify, { type FastifyInstance } from "fastify";
import rawBody from "fastify-raw-body";
import { env } from "./env";
import { verifyMetaSignature } from "./lib/signature";

export async function buildServer(): Promise<FastifyInstance> {
  const app = Fastify({ logger: env.NODE_ENV !== "test" });

  await app.register(rawBody, {
    field: "rawBody",
    global: false,
    encoding: false, // keep it a Buffer — signatures are over raw bytes
    runFirst: true,
  });

  app.get("/healthz", async () => ({ ok: true, service: "wa-gateway" }));

  // WAP-02: Meta webhook verification handshake (echo hub.challenge).
  app.get("/webhooks/meta", async (req, reply) => {
    const q = req.query as Record<string, string | undefined>;
    if (q["hub.mode"] === "subscribe" && q["hub.verify_token"] === env.META_VERIFY_TOKEN) {
      return reply.type("text/plain").send(q["hub.challenge"] ?? "");
    }
    return reply
      .code(403)
      .send({ error: { code: "VERIFY_FAILED", message: "Verify token mismatch", retriable: false } });
  });

  // Inbound events: signature-checked, ACK < 3s.
  // TODO(WAP-03, Week 2): enqueue to Redpanda msg.received + Redis SETNX dedupe
  // (7-day TTL) for idempotent redelivery, process async after the ACK.
  app.post("/webhooks/meta", { config: { rawBody: true } }, async (req, reply) => {
    const header = req.headers["x-hub-signature-256"];
    const signature = typeof header === "string" ? header : undefined;
    if (!verifyMetaSignature(req.rawBody, signature, env.META_APP_SECRET)) {
      return reply
        .code(401)
        .send({ error: { code: "BAD_SIGNATURE", message: "Signature check failed", retriable: false } });
    }
    return reply.code(200).send("EVENT_RECEIVED");
  });

  return app;
}
