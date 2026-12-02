import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { processWebhookMidtransServer } from "@/lib/server/store";

const webhookSchema = z.object({
  order_id: z.string().min(1),
  status_code: z.string().min(1),
  gross_amount: z.string().min(1),
  transaction_status: z.string().min(1),
  payment_type: z.string().default("qris"),
  signature_key: z.string().min(1),
  idempotency_key: z.string().optional(),
  transaction_time: z.string().optional(),
});

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = webhookSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Payload webhook tidak valid", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const result = await processWebhookMidtransServer(parsed.data);
  return NextResponse.json(result.body, { status: result.httpStatus });
}
