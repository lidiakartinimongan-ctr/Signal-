import { describe, expect, it } from "vitest";
import { checkIdempotencyState } from "@/lib/server/idempotency";

describe("Idempotency Check", () => {
  it("mengizinkan transaksi baru yang belum pernah diproses", () => {
    const res = checkIdempotencyState({
      processedKeys: new Set<string>(["PAY-2026-000"]),
      incomingKey: "PAY-2026-001",
      currentPaymentStatus: "PENDING",
    });
    expect(res.isDuplicate).toBe(false);
  });

  it("menolak key yang sudah pernah diproses (anti double charge)", () => {
    const res = checkIdempotencyState({
      processedKeys: new Set<string>(["PAY-2026-001"]),
      incomingKey: "PAY-2026-001",
      currentPaymentStatus: "PENDING",
    });
    expect(res.isDuplicate).toBe(true);
    expect(res.reason).toContain("DUPLIKAT DITOLAK");
  });

  it("menolak pembayaran ulang jika status transaksi sudah LUNAS", () => {
    const res = checkIdempotencyState({
      processedKeys: [],
      incomingKey: "PAY-2026-002",
      currentPaymentStatus: "LUNAS",
    });
    expect(res.isDuplicate).toBe(true);
  });
});
