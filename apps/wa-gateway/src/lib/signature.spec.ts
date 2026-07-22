import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { verifyMetaSignature } from "./signature";

const SECRET = "test-app-secret";

function sign(body: string, secret = SECRET): string {
  return `sha256=${createHmac("sha256", secret).update(body).digest("hex")}`;
}

describe("verifyMetaSignature", () => {
  const body = '{"object":"whatsapp_business_account","entry":[]}';

  it("accepts a correctly signed body", () => {
    expect(verifyMetaSignature(body, sign(body), SECRET)).toBe(true);
    expect(verifyMetaSignature(Buffer.from(body), sign(body), SECRET)).toBe(true);
  });

  it("rejects a tampered body", () => {
    expect(verifyMetaSignature(body.replace("entry", "3ntry"), sign(body), SECRET)).toBe(false);
  });

  it("rejects a signature from the wrong secret", () => {
    expect(verifyMetaSignature(body, sign(body, "attacker-secret"), SECRET)).toBe(false);
  });

  it("rejects missing/malformed headers and missing body", () => {
    expect(verifyMetaSignature(body, undefined, SECRET)).toBe(false);
    expect(verifyMetaSignature(body, "md5=abc", SECRET)).toBe(false);
    expect(verifyMetaSignature(body, "sha256=nothex", SECRET)).toBe(false);
    expect(verifyMetaSignature(undefined, sign(body), SECRET)).toBe(false);
  });
});
