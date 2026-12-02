import type { Request, Response } from "express";
import { z } from "zod";
import { calculateBill, DELIVERY_COSTS } from "../config";
import { auth, db } from "../lib/firebaseAdmin";
import { isIdempotencyKeyProcessed } from "../lib/idempotency";
import { createSnapToken } from "../lib/midtrans";

const schema = z.object({
  transactionId: z.string().min(4),
  paymentMethod: z.enum(["QRIS", "BRIVA", "GOPAY", "DANA", "OVO", "SHOPEEPAY"]),
  deliveryOption: z.enum(["AMBIL_SAMSAT", "SKH", "EXPRESS", "SAME_DAY"]),
  idempotencyKey: z.string().optional(),
});

export async function createTransactionHandler(req: Request, res: Response) {
  if (req.method !== "POST") {
    res.status(405).json({ error: "Method Not Allowed" });
    return;
  }

  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  let uid: string;
  try {
    const decoded = await auth.verifyIdToken(header.slice(7));
    uid = decoded.uid;
  } catch {
    res.status(401).json({ error: "Invalid Firebase ID Token" });
    return;
  }

  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Validasi gagal", details: parsed.error.flatten() });
    return;
  }

  const { transactionId, paymentMethod, deliveryOption, idempotencyKey } = parsed.data;
  const txRef = db.collection("transactions").doc(transactionId);
  const txSnap = await txRef.get();
  if (!txSnap.exists) {
    res.status(404).json({ error: "Transaksi tidak ditemukan" });
    return;
  }

  const txData = txSnap.data() as Record<string, unknown>;
  if (txData.ownerUid !== uid) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  const payment = (txData.payment || {}) as Record<string, unknown>;
  const key = idempotencyKey || String(payment.idempotencyKey || `PAY-${transactionId}-001`);
  const alreadyDone =
    (await isIdempotencyKeyProcessed(key)) || payment.status === "LUNAS";

  if (alreadyDone) {
    await db.collection("webhookLogs").add({
      transactionId,
      ownerUid: uid,
      provider: String(payment.provider || "midtrans"),
      event: "createTransaction.duplicate",
      status: "DUPLIKAT",
      signatureValid: true,
      isDuplicate: true,
      idempotencyKey: key,
      message: "DUPLIKAT DITOLAK — Idempotency Key sudah diproses, tidak ada double charge.",
      payload: { order_id: transactionId, idempotencyKey: key },
      receivedAt: new Date().toISOString(),
    });
    res.status(409).json({
      duplicate: true,
      message: "DUPLIKAT DITOLAK — Idempotency Key sudah diproses, tidak ada double charge.",
    });
    return;
  }

  const bill = calculateBill(deliveryOption);
  const snap = await createSnapToken({
    orderId: transactionId,
    grossAmount: bill.total,
    paymentMethod,
    customerName: String(txData.ownerName || "Warga SIGNAL+"),
    plate: String(txData.plate || "B 6286 VUJ"),
  });

  await txRef.update({
    bill,
    "payment.method": paymentMethod,
    "payment.provider": snap.provider,
    "payment.snapToken": snap.snapToken,
    "payment.idempotencyKey": key,
    "payment.status": "PENDING",
    "delivery.option": deliveryOption,
    "delivery.courier": DELIVERY_COSTS[deliveryOption]?.courier ?? "Pos Indonesia",
    updatedAt: new Date().toISOString(),
  });

  res.status(200).json({
    snapToken: snap.snapToken,
    orderId: transactionId,
    idempotencyKey: key,
    provider: snap.provider,
  });
}
