import { describe, expect, it } from "vitest";
import { signEtbpkpToken, verifyEtbpkpToken } from "@/lib/server/jwt";

describe("e-TBPKP JWT Signing & Verification", () => {
  it("menandatangani dan memverifikasi JWT e-TBPKP dengan benar", () => {
    const now = new Date().toISOString();
    const exp = new Date(Date.now() + 14 * 86400000).toISOString();
    const token = signEtbpkpToken({
      txId: "2026080421082318",
      plate: "B 6286 VUJ",
      ownerName: "Destyan Galih Pamungkas",
      etbpkpNumber: "ETB-2026-082318",
      status: "LUNAS",
      issuedAt: now,
      expiresAt: exp,
    });

    const verified = verifyEtbpkpToken(token);
    expect(verified.valid).toBe(true);
    expect(verified.payload?.plate).toBe("B 6286 VUJ");
    expect(verified.payload?.status).toBe("LUNAS");
  });

  it("menolak token QR yang dipalsukan", () => {
    const result = verifyEtbpkpToken("invalid.jwt.token.here");
    expect(result.valid).toBe(false);
    expect(result.reason).toBeDefined();
  });
});
