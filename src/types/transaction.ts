import type { VehicleType } from "@/types/user";

export type PaymentMethod =
  | "QRIS"
  | "BRIVA"
  | "BNIVA"
  | "MANDIRI_VA"
  | "BCAVA"
  | "SEABANK_VA"
  | "OTHER_VA"
  | "GOPAY"
  | "DANA"
  | "OVO"
  | "SHOPEEPAY"
  | "KANAL_PEMBAYARAN";

export type PaymentStatus = "PENDING" | "LUNAS" | "EXPIRED" | "FAILED";

export type SubmissionStatus =
  | "MENUNGGU_VERIFIKASI_ADMIN"
  | "PERLU_REVISI"
  | "SIAP_BAYAR"
  | "LUNAS"
  | "SELESAI";

export type DeliveryOption =
  | "AMBIL_SAMSAT"
  | "SKH"
  | "EXPRESS"
  | "SAME_DAY";

export type DeliveryStatus =
  | "DIPROSES"
  | "DICETAK"
  | "DISERAHKAN_KURIR"
  | "DALAM_PERJALANAN"
  | "TIBA";

export interface BillBreakdown {
  pkb: number;
  opsen: number;
  swdkllj: number;
  shippingCost: number;
  total: number;
}

export interface DigitalStatementInfo {
  nikMasked: string;
  phone: string;
  chassisLast5: string;
  bpkbNumber?: string;
  vehicleType: VehicleType;
  year: number;
  samsatRegion: string;
  shippingAddress: string;
  courierNote?: string;
  agreedStatement: boolean;
  signerName: string;
  signedAt: string;
  verifiedBy?: string;
  verifiedAt?: string;
  adminNote?: string;
  revisionReason?: string;
}

export interface PaymentInfo {
  method: PaymentMethod;
  provider: "midtrans" | "mock";
  orderId: string;
  snapOrderId?: string;
  snapOrderIds?: string[];
  paymentCode?: string;
  snapToken?: string;
  snapRedirectUrl?: string;
  idempotencyKey: string;
  status: PaymentStatus;
  paidAt?: string;
  webhookReceivedAt?: string;
  expiresAt?: string;
}

export interface DeliveryInfo {
  option: DeliveryOption;
  courier: string;
  resi: string;
  address: string;
  status: DeliveryStatus;
  estimatedArrival: string;
  arrivedAt?: string;
  handoverAt?: string;
  handoverDelayHours?: number;
  slaBreached?: boolean;
  updatedBy?: string;
  courierNote?: string;
  confirmedByUserAt?: string;
  userReportStatus?: "CONFIRMED" | "NOT_RECEIVED";
  userReportNote?: string;
  userReportedAt?: string;
}

export interface EtbpkpInfo {
  number: string;
  qrToken: string;
  issuedAt: string;
  expiresAt: string;
  isActive: boolean;
}

export interface StatusHistoryEntry {
  status: string;
  label: string;
  at: string;
  source: "webhook" | "admin" | "warga" | "system";
  actorName?: string;
}

export interface Transaction {
  id: string;
  ownerUid: string;
  ownerName: string;
  vehicleId: string;
  plate: string;
  vehicleBrand: string;
  stnkExpiry: string;
  submissionStatus: SubmissionStatus;
  ds: DigitalStatementInfo;
  bill: BillBreakdown;
  payment: PaymentInfo;
  delivery: DeliveryInfo;
  eTbpkp: EtbpkpInfo | null;
  statusHistory: StatusHistoryEntry[];
  createdAt: string;
  updatedAt: string;
}
