import type { Request, Response } from "express";
import { functionsConfig } from "../config";
import { db } from "../lib/firebaseAdmin";
import { signQrJwt } from "../lib/jwt";
import { verifyMidtransSignature } from "../lib/verifySignature";

export async function webhookMidtransHandler(req: Request, res: Response) {
  if (req.method !== "POST") {
    res.status(405).json({ error: "Method Not Allowed" });
    return;
  }

  const {
    order_id: orderId,
    status_code: statusCode,
    gross_amount: grossAmount,
    transaction_status: transactionStatus,
    signature_key: signatureKey,
    idempotency_key: bodyIdemKey,
  } = req.body || {};

  if (!orderId || !statusCode || !grossAmount || !signatureKey) {
    res.status(400).json({ error: "Payload webhook tidak lengkap" });
    return;
  }

  const validSig = verifyMidtransSignature({
    orderId: String(orderId),
    statusCode: String(statusCode),
    grossAmount: String(grossAmount),
    signatureKey: String(signatureKey),
    serverKey: functionsConfig.midtransServerKey,
  });

  if (!validSig) {
    await db.collection("webhookLogs").add({
      transactionId: String(orderId),
      ownerUid: "system",
      provider: "midtrans",
      event: `webhook.${String(transactionStatus || "invalid")}`,
      status: "GAGAL",
      signatureValid: false,
      isDuplicate: false,
      message: "401 UNAUTHORIZED — Signature webhook tidak valid!",
      payload: { order_id: orderId, status_code: statusCode },
      receivedAt: new Date().toISOString(),
    });
    res.status(401).json({ error: "Invalid signature" });
    return;
  }

  const txRef = db.collection("transactions").doc(String(orderId));
  const now = new Date().toISOString();

  const txOutcome = await db.runTransaction(async (t) => {
    const txSnap = await t.get(txRef);
    if (!txSnap.exists) {
      return { notFound: true as const };
    }
    const data = txSnap.data() as Record<string, unknown>;
    const payment = (data.payment || {}) as Record<string, unknown>;
    const key = String(bodyIdemKey || payment.idempotencyKey || orderId);
    const idemRef = db.collection("idempotencyKeys").doc(key);
    const idemSnap = await t.get(idemRef);

    if (idemSnap.exists || payment.status === "LUNAS") {
      return { duplicate: true as const, ownerUid: String(data.ownerUid || ""), key };
    }

    const isSettled =
      transactionStatus === "settlement" || transactionStatus === "capture";
    const expiresAt = new Date(
      Date.now() + functionsConfig.etbpkpJwtExpiresDays * 86400000
    ).toISOString();
    const etbpkpNumber = `ETB-2026-${String(orderId).slice(-6)}`;
    const qrToken = isSettled
      ? signQrJwt({
          txId: String(orderId),
          plate: String(data.plate || ""),
          ownerName: String(data.ownerName || ""),
          etbpkpNumber,
          status: "LUNAS",
          issuedAt: now,
          expiresAt,
        })
      : "";

    const history = Array.isArray(data.statusHistory) ? data.statusHistory : [];
    t.update(txRef, {
      "payment.status": isSettled ? "LUNAS" : "FAILED",
      "payment.paidAt": isSettled ? now : null,
      "payment.webhookReceivedAt": now,
      eTbpkp: isSettled
        ? {
            number: etbpkpNumber,
            qrToken,
            issuedAt: now,
            expiresAt,
            isActive: true,
          }
        : null,
      statusHistory: [
        ...history,
        {
          status: isSettled ? "LUNAS" : "GAGAL",
          label: isSettled
            ? "Pembayaran LUNAS via Webhook & e-TBPKP Sementara terbit"
            : `Webhook status: ${String(transactionStatus)}`,
          at: now,
          source: "webhook",
        },
      ],
      updatedAt: now,
    });

    if (isSettled) {
      t.set(idemRef, {
        transactionId: String(orderId),
        ownerUid: String(data.ownerUid || ""),
        processedAt: now,
      });
    }

    return {
      duplicate: false as const,
      ownerUid: String(data.ownerUid || ""),
      key,
      isSettled,
    };
  });

  if ("notFound" in txOutcome && txOutcome.notFound) {
    res.status(404).json({ error: "Transaction not found" });
    return;
  }

  if ("duplicate" in txOutcome && txOutcome.duplicate) {
    await db.collection("webhookLogs").add({
      transactionId: String(orderId),
      ownerUid: txOutcome.ownerUid,
      provider: "midtrans",
      event: "webhook.duplicate",
      status: "DUPLIKAT",
      signatureValid: true,
      isDuplicate: true,
      idempotencyKey: txOutcome.key,
      message: "DUPLIKAT DITOLAK — Idempotency Key sudah diproses, tidak ada double charge.",
      payload: { order_id: orderId },
      receivedAt: now,
    });
    res.status(200).json({ status: "DUPLICATE" });
    return;
  }

  await db.collection("webhookLogs").add({
    transactionId: String(orderId),
    ownerUid: txOutcome.ownerUid,
    provider: "midtrans",
    event: `webhook.${String(transactionStatus)}`,
    status: txOutcome.isSettled ? "SUKSES" : "GAGAL",
    signatureValid: true,
    isDuplicate: false,
    idempotencyKey: txOutcome.key,
    message: txOutcome.isSettled
      ? "SUKSES — Settlement diterima via Webhook & e-TBPKP terbit"
      : `GAGAL — Status ${String(transactionStatus)}`,
    payload: { order_id: orderId, transaction_status: transactionStatus },
    receivedAt: now,
  });

  res.status(200).json({ status: "OK" });
}
