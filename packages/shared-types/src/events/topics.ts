import { z } from "zod";
import { eventEnvelope } from "./envelope";

/**
 * The nine backbone topics (FBK-01). Payload shapes come from PRD-02/03/07/09.
 * Schema changes are ADDITIVE-ONLY within a major `v`; CI regenerates the
 * JSON Schemas and fails on uncommitted drift.
 */

export const msgReceived = eventEnvelope(
  "msg.received",
  z.object({
    conversation_id: z.uuid(),
    wa_message_id: z.string(),
    channel: z.enum(["owner", "customer"]),
    message_type: z.enum(["text", "voice", "template", "interactive"]),
    customer_phone_hash: z.string().optional(),
    body_ref: z.string().optional(),
  }),
);

export const msgSent = eventEnvelope(
  "msg.sent",
  z.object({
    conversation_id: z.uuid(),
    wa_message_id: z.string().optional(),
    channel: z.enum(["owner", "customer"]),
    message_type: z.enum(["text", "voice", "template", "interactive"]),
    status: z.enum(["queued", "sent", "delivered", "read", "failed"]),
    sent_by: z.enum(["agent", "concierge", "owner", "system"]),
  }),
);

export const actionProposed = eventEnvelope(
  "action.proposed",
  z.object({
    approval_id: z.uuid(),
    action_id: z.uuid(),
    tool_name: z.string(),
    task_class: z.string().optional(),
    draft_ref: z.string().optional(),
  }),
);

export const actionDecided = eventEnvelope(
  "action.decided",
  z.object({
    approval_id: z.uuid(),
    action_id: z.uuid(),
    decision: z.enum(["approved", "edited", "rejected", "expired"]),
    decided_via: z.enum(["whatsapp", "dashboard", "system"]),
    had_edit: z.boolean(),
  }),
);

export const actionExecuted = eventEnvelope(
  "action.executed",
  z.object({
    action_id: z.uuid(),
    tool_name: z.string(),
    // External result ids make the audit trail independently verifiable
    // (wa_message_id, invoice number, post id — HRM audit requirement).
    external_result_id: z.string().optional(),
    duration_ms: z.number().int().nonnegative().optional(),
  }),
);

export const actionFailed = eventEnvelope(
  "action.failed",
  z.object({
    action_id: z.uuid(),
    tool_name: z.string(),
    error_code: z.string(),
    retriable: z.boolean(),
    human_message: z.string().optional(),
  }),
);

export const outcomeRecorded = eventEnvelope(
  "outcome.recorded",
  z.object({
    kind: z.string(), // e.g. booking_confirmed, order_placed, review_replied
    subject_ref: z.string().optional(),
    value_inr: z.number().optional(),
  }),
);

export const tokensMetered = eventEnvelope(
  "tokens.metered",
  z.object({
    model: z.string(),
    task_class: z.string(),
    input_tokens: z.number().int().nonnegative(),
    output_tokens: z.number().int().nonnegative(),
    cost_inr: z.number().nonnegative(),
    kind: z.enum(["llm", "stt", "embedding"]).default("llm"),
  }),
);

export const syncCompleted = eventEnvelope(
  "sync.completed",
  z.object({
    source: z.string(), // website | menu_csv | google_business | instagram | zoho …
    status: z.enum(["ok", "partial", "failed"]),
    objects_synced: z.number().int().nonnegative(),
    watermark: z.iso.datetime().optional(),
  }),
);

/** Topic registry — the single import point for every producer/consumer. */
export const TOPICS = {
  "msg.received": msgReceived,
  "msg.sent": msgSent,
  "action.proposed": actionProposed,
  "action.decided": actionDecided,
  "action.executed": actionExecuted,
  "action.failed": actionFailed,
  "outcome.recorded": outcomeRecorded,
  "tokens.metered": tokensMetered,
  "sync.completed": syncCompleted,
} as const;

export type TopicName = keyof typeof TOPICS;
