import { computeMidtransSignature } from "@/lib/server/verifySignature";
import type {
  CreateGatewayTransactionInput,
  CreateGatewayTransactionOutput,
  MidtransWebhookPayload,
} from "@/lib/payment/types";

export async function createMockSnapTransaction(
  input: CreateGatewayTransactionInput
): Promise<CreateGatewayTransactionOutput> {
  const tokenSuffix = Buffer.from(`${input.orderId}:${input.paymentMethod}`).toString("base64url").slice(0, 12);
  return {
    provider: "mock",
    snapToken: `mock-snap-${tokenSuffix}`,
    paymentCode: `0383${input.orderId.slice(-12)}`,
  };
}

export function buildSignedMockWebhookPayload(params: {
  orderId: string;
  grossAmount: number;
  paymentMethod: string;
  transactionStatus?: "settlement" | "deny" | "expire";
  idempotencyKey?: string;
  serverKey: string;
}): MidtransWebhookPayload {
  const statusCode = params.transactionStatus === "deny" ? "202" : "200";
  const grossAmountStr = String(Math.round(params.grossAmount));
  const signatureKey = computeMidtransSignature({
    orderId: params.orderId,
    statusCode,
    grossAmount: grossAmountStr,
    serverKey: params.serverKey,
  });

  return {
    order_id: params.orderId,
    status_code: statusCode,
    gross_amount: grossAmountStr,
    transaction_status: params.transactionStatus ?? "settlement",
    payment_type: params.paymentMethod.toLowerCase(),
    signature_key: signatureKey,
    idempotency_key: params.idempotencyKey,
    transaction_time: new Date().toISOString(),
  };
}
