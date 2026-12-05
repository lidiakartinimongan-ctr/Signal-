import { describe, expect, it } from "vitest";
import {
  deduplicateTransactionsPerVehicle,
  getVehicleSubmissionEligibility,
} from "@/lib/utils/vehicleEligibility";
import { normalizeTransaction } from "@/lib/utils/normalizeTransaction";

function makeTx(overrides: Parameters<typeof normalizeTransaction>[0]) {
  return normalizeTransaction(overrides);
}

describe("Vehicle DS Submission Eligibility", () => {
  it("mengizinkan kendaraan baru yang belum memiliki pengajuan", () => {
    const res = getVehicleSubmissionEligibility("PA 2431 CM", []);
    expect(res.eligible).toBe(true);
    expect(res.status).toBe("NEW");
  });

  it("menolak pengajuan ulang kendaraan yang sudah LUNAS sebelum masa tunggu selesai", () => {
    const recentPaidAt = new Date(Date.now() - 10 * 86400000).toISOString();
    const lunasTx = makeTx({
      id: "tx-lunas-1",
      plate: "B 6286 VUJ",
      submissionStatus: "LUNAS",
      payment: {
        method: "QRIS",
        provider: "midtrans",
        orderId: "tx-lunas-1",
        idempotencyKey: "PAY-1",
        status: "LUNAS",
        paidAt: recentPaidAt,
      },
    });

    const lockedRes = getVehicleSubmissionEligibility("b6286vuj", [lunasTx]);
    expect(lockedRes.eligible).toBe(false);
    expect(lockedRes.status).toBe("LUNAS_LOCKED");
    expect(lockedRes.reason).toContain("sudah LUNAS");

    // Kendaraan kedua milik user yang belum pengajuan tetap diizinkan
    const secondVehicleRes = getVehicleSubmissionEligibility("PA 2431 CM", [lunasTx]);
    expect(secondVehicleRes.eligible).toBe(true);
    expect(secondVehicleRes.status).toBe("NEW");
  });

  it("mengizinkan pengajuan ulang kendaraan LUNAS jika sudah melewati masa tunggu tahunan", () => {
    const oldPaidAt = new Date(Date.now() - 340 * 86400000).toISOString();
    const oldLunasTx = makeTx({
      id: "tx-lunas-old",
      plate: "B 6286 VUJ",
      submissionStatus: "SELESAI",
      payment: {
        method: "BRIVA",
        provider: "midtrans",
        orderId: "tx-lunas-old",
        idempotencyKey: "PAY-OLD",
        status: "LUNAS",
        paidAt: oldPaidAt,
      },
    });

    const res = getVehicleSubmissionEligibility("B 6286 VUJ", [oldLunasTx]);
    expect(res.eligible).toBe(true);
    expect(res.status).toBe("RENEWAL_ELIGIBLE");
  });

  it("menolak duplikat saat masih menunggu verifikasi tetapi mengizinkan perbaikan revisi", () => {
    const waitingTx = makeTx({
      id: "tx-wait",
      plate: "PA 1403 CM",
      submissionStatus: "MENUNGGU_VERIFIKASI_ADMIN",
    });
    expect(getVehicleSubmissionEligibility("PA 1403 CM", [waitingTx]).eligible).toBe(false);

    const revTx = makeTx({
      id: "tx-rev",
      plate: "PA 9999 XX",
      submissionStatus: "PERLU_REVISI",
    });
    const revRes = getVehicleSubmissionEligibility("PA 9999 XX", [revTx], "tx-rev");
    expect(revRes.eligible).toBe(true);
    expect(revRes.status).toBe("PERLU_REVISI");
  });

  it("menyaring duplikat pengajuan per kendaraan dan memprioritaskan status SELESAI", () => {
    const selesaiTx = makeTx({
      id: "tx-done",
      plate: "PA 2431 CM",
      submissionStatus: "SELESAI",
      payment: {
        method: "QRIS",
        provider: "midtrans",
        orderId: "tx-done",
        idempotencyKey: "PAY-DONE",
        status: "LUNAS",
      },
      delivery: {
        option: "SAME_DAY",
        courier: "Kurir Same Day",
        resi: "RESI-001",
        address: "Jl A",
        status: "TIBA",
        estimatedArrival: "2026-12-01T08:00:00.000Z",
      },
      updatedAt: "2026-12-01T06:49:40.865Z",
    });
    const lunasTx = makeTx({
      id: "tx-lunas",
      plate: "PA 2431 CM",
      submissionStatus: "LUNAS",
      payment: {
        method: "QRIS",
        provider: "midtrans",
        orderId: "tx-lunas",
        idempotencyKey: "PAY-L",
        status: "LUNAS",
      },
      updatedAt: "2026-12-02T10:14:45.722Z",
    });
    const siapBayarTx = makeTx({
      id: "tx-siap",
      plate: "PA 2431 CM",
      submissionStatus: "SIAP_BAYAR",
      updatedAt: "2026-12-02T10:17:43.339Z",
    });
    const waitTx = makeTx({
      id: "tx-wait",
      plate: "PA 2431 CM",
      submissionStatus: "MENUNGGU_VERIFIKASI_ADMIN",
      updatedAt: "2026-12-02T11:23:58.318Z",
    });
    const secondCarTx = makeTx({
      id: "tx-car2",
      plate: "PA 1403 CM",
      submissionStatus: "SIAP_BAYAR",
      updatedAt: "2026-12-02T12:00:00.000Z",
    });

    const deduped = deduplicateTransactionsPerVehicle([
      waitTx,
      siapBayarTx,
      lunasTx,
      selesaiTx,
      secondCarTx,
    ]);
    expect(deduped.map((t) => t.id)).toEqual(["tx-car2", "tx-done"]);
  });
});
