import { describe, expect, it } from "vitest";
import { z } from "zod";
import { TOPICS } from "./topics";

const EXPECTED_TOPICS = [
  "msg.received",
  "msg.sent",
  "action.proposed",
  "action.decided",
  "action.executed",
  "action.failed",
  "outcome.recorded",
  "tokens.metered",
  "sync.completed",
] as const;

const A = "0198c7a0-0000-7000-8000-000000000a01";

function validEnvelope(type: string, payload: unknown) {
  return {
    v: 1,
    event_id: "0198c7a0-1111-7000-8000-00000000e001",
    tenant_id: A,
    type,
    occurred_at: "2026-07-22T10:00:00.000Z",
    payload,
  };
}

describe("event backbone registry (FBK-01)", () => {
  it("registers exactly the nine PRD topics", () => {
    expect(Object.keys(TOPICS).sort()).toEqual([...EXPECTED_TOPICS].sort());
  });

  it.each(EXPECTED_TOPICS)("%s: tenant_id and v are mandatory", (topic) => {
    const schema = TOPICS[topic];
    const shape = schema.shape;
    expect(shape.tenant_id).toBeDefined();
    expect(shape.v).toBeDefined();
    // Stripping tenant_id must fail validation regardless of payload
    const anyPayload = {};
    const result = schema.safeParse({
      ...validEnvelope(topic, anyPayload),
      tenant_id: undefined,
    });
    expect(result.success).toBe(false);
  });

  it("accepts a well-formed tokens.metered event", () => {
    const event = validEnvelope("tokens.metered", {
      model: "claude-haiku",
      task_class: "support_reply",
      input_tokens: 1200,
      output_tokens: 240,
      cost_inr: 0.86,
      kind: "llm",
    });
    expect(TOPICS["tokens.metered"].parse(event).payload.cost_inr).toBe(0.86);
  });

  it("rejects a wrong type literal (events cannot masquerade across topics)", () => {
    const event = validEnvelope("msg.sent", {
      conversation_id: "0198c7a0-2222-7000-8000-00000000c001",
      channel: "customer",
      message_type: "text",
      status: "sent",
      sent_by: "concierge",
    });
    expect(TOPICS["msg.received"].safeParse(event).success).toBe(false);
  });

  it("every schema is a zod object (JSON Schema emit depends on this)", () => {
    for (const schema of Object.values(TOPICS)) {
      expect(schema).toBeInstanceOf(z.ZodObject);
    }
  });
});
