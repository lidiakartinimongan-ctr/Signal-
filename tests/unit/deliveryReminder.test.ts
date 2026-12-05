import { describe, expect, it } from "vitest";
import { getDeliveryVerificationReminderState } from "@/lib/utils/deliveryReminder";
import { normalizeTransaction } from "@/lib/utils/normalizeTransaction";

describe("Pengingat 12 Jam Verifikasi Penerimaan TBPKP Fisik", () => {
  it("belum memicu pengingat sebelum 12 jam setelah status TIBA", () => {
    const arrivedAt = "2026-12-06T00:00:00.000Z";
    const nowAt11h = Date.parse("2026-12-06T11:59:00.000Z");
    const tx = normalizeTransaction({
      id: "tx-arrive-1",
      plate: "PA 2431 CM",
      payment: {
        method: "QRIS",
        provider: "midtrans",
        orderId: "tx-arrive-1",
        idempotencyKey: "PAY-1",
        status: "LUNAS",
        paidAt: "2026-12-05T08:00:00.000Z",
      },
      delivery: {
        option: "SKH",
        courier: "Pos Indonesia",
        resi: "RESI-1",
        address: "Jl. Manunggal",
        status: "TIBA",
        estimatedArrival: "2026-12-09T00:00:00.000Z",
        arrivedAt,
      },
    });

    const state = getDeliveryVerificationReminderState(tx, nowAt11h);
    expect(state.overdue).toBe(false);
  });

  it("memicu pengingat setelah >= 12 jam bila pengguna belum verifikasi", () => {
    const arrivedAt = "2026-12-05T10:00:00.000Z";
    const nowAt13h = Date.parse("2026-12-05T23:00:00.000Z");
    const tx = normalizeTransaction({
      id: "tx-arrive-2",
      plate: "PT 6549 E",
      payment: {
        method: "QRIS",
        provider: "midtrans",
        orderId: "tx-arrive-2",
        idempotencyKey: "PAY-2",
        status: "LUNAS",
        paidAt: "2026-12-04T08:00:00.000Z",
      },
      delivery: {
        option: "SKH",
        courier: "Pos Indonesia",
        resi: "RESI-2",
        address: "Jl. Nabire",
        status: "TIBA",
        estimatedArrival: "2026-12-09T00:00:00.000Z",
      },
      statusHistory: [
        {
          status: "TIBA",
          label: "Tiba di Rumah",
          at: arrivedAt,
          source: "admin",
        },
      ],
    });

    const state = getDeliveryVerificationReminderState(tx, nowAt13h);
    expect(state.overdue).toBe(true);
    expect(state.hoursElapsed).toBe(13);
    expect(state.arrivedAt).toBe(arrivedAt);
  });

  it("menghentikan pengingat setelah pengguna mengonfirmasi atau melaporkan belum sampai", () => {
    const arrivedAt = "2026-12-05T10:00:00.000Z";
    const nowAt20h = Date.parse("2026-12-06T06:00:00.000Z");

    const confirmedTx = normalizeTransaction({
      id: "tx-confirmed",
      plate: "PA 2431 CM",
      payment: {
        method: "QRIS",
        provider: "midtrans",
        orderId: "tx-confirmed",
        idempotencyKey: "PAY-3",
        status: "LUNAS",
        paidAt: "2026-12-04T08:00:00.000Z",
      },
      delivery: {
        option: "SKH",
        courier: "Pos Indonesia",
        resi: "RESI-3",
        address: "Jl. Manunggal",
        status: "TIBA",
        estimatedArrival: "2026-12-09T00:00:00.000Z",
        arrivedAt,
        confirmedByUserAt: "2026-12-06T01:00:00.000Z",
        userReportStatus: "CONFIRMED",
      },
    });
    expect(getDeliveryVerificationReminderState(confirmedTx, nowAt20h).overdue).toBe(false);

    const reportedTx = normalizeTransaction({
      id: "tx-reported",
      plate: "PA 2431 CM",
      payment: {
        method: "QRIS",
        provider: "midtrans",
        orderId: "tx-reported",
        idempotencyKey: "PAY-4",
        status: "LUNAS",
        paidAt: "2026-12-04T08:00:00.000Z",
      },
      delivery: {
        option: "SKH",
        courier: "Pos Indonesia",
        resi: "RESI-4",
        address: "Jl. Manunggal",
        status: "TIBA",
        estimatedArrival: "2026-12-09T00:00:00.000Z",
        arrivedAt,
        userReportStatus: "NOT_RECEIVED",
      },
    });
    expect(getDeliveryVerificationReminderState(reportedTx, nowAt20h).overdue).toBe(false);
  });
});
