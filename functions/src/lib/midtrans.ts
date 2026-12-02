import * as midtransClient from "midtrans-client";
import { functionsConfig } from "../config";

export async function createSnapToken(params: {
  orderId: string;
  grossAmount: number;
  paymentMethod: string;
  customerName: string;
  plate: string;
}): Promise<{ provider: "midtrans" | "mock"; snapToken: string; redirectUrl?: string }> {
  if (functionsConfig.paymentMode === "midtrans" && functionsConfig.midtransServerKey) {
    const snap = new midtransClient.Snap({
      isProduction: functionsConfig.midtransIsProduction,
      serverKey: functionsConfig.midtransServerKey,
      clientKey: functionsConfig.midtransClientKey,
    });

    const map: Record<string, string[]> = {
      DANA: ["dana"],
      GOPAY: ["gopay"],
      OVO: ["ovo"],
      SHOPEEPAY: ["shopeepay"],
      QRIS: ["qris", "other_qris"],
      BRIVA: ["bri_va"],
    };

    const tx = await snap.createTransaction({
      transaction_details: {
        order_id: params.orderId,
        gross_amount: params.grossAmount,
      },
      enabled_payments: map[params.paymentMethod] || ["qris", "dana"],
      customer_details: {
        first_name: params.customerName,
      },
      item_details: [
        {
          id: params.plate,
          price: params.grossAmount,
          quantity: 1,
          name: `Pengesahan STNK (${params.plate})`,
        },
      ],
    });

    return {
      provider: "midtrans",
      snapToken: tx.token,
      redirectUrl: tx.redirect_url,
    };
  }

  return {
    provider: "mock",
    snapToken: `mock-snap-${params.orderId}`,
  };
}
