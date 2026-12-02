export const functionsConfig = {
  paymentMode: process.env.PAYMENT_MODE || "mock",
  midtransServerKey: process.env.MIDTRANS_SERVER_KEY || "",
  midtransClientKey: process.env.MIDTRANS_CLIENT_KEY || "",
  midtransIsProduction: process.env.MIDTRANS_IS_PRODUCTION === "true",
  webhookToleranceSec: Number(process.env.MIDTRANS_WEBHOOK_TOLERANCE_SEC || 300),
  etbpkpJwtSecret:
    process.env.ETBPKP_JWT_SECRET || "signal-plus-dev-etbpkp-secret-min-32-chars",
  etbpkpJwtExpiresDays: Number(process.env.ETBPKP_JWT_EXPIRES_DAYS || 14),
};

export const DELIVERY_COSTS: Record<string, { cost: number; courier: string }> = {
  AMBIL_SAMSAT: { cost: 0, courier: "Loket Samsat" },
  SKH: { cost: 22500, courier: "Pos Indonesia" },
  EXPRESS: { cost: 29500, courier: "Pos Indonesia" },
  SAME_DAY: { cost: 45000, courier: "Kurir Instan" },
};

export function calculateBill(deliveryOption: string) {
  const shippingCost = DELIVERY_COSTS[deliveryOption]?.cost ?? 22500;
  const pkb = 121000;
  const opsen = 80000;
  const swdkllj = 35000;
  return {
    pkb,
    opsen,
    swdkllj,
    shippingCost,
    total: pkb + opsen + swdkllj + shippingCost,
  };
}
