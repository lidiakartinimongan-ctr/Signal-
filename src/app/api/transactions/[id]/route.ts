import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifyBearerToken } from "@/lib/server/firebaseAdmin";
import {
  getTransactionForRequester,
  updateDeliveryOptionServer,
} from "@/lib/server/store";

export async function GET(
  req: NextRequest,
  context: { params: { id: string } }
) {
  const user = await verifyBearerToken(req.headers.get("authorization"));
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const data = await getTransactionForRequester(context.params.id, user);
    if (!data) {
      return NextResponse.json({ error: "Transaksi tidak ditemukan" }, { status: 404 });
    }
    return NextResponse.json(data, { status: 200 });
  } catch (err) {
    if (err instanceof Error && err.message === "FORBIDDEN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    return NextResponse.json({ error: "Gagal mengambil transaksi" }, { status: 500 });
  }
}

const patchDeliverySchema = z.object({
  deliveryOption: z.enum(["AMBIL_SAMSAT", "SKH", "EXPRESS", "SAME_DAY"]),
  shippingAddress: z.string().min(8).optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: { id: string } }
) {
  const user = await verifyBearerToken(req.headers.get("authorization"));
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = patchDeliverySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validasi gagal" }, { status: 400 });
  }

  try {
    const transaction = await updateDeliveryOptionServer({
      transactionId: context.params.id,
      ownerUid: user.uid,
      deliveryOption: parsed.data.deliveryOption,
      shippingAddress: parsed.data.shippingAddress,
    });
    return NextResponse.json({ transaction }, { status: 200 });
  } catch (err) {
    if (err instanceof Error && err.message === "FORBIDDEN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    if (err instanceof Error && err.message === "NOT_FOUND") {
      return NextResponse.json({ error: "Transaksi tidak ditemukan" }, { status: 404 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal mengubah kurir" },
      { status: 400 }
    );
  }
}
