/**
 * Canonical dev/CI tenant fixtures — shared by seed.ts AND tests/isolation.
 * The canary strings are the isolation suite's tripwires (PRD-01 §8): if one
 * ever appears under the other tenant's scope, the build fails.
 */
import { createHmac } from "node:crypto";

export const TENANT_A = {
  id: "0198c7a0-0000-7000-8000-000000000a01",
  name: "Cafe Aroma",
  pack: "restaurant",
  canary: "AROMA-SECRET-BLEND-9931",
  ownerPhone: "+919800000001",
} as const;

export const TENANT_B = {
  id: "0198c7a0-0000-7000-8000-000000000b02",
  name: "Style Studio",
  pack: "retail",
  canary: "STYLE-VIP-LIST-4417",
  ownerPhone: "+919800000002",
} as const;

/** Dev stand-in for the per-tenant HMAC phone-hash scheme (SEC-07). */
export function phoneHash(tenantId: string, phone: string): string {
  return createHmac("sha256", `dev-tenant-key-${tenantId}`).update(phone).digest("hex");
}
