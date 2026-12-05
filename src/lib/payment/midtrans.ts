import midtransClient, { type MidtransStatusResponse } from "midtrans-client";
import type {
  CreateGatewayTransactionInput,
  CreateGatewayTransactionOutput,
} from "@/lib/payment/types";

export function getMidtransServerKey(): string {
  return process.env.MIDTRANS_SERVER_KEY || "SB-Mid-server-MOCK-DEMO-KEY";
}

export function isMidtransEnabled(): boolean {
  return (
    process.env.PAYMENT_MODE === "midtrans" &&
    Boolean(process.env.MIDTRANS_SERVER_KEY) &&
    Boolean(process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY)
  );
}

function createSnapClient() {
  const isProduction = process.env.MIDTRANS_IS_PRODUCTION === "true";
  const serverKey = getMidtransServerKey();
  const clientKey = process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY || "";

  return new midtransClient.Snap({
    isProduction,
    serverKey,
    clientKey,
  });
}

export async function createMidtransSnapTransaction(
  input: CreateGatewayTransactionInput
): Promise<CreateGatewayTransactionOutput> {
  const snap = createSnapClient();

  const enabledPaymentsMap: Record<string, string[]> = {
    QRIS: ["qris", "other_qris"],
    BRIVA: ["bri_va"],
    BNIVA: ["bni_va"],
    MANDIRI_VA: ["echannel"],
    BCAVA: ["bca_va"],
    SEABANK_VA: ["other_va", "permata_va"],
    OTHER_VA: ["permata_va", "other_va"],
    DANA: ["dana"],
    GOPAY: ["gopay"],
    OVO: ["ovo"],
    SHOPEEPAY: ["shopeepay"],
    KANAL_PEMBAYARAN: [
      "bri_va",
      "bni_va",
      "echannel",
      "bca_va",
      "permata_va",
      "other_va",
    ],
  };

  const parameter = {
    transaction_details: {
      order_id: input.orderId,
      gross_amount: input.grossAmount,
    },
    enabled_payments: enabledPaymentsMap[input.paymentMethod] || ["qris", "dana", "gopay"],
    customer_details: {
      first_name: input.customerName,
      email: input.customerEmail || "warga@signalplus.id",
      phone: input.customerPhone || "081234567890",
    },
    item_details: [
      {
        id: `PKB-${input.plate.replace(/\s+/g, "")}`,
        price: input.grossAmount,
        quantity: 1,
        name: `Pengesahan STNK & TBPKP (${input.plate})`,
      },
    ],
    ...(input.finishUrl
      ? {
          callbacks: {
            finish: input.finishUrl,
            error: input.finishUrl,
          },
        }
      : {}),
  };

  const response = await snap.createTransaction(parameter);

  return {
    provider: "midtrans",
    snapToken: response.token,
    redirectUrl: response.redirect_url,
    paymentCode: `0383${input.orderId.replace(/\D/g, "").slice(-12).padStart(12, "0")}`,
  };
}

export async function fetchMidtransTransactionStatus(
  orderId: string
): Promise<MidtransStatusResponse> {
  const snap = createSnapClient();
  return snap.transaction.status(orderId);
}
