import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifyBearerToken } from "@/lib/server/firebaseAdmin";
import { syncMidtransStatusServer } from "@/lib/server/store";

const syncSchema = z.object({
  transactionId: z.string().min(4),
});

export async function POST(req: NextRequest) {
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

  const parsed = syncSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validasi gagal" }, { status: 400 });
  }

  try {
    const result = await syncMidtransStatusServer({
      transactionId: parsed.data.transactionId,
      ownerUid: user.uid,
    });
    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    if (err instanceof Error && err.message === "FORBIDDEN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    if (err instanceof Error && err.message === "NOT_FOUND") {
      return NextResponse.json({ error: "Transaksi tidak ditemukan" }, { status: 404 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal sinkronisasi status Midtrans" },
      { status: 500 }
    );
  }
}
