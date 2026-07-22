/**
 * PRD-01 Week 3 smoke test: produce + consume one schema-valid event through
 * Redpanda, keyed by tenant_id. Local-only (not in CI v0 — Redpanda joins CI
 * in Week 7 alongside Qdrant/Neo4j isolation paths).
 *
 *   pnpm exec tsx infra/scripts/redpanda-smoke.ts
 */
import "dotenv/config";
import { randomUUID } from "node:crypto";
import { Kafka, logLevel } from "kafkajs";
import { TOPICS } from "@equator/shared-types";

const TENANT_A = "0198c7a0-0000-7000-8000-000000000a01";
const TOPIC = "tokens.metered";

async function main(): Promise<void> {
  const kafka = new Kafka({
    clientId: "redpanda-smoke",
    brokers: [(process.env.KAFKA_BROKERS ?? "127.0.0.1:19092").split(",")[0] as string],
    logLevel: logLevel.NOTHING,
  });

  const event = {
    v: 1 as const,
    event_id: randomUUID(),
    tenant_id: TENANT_A,
    type: TOPIC,
    occurred_at: new Date().toISOString(),
    payload: {
      model: "claude-haiku",
      task_class: "smoke",
      input_tokens: 10,
      output_tokens: 5,
      cost_inr: 0.01,
      kind: "llm" as const,
    },
  };
  TOPICS[TOPIC].parse(event); // schema-valid before produce

  const producer = kafka.producer();
  await producer.connect();
  await producer.send({
    topic: TOPIC,
    // Keyed by tenant for per-tenant ordering (FBK-01)
    messages: [{ key: event.tenant_id, value: JSON.stringify(event) }],
  });
  await producer.disconnect();
  console.log(`produced ${TOPIC} event ${event.event_id} (key=${event.tenant_id})`);

  const consumer = kafka.consumer({ groupId: `smoke-${randomUUID()}` });
  await consumer.connect();
  await consumer.subscribe({ topic: TOPIC, fromBeginning: true });

  const received = await new Promise<unknown>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("timed out waiting for event")), 15_000);
    void consumer.run({
      eachMessage: async ({ message }) => {
        const parsed = JSON.parse(message.value?.toString() ?? "{}") as { event_id?: string };
        if (parsed.event_id === event.event_id) {
          clearTimeout(timer);
          resolve(parsed);
        }
      },
    });
  });

  TOPICS[TOPIC].parse(received); // schema-valid after round-trip
  await consumer.disconnect();
  console.log("consumed + validated round-trip OK");
}

void main().catch((err) => {
  console.error(err);
  process.exit(1);
});
