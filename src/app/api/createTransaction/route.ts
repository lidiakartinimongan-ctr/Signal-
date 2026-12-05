import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifyBearerToken } from "@/lib/server/firebaseAdmin";
import { checkRateLimit, createTransactionServer } from "@/lib/server/store";

const createTxSchema = z.object({
  transactionId: z.string().min(4),
  paymentMethod: z.enum([
    "QRIS",
    "BRIVA",
    "BNIVA",
    "MANDIRI_VA",
    "BCAVA",
    "SEABANK_VA",
    "OTHER_VA",
    "GOPAY",
    "DANA",
    "OVO",
    "SHOPEEPAY",
    "KANAL_PEMBAYARAN",
  ]),
  deliveryOption: z.enum(["AMBIL_SAMSAT", "SKH", "EXPRESS", "SAME_DAY"]),
  idempotencyKey: z.string().min(4).optional(),
});

export async function POST(req: NextRequest) {
  const user = await verifyBearerToken(req.headers.get("authorization"));
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!checkRateLimit(user.uid, 30)) {
    return NextResponse.json(
      { error: "Terlalu banyak permintaan. Coba lagi dalam 1 menit." },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = createTxSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validasi gagal", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const appOrigin = req.headers.get("origin") || req.nextUrl.origin;
    const result = await createTransactionServer({
      transactionId: parsed.data.transactionId,
      ownerUid: user.uid,
      ownerName: user.name,
      ownerEmail: user.email,
      paymentMethod: parsed.data.paymentMethod,
      deliveryOption: parsed.data.deliveryOption,
      idempotencyKey: parsed.data.idempotencyKey,
      appOrigin,
    });

    if (result.duplicate) {
      return NextResponse.json(
        {
          duplicate: true,
          code: "DUPLICATE",
          message: result.message,
          transaction: result.transaction,
        },
        { status: 409 }
      );
    }

    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    if (err instanceof Error && err.message === "FORBIDDEN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    if (err instanceof Error && err.message === "NOT_FOUND") {
      return NextResponse.json({ error: "Transaksi tidak ditemukan" }, { status: 404 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal membuat transaksi" },
      { status: 400 }
    );
  }
}
