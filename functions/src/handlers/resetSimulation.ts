import type { Request, Response } from "express";
import { auth, db } from "../lib/firebaseAdmin";

export async function resetSimulationHandler(req: Request, res: Response) {
  if (req.method !== "POST") {
    res.status(405).json({ error: "Method Not Allowed" });
    return;
  }
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const decoded = await auth.verifyIdToken(header.slice(7));
  const transactionId = String(req.body?.transactionId || "");

  const txRef = db.collection("transactions").doc(transactionId);
  const snap = await txRef.get();
  if (!snap.exists) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  const data = snap.data() as Record<string, unknown>;
  if (data.ownerUid !== decoded.uid) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  const now = new Date().toISOString();
  const newKey = `PAY-${transactionId}-${Date.now().toString().slice(-4)}`;

  await txRef.update({
    "payment.status": "PENDING",
    "payment.paidAt": null,
    "payment.webhookReceivedAt": null,
    "payment.idempotencyKey": newKey,
    "delivery.status": "DIPROSES",
    "delivery.slaBreached": false,
    "delivery.handoverDelayHours": 0,
    eTbpkp: null,
    statusHistory: [
      {
        status: "MENUNGGU_PEMBAYARAN",
        label: "Simulasi direset ke status awal",
        at: now,
        source: "system",
      },
    ],
    updatedAt: now,
  });

  res.status(200).json({ ok: true, idempotencyKey: newKey });
}
