import type { Transaction } from "@/types/transaction";

export const TBPKP_CONFIRM_REMINDER_HOURS = 12;

export function getDeliveryArrivedAtIso(tx: Transaction): string | null {
  if (tx.delivery?.status !== "TIBA") return null;
  if (tx.delivery.arrivedAt && Number.isFinite(Date.parse(tx.delivery.arrivedAt))) {
    return tx.delivery.arrivedAt;
  }
  const arrivedEntries = (tx.statusHistory || []).filter((e) => e.status === "TIBA");
  const latestEntry = arrivedEntries[arrivedEntries.length - 1];
  if (latestEntry?.at && Number.isFinite(Date.parse(latestEntry.at))) {
    return latestEntry.at;
  }
  return tx.updatedAt || null;
}

export function getDeliveryVerificationReminderState(
  tx: Transaction,
  nowMs = Date.now()
): {
  overdue: boolean;
  arrivedAt: string | null;
  hoursElapsed: number;
} {
  if (
    tx.payment?.status !== "LUNAS" ||
    tx.delivery?.status !== "TIBA" ||
    Boolean(tx.delivery.confirmedByUserAt) ||
    tx.delivery.userReportStatus === "CONFIRMED" ||
    tx.delivery.userReportStatus === "NOT_RECEIVED"
  ) {
    return { overdue: false, arrivedAt: null, hoursElapsed: 0 };
  }

  const arrivedAt = getDeliveryArrivedAtIso(tx);
  if (!arrivedAt) {
    return { overdue: false, arrivedAt: null, hoursElapsed: 0 };
  }

  const arrivedMs = Date.parse(arrivedAt);
  if (!Number.isFinite(arrivedMs)) {
    return { overdue: false, arrivedAt, hoursElapsed: 0 };
  }

  const hoursElapsed = Math.max(0, (nowMs - arrivedMs) / 3_600_000);
  return {
    overdue: hoursElapsed >= TBPKP_CONFIRM_REMINDER_HOURS,
    arrivedAt,
    hoursElapsed,
  };
}
