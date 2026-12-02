import { describe, expect, it } from "vitest";
import { calculateBillServer } from "@/lib/constants";
import { formatRupiah } from "@/lib/utils/formatRupiah";
import { maskPlate } from "@/lib/utils/maskPlate";

describe("Kalkulasi Tagihan Server & Util", () => {
  it("menghitung total Ambil di Samsat (ongkir 0) dengan benar", () => {
    const bill = calculateBillServer("AMBIL_SAMSAT");
    expect(bill.shippingCost).toBe(0);
    expect(bill.total).toBe(236000);
  });

  it("menghitung total Pos SKH (22.500) = Rp 258.500", () => {
    const bill = calculateBillServer("SKH");
    expect(bill.shippingCost).toBe(22500);
    expect(bill.total).toBe(258500);
    expect(formatRupiah(bill.total)).toBe("Rp 258.500");
  });

  it("menghitung total Pos Express (29.500) & Same Day (45.000)", () => {
    expect(calculateBillServer("EXPRESS").total).toBe(265500);
    expect(calculateBillServer("SAME_DAY").total).toBe(281000);
  });

  it("menyensor plat nomor untuk perlindungan PII", () => {
    expect(maskPlate("B 6286 VUJ")).toBe("B 62** VUJ");
  });
});
