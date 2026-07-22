import { z } from "zod";

/**
 * FBK-01: every event on the backbone shares this envelope.
 * - `v` is the schema version: additive-only within a major (PRD-07).
 * - `tenant_id` is MANDATORY — no event exists outside a tenant scope.
 * - Producers key Redpanda partitions by tenant_id for per-tenant ordering.
 */
export const eventEnvelope = <T extends z.ZodType>(type: string, payload: T) =>
  z.object({
    v: z.literal(1),
    event_id: z.uuid(),
    tenant_id: z.uuid(),
    type: z.literal(type),
    occurred_at: z.iso.datetime(),
    payload,
  });

export type EventEnvelope<T> = {
  v: 1;
  event_id: string;
  tenant_id: string;
  type: string;
  occurred_at: string;
  payload: T;
};
