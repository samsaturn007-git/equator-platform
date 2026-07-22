import Fastify, { type FastifyInstance } from "fastify";

/**
 * HRM-05: OpenAI-compatible proxy in front of Claude Sonnet/Haiku. This
 * skeleton reserves the contract (host model-router:8080, POST
 * /v1/chat/completions with x-tenant-id / x-agent / x-task-class headers)
 * so the tenant-runtime egress allow-list and callers can be built against
 * it before routing logic lands (PRD-03 Week 10).
 */
export function buildServer(): FastifyInstance {
  const app = Fastify({ logger: process.env.NODE_ENV !== "test" });

  app.get("/healthz", async () => ({ ok: true, service: "model-router" }));

  app.post("/v1/chat/completions", async (_req, reply) => {
    return reply.code(501).send({
      error: {
        code: "NOT_IMPLEMENTED",
        message:
          "Model Router routing lands in Week 10 (PRD-03). This endpoint reserves the OpenAI-compatible contract.",
        retriable: false,
      },
    });
  });

  return app;
}
