import type { Request, Response } from "express";
import { auth, db } from "../lib/firebaseAdmin";

const STEPS = ["DIPROSES", "DICETAK", "DISERAHKAN_KURIR", "DALAM_PERJALANAN", "TIBA"];

export async function simulateCourierHandler(req: Request, res: Response) {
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
  const action = String(req.body?.action || "NEXT_STEP");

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
  const delivery = (data.delivery || {}) as Record<string, unknown>;
  const history = Array.isArray(data.statusHistory) ? data.statusHistory : [];

  if (action === "HANDOVER_DELAY_48H") {
    await txRef.update({
      "delivery.status": "DIPROSES",
      "delivery.handoverDelayHours": 48,
      "delivery.slaBreached": true,
      statusHistory: [
        ...history,
        {
          status: "SLA_HANDOVER_DILANGGAR",
          label: "Handover Samsat >24 jam — e-TBPKP tetap AKTIF",
          at: now,
          source: "simulation",
        },
      ],
      updatedAt: now,
    });
    res.status(200).json({ ok: true });
    return;
  }

  const currentIdx = STEPS.indexOf(String(delivery.status || "DIPROSES"));
  const nextStatus = STEPS[Math.min(STEPS.length - 1, currentIdx + 1)];
  const updatePayload: Record<string, unknown> = {
    "delivery.status": nextStatus,
    "delivery.slaBreached": false,
    "delivery.handoverDelayHours": 0,
    statusHistory: [
      ...history,
      {
        status: nextStatus,
        label: `Status pengiriman: ${nextStatus}`,
        at: now,
        source: "simulation",
      },
    ],
    updatedAt: now,
  };
  if (nextStatus === "TIBA" && data.eTbpkp) {
    updatePayload["eTbpkp.isActive"] = false;
  }

  await txRef.update(updatePayload);
  res.status(200).json({ ok: true, status: nextStatus });
}
