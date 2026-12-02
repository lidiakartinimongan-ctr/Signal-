import type {
  BillBreakdown,
  DeliveryOption,
  DeliveryStatus,
  PaymentMethod,
} from "@/types/transaction";
import type { TicketCategory } from "@/types/ticket";
import type { VehicleType } from "@/types/user";

export const APP_CONFIG = {
  name: "SIGNAL+",
  subtitle: "Samsat Digital Nasional Plus",
  defaultBillByType: {
    MOTOR: { pkb: 121000, opsen: 80000, swdkllj: 35000 },
    SEPEDA_MOTOR: { pkb: 121000, opsen: 80000, swdkllj: 35000 },
    MOBIL: { pkb: 1450000, opsen: 950000, swdkllj: 143000 },
    MOBIL_PENUMPANG: { pkb: 1450000, opsen: 950000, swdkllj: 143000 },
    MOBIL_BUS: { pkb: 2100000, opsen: 1380000, swdkllj: 163000 },
    MOBIL_BARANG: { pkb: 1850000, opsen: 1220000, swdkllj: 163000 },
    KENDARAAN_KHUSUS: { pkb: 1600000, opsen: 1050000, swdkllj: 143000 },
  },
} as const;

export const VEHICLE_CATEGORY_OPTIONS: Array<{ id: VehicleType; label: string }> = [
  { id: "MOBIL_PENUMPANG", label: "MOBIL PENUMPANG" },
  { id: "MOBIL_BUS", label: "MOBIL BUS" },
  { id: "MOBIL_BARANG", label: "MOBIL BARANG" },
  { id: "SEPEDA_MOTOR", label: "SEPEDA MOTOR" },
  { id: "KENDARAAN_KHUSUS", label: "KENDARAAN KHUSUS" },
];

export function normalizeVehicleCategoryLabel(type?: VehicleType | string): string {
  switch (type) {
    case "MOTOR":
    case "SEPEDA_MOTOR":
      return "SEPEDA MOTOR";
    case "MOBIL":
    case "MOBIL_PENUMPANG":
      return "MOBIL PENUMPANG";
    case "MOBIL_BUS":
      return "MOBIL BUS";
    case "MOBIL_BARANG":
      return "MOBIL BARANG";
    case "KENDARAAN_KHUSUS":
      return "KENDARAAN KHUSUS";
    default:
      return "SEPEDA MOTOR";
  }
}

export const DEFAULT_STAFF_EMAILS = ["petugas@samsat.signalplus.id"];

