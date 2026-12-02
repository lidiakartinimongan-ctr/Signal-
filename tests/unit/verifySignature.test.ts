import { describe, expect, it } from "vitest";
import {
  computeMidtransSignature,
  isTimestampWithinTolerance,
  verifyMidtransSignature,
} from "@/lib/server/verifySignature";

describe("Midtrans Webhook Signature Verification", () => {
  const serverKey = "SB-Mid-server-TEST-KEY-123";
  const orderId = "2026080421082318";
  const statusCode = "200";
  const grossAmount = "258500";

  it("menerima signature SHA512 yang valid", () => {
    const validSig = computeMidtransSignature({
      orderId,
      statusCode,
      grossAmount,
      serverKey,
    });
    expect(
      verifyMidtransSignature({
        orderId,
        statusCode,
        grossAmount,
        signatureKey: validSig,
        serverKey,
      })
    ).toBe(true);
  });

  it("menolak signature palsu / dimodifikasi", () => {
    const validSig = computeMidtransSignature({
      orderId,
      statusCode,
      grossAmount,
      serverKey,
    });
    const tamperedSig = `0${validSig.slice(1)}`;
    expect(
      verifyMidtransSignature({
        orderId,
        statusCode,
        grossAmount,
        signatureKey: tamperedSig,
        serverKey,
      })
    ).toBe(false);
  });

  it("menolak timestamp webhook yang kedaluwarsa (replay attack >5 menit)", () => {
    const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000).toISOString();
    expect(isTimestampWithinTolerance(tenMinutesAgo, 300)).toBe(false);
    expect(isTimestampWithinTolerance(new Date().toISOString(), 300)).toBe(true);
  });
});
