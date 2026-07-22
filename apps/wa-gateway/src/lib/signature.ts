import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * WAP-02: validate Meta's X-Hub-Signature-256 header — HMAC-SHA256 of the RAW
 * request body with the app secret. This is why the gateway is Fastify with
 * fastify-raw-body: any body re-serialization breaks the signature.
 */
export function verifyMetaSignature(
  rawBody: Buffer | string | undefined,
  signatureHeader: string | undefined,
  appSecret: string,
): boolean {
  if (rawBody === undefined || !signatureHeader?.startsWith("sha256=")) {
    return false;
  }
  const expected = createHmac("sha256", appSecret).update(rawBody).digest();
  const provided = Buffer.from(signatureHeader.slice("sha256=".length), "hex");
  if (provided.length !== expected.length) {
    return false;
  }
  return timingSafeEqual(provided, expected);
}
