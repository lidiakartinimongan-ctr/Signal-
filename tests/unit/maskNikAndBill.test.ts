import { describe, expect, it } from "vitest";
import { calculateBillServer, isStaffEmail } from "@/lib/constants";
import { maskNik } from "@/lib/utils/maskNik";
import { normalizeTransaction } from "@/lib/utils/normalizeTransaction";

describe("NIK Masking, Staff Role, dan Custom Tagihan Admin", () => {
  it("menyensor NIK 16 digit dengan aman", () => {
    expect(maskNik("3171012345670001")).toBe("3171****0001");
  });

  it("menghitung total tagihan berdasarkan penetapan pajak Admin + ongkir", () => {
    const bill = calculateBillServer("EXPRESS", {
      pkb: 250000,
      opsen: 165000,
      swdkllj: 35000,
    });
    expect(bill.shippingCost).toBe(29500);
    expect(bill.total).toBe(479500);
  });

  it("mengenali email petugas samsat default", () => {
    expect(isStaffEmail("petugas@samsat.signalplus.id")).toBe(true);
    expect(isStaffEmail("warga@gmail.com")).toBe(false);
  });

  it("menormalisasi dokumen transaksi lama tanpa field ds", () => {
    const normalized = normalizeTransaction({
      id: "2026080421082318",
      ownerUid: "u1",
      plate: "B 6286 VUJ",
    });
    expect(normalized.ds.samsatRegion).toBeDefined();
    expect(normalized.ds.adminNote).toBeUndefined();
    expect(normalized.submissionStatus).toBe("SIAP_BAYAR");
  });

  it("menghitung masa berlaku pajak 1 tahun penuh sejak tanggal pembayaran lunas", () => {
    const normalized = normalizeTransaction({
      id: "2026120114060001",
      ownerUid: "u1",
      plate: "PA 2431 CM",
      stnkExpiry: "2027-02-18T00:00:00.000Z",
      submissionStatus: "LUNAS",
      payment: {
        method: "BRIVA",
        provider: "midtrans",
        orderId: "2026120114060001",
        idempotencyKey: "PAY-1",
        status: "LUNAS",
        paidAt: "2026-12-01T05:06:00.000Z",
      },
    });
    expect(normalized.stnkExpiry).toBe("2027-12-01T05:06:00.000Z");
  });
});