export function isStaffEmail(email?: string | null): boolean {
  if (!email) return false;
  const extra = (process.env.NEXT_PUBLIC_STAFF_EMAILS || process.env.STAFF_EMAILS || "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  const allowed = new Set([...DEFAULT_STAFF_EMAILS, ...extra]);
  return allowed.has(email.trim().toLowerCase());
}

export interface PaymentMethodMeta {
  id: PaymentMethod;
  label: string;
  category: "QR" | "VA" | "EWALLET";
  description: string;
  badge?: string;
}

export const PAYMENT_METHODS: PaymentMethodMeta[] = [
  {
    id: "QRIS",
    label: "QRIS",
    category: "QR",
    description: "Scan dari semua aplikasi pembayaran",
  },
  {
    id: "BRIVA",
    label: "BRIVA",
    category: "VA",
    description: "Virtual Account Bank BRI",
  },
  {
    id: "DANA",
    label: "DANA",
    category: "EWALLET",
    description: "Dompet digital DANA via Midtrans",
    badge: "POPULER",
  },
  {
    id: "GOPAY",
    label: "GoPay",
    category: "EWALLET",
    description: "Bayar instan via GoPay",
  },
  {
    id: "OVO",
    label: "OVO",
    category: "EWALLET",
    description: "Bayar instan via OVO Cash",
  },
  {
    id: "SHOPEEPAY",
    label: "ShopeePay",
    category: "EWALLET",
    description: "Bayar instan via ShopeePay",
  },
];

export interface DeliveryOptionMeta {
  id: DeliveryOption;
  label: string;
  shortLabel: string;
  courier: string;
  cost: number;
  etaText: string;
  etaDays: number;
  badge?: string;
}

export const DELIVERY_OPTIONS: DeliveryOptionMeta[] = [
  {
    id: "AMBIL_SAMSAT",
    label: "Ambil di Samsat",
    shortLabel: "Samsat",
    courier: "Loket Samsat",
    cost: 0,
    etaText: "Hari ini",
    etaDays: 0,
  },
  {
    id: "SKH",
    label: "Pos SKH (Kilat Khusus)",
    shortLabel: "SKH",
    courier: "Pos Indonesia",
    cost: 22500,
    etaText: "2-3 hari",
    etaDays: 3,
  },
  {
    id: "EXPRESS",
    label: "Pos Express",
    shortLabel: "Express",
    courier: "Pos Indonesia",
    cost: 29500,
    etaText: "1-2 hari",
    etaDays: 2,
  },
  {
    id: "SAME_DAY",
    label: "Same Day / Instant",
    shortLabel: "Same Day",
    courier: "Kurir Instan",
    cost: 45000,
    etaText: "3-6 jam",
    etaDays: 0,
    badge: "CEPAT",
  },
];

export const DELIVERY_STEPS: Array<{
  status: DeliveryStatus;
  title: string;
  description: string;
}> = [
  {
    status: "DIPROSES",
    title: "Diproses di Samsat",
    description: "Pembayaran terverifikasi, berkas pengesahan diproses petugas",
  },
  {
    status: "DICETAK",
    title: "Dicetak & Dikemas",
    description: "TBPKP fisik dicetak dan siap serah terima ke kurir",
  },
  {
    status: "DISERAHKAN_KURIR",
    title: "Diserahkan ke Kurir",
    description: "Dokumen diterima petugas kurir beserta nomor resi resmi",
  },
  {
    status: "DALAM_PERJALANAN",
    title: "Dalam Perjalanan",
    description: "Kurir sedang menuju alamat wajib pajak",
  },
  {
    status: "TIBA",
    title: "Tiba di Rumah",
    description: "TBPKP fisik diterima; e-TBPKP Sementara nonaktif",
  },
];

export const SAMSAT_REGIONS = [
  "Samsat Kota Depok",
  "Samsat Jakarta Selatan",
  "Samsat Jakarta Pusat",
  "Samsat Jakarta Barat",
  "Samsat Jakarta Timur",
  "Samsat Jakarta Utara",
  "Samsat Kota Bekasi",
  "Samsat Kota Tangerang",
  "Samsat Kota Bogor",
  "Samsat Kota Bandung",
  "Samsat Kota Surabaya",
  "Samsat Kota Semarang",
  "Samsat Kota Manokwari",
];

export const TICKET_CATEGORIES: Array<{ id: TicketCategory; label: string }> = [
  { id: "VERIFIKASI_DS", label: "Verifikasi Data & DS" },
  { id: "PEMBAYARAN", label: "Pembayaran & Midtrans" },
  { id: "PENGIRIMAN", label: "Pengiriman & Resi TBPKP" },
  { id: "LAINNYA", label: "Pertanyaan Lainnya" },
];

export function getDeliveryOptionMeta(option: DeliveryOption): DeliveryOptionMeta {
  return DELIVERY_OPTIONS.find((d) => d.id === option) ?? DELIVERY_OPTIONS[1];
}

export function getDefaultTaxByVehicleType(vehicleType: VehicleType = "MOTOR") {
  return APP_CONFIG.defaultBillByType[vehicleType] ?? APP_CONFIG.defaultBillByType.MOTOR;
}

export function calculateBillServer(
  deliveryOption: DeliveryOption,
  baseBill?: { pkb: number; opsen: number; swdkllj: number }
): BillBreakdown {
  const shippingCost = getDeliveryOptionMeta(deliveryOption).cost;
  const pkb = baseBill?.pkb ?? APP_CONFIG.defaultBillByType.MOTOR.pkb;
  const opsen = baseBill?.opsen ?? APP_CONFIG.defaultBillByType.MOTOR.opsen;
  const swdkllj = baseBill?.swdkllj ?? APP_CONFIG.defaultBillByType.MOTOR.swdkllj;
  return {
    pkb,
    opsen,
    swdkllj,
    shippingCost,
    total: pkb + opsen + swdkllj + shippingCost,
  };
}
