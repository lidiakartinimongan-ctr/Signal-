import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isStaffRole, verifyBearerToken } from "@/lib/server/firebaseAdmin";
import { updateDeliveryByAdminServer } from "@/lib/server/store";

const deliverySchema = z.object({
  transactionId: z.string().min(4),
  status: z.enum([
    "DIPROSES",
    "DICETAK",
    "DISERAHKAN_KURIR",
    "DALAM_PERJALANAN",
    "TIBA",
  ]),
  resi: z.string().optional(),
  courierNote: z.string().optional(),
  slaBreached: z.boolean().optional(),
  handoverDelayHours: z.coerce.number().int().min(0).optional(),
});

export async function POST(req: NextRequest) {
  const user = await verifyBearerToken(req.headers.get("authorization"));
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isStaffRole(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = deliverySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validasi gagal" }, { status: 400 });
  }

  try {
    const transaction = await updateDeliveryByAdminServer({
      ...parsed.data,
      staff: user,
    });
    return NextResponse.json({ transaction }, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal memperbarui pengiriman" },
      { status: 400 }
    );
  }
}
