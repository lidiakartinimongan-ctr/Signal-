import * as jwt from "jsonwebtoken";
import { functionsConfig } from "../config";

export interface EtbpkpPayload {
  txId: string;
  plate: string;
  ownerName: string;
  etbpkpNumber: string;
  status: "LUNAS";
  issuedAt: string;
  expiresAt: string;
}

export function signQrJwt(payload: EtbpkpPayload): string {
  return jwt.sign(payload, functionsConfig.etbpkpJwtSecret, {
    algorithm: "HS256",
    expiresIn: `${functionsConfig.etbpkpJwtExpiresDays}d`,
    issuer: "signal-plus-samsat",
  });
}

export function verifyQrJwt(token: string): { valid: boolean; payload?: EtbpkpPayload; reason?: string } {
  try {
    const decoded = jwt.verify(token, functionsConfig.etbpkpJwtSecret, {
      algorithms: ["HS256"],
      issuer: "signal-plus-samsat",
    }) as EtbpkpPayload;
    return { valid: true, payload: decoded };
  } catch (err) {
    if (err instanceof jwt.TokenExpiredError) {
      return { valid: false, reason: "Token e-TBPKP kadaluarsa (>14 hari)." };
    }
    return { valid: false, reason: "Signature QR tidak valid." };
  }
}
