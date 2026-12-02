import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifyBearerToken } from "@/lib/server/firebaseAdmin";
import {
  confirmDeliveryReceivedServer,
  reportDeliveryNotReceivedServer,
} from "@/lib/server/store";

const confirmDeliverySchema = z
  .object({
    action: z.enum(["CONFIRM_RECEIVED", "NOT_RECEIVED"]).default("CONFIRM_RECEIVED"),
    note: z.string().max(400).optional(),
  })
  .optional();

export async function POST(
  req: NextRequest,
  context: { params: { id: string } }
) {
  const user = await verifyBearerToken(req.headers.get("authorization"));
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown = undefined;
  try {
    const rawText = await req.text();
    if (rawText.trim()) {
      body = JSON.parse(rawText);
    }
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = confirmDeliverySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Validasi gagal" },
      { status: 400 }
    );
  }

  const action = parsed.data?.action || "CONFIRM_RECEIVED";

  try {
    const transaction =
      action === "NOT_RECEIVED"
        ? await reportDeliveryNotReceivedServer({
            transactionId: context.params.id,
            ownerUid: user.uid,
            ownerName: user.name,
            ownerEmail: user.email,
            note: parsed.data?.note,
          })
        : await confirmDeliveryReceivedServer({
            transactionId: context.params.id,
            ownerUid: user.uid,
            ownerName: user.name,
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
      { error: err instanceof Error ? err.message : "Gagal memproses konfirmasi pengiriman" },
      { status: 400 }
    );
  }
}
