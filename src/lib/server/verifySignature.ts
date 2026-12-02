import crypto from "crypto";

export interface MidtransSignatureInput {
  orderId: string;
  statusCode: string;
  grossAmount: string;
  serverKey: string;
}

export function computeMidtransSignature(input: MidtransSignatureInput): string {
  const raw = `${input.orderId}${input.statusCode}${input.grossAmount}${input.serverKey}`;
  return crypto.createHash("sha512").update(raw).digest("hex");
}

export function verifyMidtransSignature(params: {
  orderId: string;
  statusCode: string;
  grossAmount: string;
  signatureKey: string;
  serverKey: string;
}): boolean {
  if (!params.orderId || !params.statusCode || !params.grossAmount || !params.signatureKey) {
    return false;
  }
  const expected = computeMidtransSignature({
    orderId: params.orderId,
    statusCode: params.statusCode,
    grossAmount: params.grossAmount,
    serverKey: params.serverKey,
  });

  const a = Buffer.from(expected.toLowerCase(), "utf8");
  const b = Buffer.from(params.signatureKey.toLowerCase(), "utf8");
  if (a.length !== b.length) {
    return false;
  }
  return crypto.timingSafeEqual(a, b);
}

export function isTimestampWithinTolerance(
  timestampIso: string | undefined,
  toleranceSec = Number(process.env.MIDTRANS_WEBHOOK_TOLERANCE_SEC || 300)
): boolean {
  if (!timestampIso) return true;
  const parsed = Date.parse(timestampIso);
  if (Number.isNaN(parsed)) return false;
  const diffSec = Math.abs(Date.now() - parsed) / 1000;
  return diffSec <= toleranceSec;
}
