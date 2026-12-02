import type { Request, Response } from "express";
import { db } from "../lib/firebaseAdmin";
import { verifyQrJwt } from "../lib/jwt";

export async function verifyTbpkpHandler(req: Request, res: Response) {
  if (req.method !== "POST") {
    res.status(405).json({ error: "Method Not Allowed" });
    return;
  }

  const qrToken = String(req.body?.qrToken || "");
  if (!qrToken) {
    res.status(400).json({ valid: false, reason: "Token QR wajib diisi" });
    return;
  }

  const result = verifyQrJwt(qrToken);
  if (!result.valid || !result.payload) {
    res.status(200).json({ valid: false, reason: result.reason });
    return;
  }

  const txSnap = await db.collection("transactions").doc(result.payload.txId).get();
  if (txSnap.exists) {
    const data = txSnap.data() as Record<string, unknown>;
    const eTbpkp = data.eTbpkp as { isActive?: boolean } | null;
    if (eTbpkp && eTbpkp.isActive === false) {
      res.status(200).json({
        valid: false,
        plate: result.payload.plate,
        reason: "e-TBPKP Sementara sudah nonaktif karena fisik telah tiba.",
      });
      return;
    }
  }

  res.status(200).json({
    valid: true,
    ...result.payload,
  });
}
