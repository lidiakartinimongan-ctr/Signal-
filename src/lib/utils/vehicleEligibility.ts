import type { Transaction } from "@/types/transaction";

export const ANNUAL_TAX_LOCK_DAYS = 335;

export type VehicleSubmissionEligibilityStatus =
  | "NEW"
  | "RENEWAL_ELIGIBLE"
  | "PERLU_REVISI"
  | "MENUNGGU_VERIFIKASI"
  | "SIAP_BAYAR"
  | "LUNAS_LOCKED";

export interface VehicleSubmissionEligibility {
  eligible: boolean;
  status: VehicleSubmissionEligibilityStatus;
  transaction?: Transaction;
  nextEligibleAt?: string;
  reason?: string;
}

export function normalizePlateCompact(plate: string): string {
  return plate.trim().replace(/\s+/g, "").toUpperCase();
}

function getTransactionPriority(tx: Transaction): number {
  if (tx.submissionStatus === "SELESAI" || tx.delivery.status === "TIBA") return 5;
  if (tx.payment.status === "LUNAS" || tx.submissionStatus === "LUNAS") return 4;
  if (tx.submissionStatus === "SIAP_BAYAR") return 3;
  if (tx.submissionStatus === "MENUNGGU_VERIFIKASI_ADMIN") return 2;
  if (tx.submissionStatus === "PERLU_REVISI") return 1;
  return 0;
}

export function deduplicateTransactionsPerVehicle(transactions: Transaction[]): Transaction[] {
  const byPlate = new Map<string, Transaction>();
  for (const tx of transactions) {
    const key = normalizePlateCompact(tx.plate) || tx.id;
    const existing = byPlate.get(key);
    if (!existing) {
      byPlate.set(key, tx);
      continue;
    }
    const nextRank = getTransactionPriority(tx);
    const currRank = getTransactionPriority(existing);
    if (
      nextRank > currRank ||
      (nextRank === currRank && tx.updatedAt.localeCompare(existing.updatedAt) > 0)
    ) {
      byPlate.set(key, tx);
    }
  }
  return Array.from(byPlate.values()).sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt)
  );
}

export function getVehicleSubmissionEligibility(
  plate: string,
  transactions: Transaction[],
  editTxId?: string | null
): VehicleSubmissionEligibility {
  const target = normalizePlateCompact(plate);
  if (!target) {
    return { eligible: true, status: "NEW" };
  }

  const matchingTxs = transactions
    .filter((tx) => normalizePlateCompact(tx.plate) === target)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  if (matchingTxs.length === 0) {
    return { eligible: true, status: "NEW" };
  }

  // Jika sedang memperbaiki pengajuan yang berstatus PERLU_REVISI
  if (editTxId) {
    const edited = matchingTxs.find((t) => t.id === editTxId);
    if (edited && edited.payment.status !== "LUNAS") {
      return {
        eligible: true,
        status: "PERLU_REVISI",
        transaction: edited,
      };
    }
  }

  const revisionTx = matchingTxs.find((t) => t.submissionStatus === "PERLU_REVISI");
  if (revisionTx) {
    return {
      eligible: true,
      status: "PERLU_REVISI",
      transaction: revisionTx,
      reason: `Kendaraan ${revisionTx.plate} memiliki pengajuan yang perlu direvisi.`,
    };
  }

  const lunasTx = matchingTxs.find((t) => t.payment.status === "LUNAS");
  if (lunasTx) {
    const paidBaseIso = lunasTx.payment.paidAt || lunasTx.updatedAt || lunasTx.createdAt;
    const paidAtMs = Date.parse(paidBaseIso);
    const lockUntilMs =
      (Number.isFinite(paidAtMs) ? paidAtMs : Date.now()) + ANNUAL_TAX_LOCK_DAYS * 86400000;

    if (Date.now() < lockUntilMs) {
      const nextEligibleIso = new Date(lockUntilMs).toISOString();
      const formattedDate = new Date(lockUntilMs).toLocaleDateString("id-ID", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
      return {
        eligible: false,
        status: "LUNAS_LOCKED",
        transaction: lunasTx,
        nextEligibleAt: nextEligibleIso,
        reason: `Kendaraan ${lunasTx.plate} sudah LUNAS pada periode berjalan dan belum dapat diajukan ulang sebelum ${formattedDate}.`,
      };
    }
  }

  const waitingTx = matchingTxs.find(
    (t) => t.submissionStatus === "MENUNGGU_VERIFIKASI_ADMIN"
  );
  if (waitingTx) {
    return {
      eligible: false,
      status: "MENUNGGU_VERIFIKASI",
      transaction: waitingTx,
      reason: `Kendaraan ${waitingTx.plate} sedang menunggu verifikasi Petugas Samsat dan tidak perlu diajukan ulang.`,
    };
  }

  const readyPayTx = matchingTxs.find(
    (t) => t.submissionStatus === "SIAP_BAYAR" && t.payment.status !== "LUNAS"
  );
  if (readyPayTx) {
    return {
      eligible: false,
      status: "SIAP_BAYAR",
      transaction: readyPayTx,
      reason: `Kendaraan ${readyPayTx.plate} sudah diverifikasi dan siap dibayar di menu Bayar.`,
    };
  }

  if (lunasTx) {
    return {
      eligible: true,
      status: "RENEWAL_ELIGIBLE",
      transaction: lunasTx,
    };
  }

  return { eligible: true, status: "NEW" };
}
