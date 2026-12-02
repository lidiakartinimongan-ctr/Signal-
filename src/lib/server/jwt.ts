import jwt from "jsonwebtoken";

export interface EtbpkpJwtPayload {
  txId: string;
  plate: string;
  ownerName: string;
  etbpkpNumber: string;
  status: "LUNAS";
  issuedAt: string;
  expiresAt: string;
}

function getJwtSecret(): string {
  return process.env.ETBPKP_JWT_SECRET || "signal-plus-dev-etbpkp-secret-min-32-chars";
}

export function getEtbpkpExpiryDays(): number {
  const raw = Number(process.env.ETBPKP_JWT_EXPIRES_DAYS || 14);
  return Number.isFinite(raw) && raw > 0 ? raw : 14;
}

export function signEtbpkpToken(payload: EtbpkpJwtPayload): string {
  const expiresInDays = getEtbpkpExpiryDays();
  return jwt.sign(payload, getJwtSecret(), {
    algorithm: "HS256",
    expiresIn: `${expiresInDays}d`,
    issuer: "signal-plus-samsat",
  });
}

export function verifyEtbpkpToken(token: string): {
  valid: boolean;
  payload?: EtbpkpJwtPayload;
  reason?: string;
} {
  try {
    const decoded = jwt.verify(token, getJwtSecret(), {
      algorithms: ["HS256"],
      issuer: "signal-plus-samsat",
    }) as EtbpkpJwtPayload;
    return { valid: true, payload: decoded };
  } catch (err) {
    if (err instanceof jwt.TokenExpiredError) {
      return { valid: false, reason: "Token e-TBPKP sudah kadaluarsa (>14 hari)." };
    }
    return { valid: false, reason: "Signature QR tidak valid atau telah dimodifikasi." };
  }
}
