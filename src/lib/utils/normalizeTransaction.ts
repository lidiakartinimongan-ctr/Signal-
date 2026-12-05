import type { SubmissionStatus, Transaction } from "@/types/transaction";

export function computePaidTaxExpiryIso(
  paidAtIso?: string,
  fallbackIso?: string
): string {
  const parsed = paidAtIso ? Date.parse(paidAtIso) : NaN;
  if (Number.isFinite(parsed)) {
    const next = new Date(parsed);
    next.setFullYear(next.getFullYear() + 1);
    return next.toISOString();
  }
  if (fallbackIso) return fallbackIso;
  const fallbackDate = new Date();
  fallbackDate.setFullYear(fallbackDate.getFullYear() + 1);
  return fallbackDate.toISOString();
}

export function normalizeTransaction(raw: Partial<Transaction> & { id: string }): Transaction {
  const now = raw.updatedAt || raw.createdAt || new Date().toISOString();
  const paymentStatus = raw.payment?.status || "PENDING";
  const deliveryStatus = raw.delivery?.status || "DIPROSES";

  const inferredSubmissionStatus: SubmissionStatus =
    raw.submissionStatus ||
    (paymentStatus === "LUNAS"
      ? deliveryStatus === "TIBA"
        ? "SELESAI"
        : "LUNAS"
      : "SIAP_BAYAR");

  const bill = {
    pkb: raw.bill?.pkb ?? 121000,
    opsen: raw.bill?.opsen ?? 80000,
    swdkllj: raw.bill?.swdkllj ?? 35000,
    shippingCost: raw.bill?.shippingCost ?? 22500,
    total: raw.bill?.total ?? 258500,
  };

  const resolvedStnkExpiry =
    paymentStatus === "LUNAS" && raw.payment?.paidAt
      ? computePaidTaxExpiryIso(raw.payment.paidAt, raw.stnkExpiry || now)
      : raw.stnkExpiry || now;

  return {
    id: raw.id,
    ownerUid: raw.ownerUid || "",
    ownerName: raw.ownerName || "Warga SIGNAL+",
    vehicleId: raw.vehicleId || `veh-${raw.id}`,
    plate: raw.plate || "-",
    vehicleBrand: raw.vehicleBrand || "Kendaraan Bermotor",
    stnkExpiry: resolvedStnkExpiry,
    submissionStatus: inferredSubmissionStatus,
    ds: {
      nikMasked: raw.ds?.nikMasked || "Belum dilengkapi",
      phone: raw.ds?.phone || "-",
      chassisLast5: raw.ds?.chassisLast5 || "-----",
      bpkbNumber: raw.ds?.bpkbNumber,
      vehicleType: raw.ds?.vehicleType || "MOTOR",
      year: raw.ds?.year ?? 2022,
      samsatRegion: raw.ds?.samsatRegion || "Samsat Setempat",
      shippingAddress: raw.ds?.shippingAddress || raw.delivery?.address || "-",
      courierNote: raw.ds?.courierNote,
      agreedStatement: raw.ds?.agreedStatement ?? true,
      signerName: raw.ds?.signerName || raw.ownerName || "Warga SIGNAL+",
      signedAt: raw.ds?.signedAt || raw.createdAt || now,
      verifiedBy: raw.ds?.verifiedBy,
      verifiedAt: raw.ds?.verifiedAt,
      adminNote: raw.ds?.adminNote,
      revisionReason: raw.ds?.revisionReason,
    },
    bill,
    payment: {
      method: raw.payment?.method || "QRIS",
      provider: raw.payment?.provider || "midtrans",
      orderId: raw.payment?.orderId || raw.id,
      snapOrderId: raw.payment?.snapOrderId,
      snapOrderIds: Array.isArray(raw.payment?.snapOrderIds)
        ? raw.payment.snapOrderIds
        : undefined,
      paymentCode: raw.payment?.paymentCode,
      snapToken: raw.payment?.snapToken,
      snapRedirectUrl: raw.payment?.snapRedirectUrl,
      idempotencyKey: raw.payment?.idempotencyKey || `PAY-${raw.id}-001`,
      status: paymentStatus,
      paidAt: raw.payment?.paidAt,
      webhookReceivedAt: raw.payment?.webhookReceivedAt,
      expiresAt: raw.payment?.expiresAt,
    },
    delivery: {
      option: raw.delivery?.option || "SKH",
      courier: raw.delivery?.courier || "Pos Indonesia",
      resi: raw.delivery?.resi || "",
      address: raw.delivery?.address || raw.ds?.shippingAddress || "-",
      status: deliveryStatus,
      estimatedArrival: raw.delivery?.estimatedArrival || now,
      arrivedAt: raw.delivery?.arrivedAt,
      handoverAt: raw.delivery?.handoverAt,
      handoverDelayHours: raw.delivery?.handoverDelayHours,
      slaBreached: raw.delivery?.slaBreached,
      updatedBy: raw.delivery?.updatedBy,
      courierNote: raw.delivery?.courierNote,
      confirmedByUserAt: raw.delivery?.confirmedByUserAt,
      userReportStatus: raw.delivery?.userReportStatus,
      userReportNote: raw.delivery?.userReportNote,
      userReportedAt: raw.delivery?.userReportedAt,
    },
    eTbpkp: raw.eTbpkp ?? null,
    statusHistory: Array.isArray(raw.statusHistory) ? raw.statusHistory : [],
    createdAt: raw.createdAt || now,
    updatedAt: now,
  };
}
