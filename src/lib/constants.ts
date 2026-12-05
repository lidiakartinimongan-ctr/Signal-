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

export const VEHICLE_BRAND_OTHER = "LAINNYA (Ketik Manual)";
export const VEHICLE_MODEL_OTHER = "Tipe Lainnya (Ketik Manual)";

export const VEHICLE_BRAND_MODELS_BY_CATEGORY: Record<string, Record<string, string[]>> = {
  "SEPEDA MOTOR": {
    HONDA: [
      "BEAT",
      "VARIO 125",
      "VARIO 160",
      "SCOOPY",
      "PCX 160",
      "ADV 160",
      "GENIO",
      "STYLO 160",
      "SUPRA X 125",
      "REVO",
      "CRF 150L",
      "CB150R",
      "CBR150R",
    ],
    YAMAHA: [
      "NMAX",
      "AEROX 155",
      "MIO M3",
      "FAZZIO",
      "GRAND FILANO",
      "GEAR 125",
      "LEXI LX",
      "XMAX",
      "FREEGO",
      "MX KING 150",
      "R15",
      "VIXION",
      "WR 155R",
    ],
    SUZUKI: ["NEX II", "ADDRESS", "BURGMAN STREET", "SATRIA F150", "GSX-R150"],
    KAWASAKI: ["KLX 150", "NINJA 250", "ZX-25R", "W175"],
    VESPA: ["PRIMAVERA", "SPRINT", "LX 125", "GTS 150"],
    POLYTRON: ["FOX-R", "FOX-S"],
    ALVA: ["ONE", "CERVO"],
  },
  "MOBIL PENUMPANG": {
    TOYOTA: [
      "AVANZA",
      "VELOZ",
      "CALYA",
      "AGYA",
      "RAIZE",
      "RUSH",
      "KIJANG INNOVA",
      "INNOVA ZENIX",
      "FORTUNER",
      "YARIS",
      "YARIS CROSS",
      "VOXY",
      "ALPHARD",
    ],
    DAIHATSU: ["SIGRA", "XENIA", "AYLA", "TERIOS", "ROCKY", "SIRION", "LUXIO"],
    HONDA: ["BRIO", "HR-V", "BR-V", "WR-V", "CR-V", "CITY", "CIVIC", "MOBILIO", "JAZZ"],
    MITSUBISHI: ["XPANDER", "XPANDER CROSS", "PAJERO SPORT", "XFORCE", "MIRAGE"],
    SUZUKI: ["ERTIGA", "XL7", "BALENO", "IGNIS", "S-PRESSO", "JIMNY", "GRAND VITARA"],
    HYUNDAI: ["STARGAZER", "CRETA", "IONIQ 5", "PALISADE", "SANTA FE"],
    WULING: ["AIR EV", "BINGUOEV", "ALMAZ", "CONFERO", "CORTEZ", "CLOUD EV"],
    NISSAN: ["LIVINA", "SERENA", "KICKS E-POWER", "X-TRAIL"],
    MAZDA: ["CX-3", "CX-5", "MAZDA 2", "MAZDA 3"],
    BYD: ["ATTO 3", "DOLPHIN", "SEAL", "M6"],
    CHERY: ["OMODA 5", "TIGGO 7 PRO", "TIGGO 8"],
  },
  "MOBIL BUS": {
    HINO: ["RK8 / R260", "RN 285", "RM 280", "FB 130"],
    ISUZU: ["ELF MICROBUS", "ELF NQR", "GIGA BUS"],
    MITSUBISHI: ["FE 71 BUS", "COLT DIESEL BUS"],
    TOYOTA: ["HIACE", "COASTER", "DYNA BUS"],
    "MERCEDES-BENZ": ["OH 1526", "OH 1626", "OF 917"],
  },
  "MOBIL BARANG": {
    SUZUKI: ["CARRY PICK UP", "MEGA CARRY"],
    DAIHATSU: ["GRAN MAX PICK UP", "GRAN MAX BLIND VAN"],
    MITSUBISHI: ["L300 PICK UP", "TRITON", "CANTER FE 74", "FUSO FIGHTER"],
    TOYOTA: ["HILUX", "HILUX RANGGA", "DYNA"],
    ISUZU: ["TRAGA PICK UP", "PANTHER PICK UP", "ELF NMR", "GIGA"],
    HINO: ["DUTRO 130 HD", "RANGER 500"],
  },
  "KENDARAAN KHUSUS": {
    TOYOTA: ["HIACE AMBULANCE", "HILUX OPERASIONAL"],
    ISUZU: ["ELF AMBULANCE", "ELF RESCUE"],
    MITSUBISHI: ["L300 AMBULANCE", "TRITON RESCUE"],
    HINO: ["TANGKI / DAMKAR", "MOBIL DEREK"],
  },
};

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

export type PaymentCategory = "QR" | "VA" | "EWALLET" | "KANAL";

export interface PaymentMethodMeta {
  id: PaymentMethod;
  label: string;
  category: PaymentCategory;
  description: string;
  badge?: string;
}

export const PAYMENT_METHODS: PaymentMethodMeta[] = [
  {
    id: "QRIS",
    label: "QRIS",
    category: "QR",
    description: "Scan dari semua aplikasi pembayaran & mobile banking",
    badge: "POPULER",
  },
  {
    id: "BRIVA",
    label: "BRIVA",
    category: "VA",
    description: "Virtual Account Bank BRI",
  },
  {
    id: "BNIVA",
    label: "BNIVA",
    category: "VA",
    description: "Virtual Account Bank BNI",
  },
  {
    id: "MANDIRI_VA",
    label: "Mandiri Bill",
    category: "VA",
    description: "Mandiri Bill Payment via Midtrans",
  },
  {
    id: "BCAVA",
    label: "BCA VA",
    category: "VA",
    description: "Virtual Account Bank BCA",
  },
  {
    id: "SEABANK_VA",
    label: "SeaBank VA",
    category: "VA",
    description: "Virtual Account SeaBank",
  },
  {
    id: "OTHER_VA",
    label: "Permata / VA Lain",
    category: "VA",
    description: "Virtual Account Bank Permata & bank lain",
  },
  {
    id: "DANA",
    label: "DANA",
    category: "EWALLET",
    description: "Dompet digital DANA via Midtrans",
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
  {
    id: "KANAL_PEMBAYARAN",
    label: "Kanal Pembayaran",
    category: "KANAL",
    description: "Panduan & kode bayar kanal bank (BCA, BRI, Mandiri, BNI, Bank Papua, SeaBank)",
  },
];

export interface PaymentCategoryMeta {
  id: PaymentCategory;
  label: string;
  subtitle: string;
  badge?: string;
}

export const PAYMENT_CATEGORIES: PaymentCategoryMeta[] = [
  {
    id: "QR",
    label: "QRIS",
    subtitle: "Semua QR & M-Banking",
    badge: "POPULER",
  },
  {
    id: "VA",
    label: "Virtual Account",
    subtitle: "BRIVA, Mandiri Bill, SeaBank, dsb.",
  },
  {
    id: "EWALLET",
    label: "E-Wallet",
    subtitle: "DANA, GoPay, OVO, ShopeePay",
  },
  {
    id: "KANAL",
    label: "Kanal Pembayaran",
    subtitle: "BCA, BRI, Mandiri, BNI, Papua, SeaBank",
  },
];

export function getPaymentCategory(method: PaymentMethod): PaymentCategory {
  return PAYMENT_METHODS.find((m) => m.id === method)?.category ?? "QR";
}

export const VA_SIMULATOR_LINKS: Record<string, { label: string; url: string }> = {
  BRIVA: {
    label: "Buka Simulator BRI VA (Tanpa Uang Asli)",
    url: "https://simulator.sandbox.midtrans.com/bri/va/index",
  },
  BNIVA: {
    label: "Buka Simulator BNI VA (Tanpa Uang Asli)",
    url: "https://simulator.sandbox.midtrans.com/bni/va/index",
  },
  MANDIRI_VA: {
    label: "Buka Simulator Mandiri Bill (Tanpa Uang Asli)",
    url: "https://simulator.sandbox.midtrans.com/mandiri/bill/index",
  },
  BCAVA: {
    label: "Buka Simulator BCA VA (Tanpa Uang Asli)",
    url: "https://simulator.sandbox.midtrans.com/bca/va/index",
  },
  SEABANK_VA: {
    label: "Buka Simulator VA Midtrans (Tanpa Uang Asli)",
    url: "https://simulator.sandbox.midtrans.com/permata/va/index",
  },
  OTHER_VA: {
    label: "Buka Simulator Permata VA (Tanpa Uang Asli)",
    url: "https://simulator.sandbox.midtrans.com/permata/va/index",
  },
};

export interface KanalBankGuide {
  id: string;
  name: string;
  shortCode: string;
  brandBg: string;
  brandText: string;
  channelTitle: string;
  steps: string[];
}

export const KANAL_PEMBAYARAN_BANKS: KanalBankGuide[] = [
  {
    id: "BCA",
    name: "BANK BCA",
    shortCode: "BCA",
    brandBg: "bg-[#005BAC]",
    brandText: "text-white",
    channelTitle: "BCA MOBILE / MYBCA",
    steps: [
      "Login Aplikasi BCA Mobile (m-BCA) atau myBCA",
      'Pilih Menu "m-Payment" / "Bayar & Isi Ulang"',
      'Pilih Menu "Pajak" / "e-Samsat (SIGNAL)"',
      "Pilih Wilayah / Provinsi Samsat",
      'Input kode pembayaran, Klik "Kirim" / "Lanjut"',
      "Periksa detail kendaraan dan nominal tagihan, Klik \"OK\"",
      "Input PIN m-BCA / myBCA",
      "Bukti Transaksi Berhasil",
    ],
  },
  {
    id: "BRI",
    name: "BANK BRI",
    shortCode: "BRI",
    brandBg: "bg-[#00529C]",
    brandText: "text-white",
    channelTitle: "BRIMO",
    steps: [
      "Login Aplikasi BRImo",
      "Klik Fitur Tagihan",
      "Pilih Menu SIGNAL atau cari Fitur SIGNAL di Search Bar",
      "Pilih Wilayah",
      'Input kode pembayaran, Klik "Lanjutkan"',
      'Cek detail transaksi dan pilih sumber dana, Klik "Konfirmasi"',
      "Input 6 Digit PIN BRImo",
      "Struk Transaksi Berhasil",
    ],
  },
  {
    id: "MANDIRI",
    name: "BANK MANDIRI",
    shortCode: "MDR",
    brandBg: "bg-[#003D79]",
    brandText: "text-[#FFB81C]",
    channelTitle: "LIVIN' BY MANDIRI",
    steps: [
      "Login Aplikasi Livin' by Mandiri",
      'Pilih Menu "Bayar" / Multipayment',
      'Cari dan pilih penyedia jasa "SIGNAL" atau "e-Samsat"',
      "Pilih Wilayah / Provinsi Samsat",
      'Input kode pembayaran, Klik "Lanjutkan"',
      'Periksa detail tagihan dan sumber dana, Klik "Lanjut Bayar"',
      "Masukkan 6 Digit PIN Livin' by Mandiri",
      "Transaksi Berhasil & Simpan Resi Pembayaran",
    ],
  },
  {
    id: "BNI",
    name: "BANK BNI",
    shortCode: "BNI",
    brandBg: "bg-[#E55300]",
    brandText: "text-white",
    channelTitle: "BNI MOBILE / WONDR BY BNI",
    steps: [
      "Login Aplikasi wondr by BNI atau BNI Mobile Banking",
      'Pilih Menu "Pembayaran" / Bayar & Beli',
      'Pilih Menu "Pajak / Penerimaan Negara" → "e-Samsat / SIGNAL"',
      "Pilih Wilayah Samsat",
      'Input kode pembayaran, Klik "Lanjut"',
      "Cek detail kendaraan serta nominal pajak, lalu konfirmasi",
      "Input PIN / Password Transaksi BNI",
      "Struk Pembayaran Berhasil",
    ],
  },
  {
    id: "PAPUA",
    name: "BANK PAPUA",
    shortCode: "PAPUA",
    brandBg: "bg-[#0B6B3A]",
    brandText: "text-[#FCD116]",
    channelTitle: "PAPUA MOBILE / ATM BANK PAPUA",
    steps: [
      "Login Aplikasi Bank Papua Mobile atau masukkan kartu di ATM Bank Papua",
      'Pilih Menu "Pembayaran" → "Pajak Daerah / e-Samsat Papua"',
      "Pilih Wilayah Samsat (Papua / Papua Barat / Provinsi Papua lainnya)",
      "Input kode pembayaran tagihan SIGNAL",
      "Cek detail data pemilik, plat nomor, dan total tagihan",
      'Klik "Konfirmasi / Bayar" lalu masukkan 6 Digit PIN',
      "Simpan Struk Bukti Transaksi Berhasil",
    ],
  },
  {
    id: "SEABANK",
    name: "SEABANK",
    shortCode: "SEA",
    brandBg: "bg-[#F5530A]",
    brandText: "text-white",
    channelTitle: "APLIKASI SEABANK",
    steps: [
      "Buka dan Login ke Aplikasi SeaBank",
      'Pilih Menu "Bayar / Tagihan" atau "Transfer Bank / Virtual Account"',
      'Pilih kategori "Pajak / e-Samsat (SIGNAL)" atau Bank Virtual Account tujuan',
      'Input kode pembayaran / nomor VA, Klik "Lanjutkan"',
      "Periksa rincian tagihan pajak kendaraan Anda",
      'Klik "Konfirmasi Bayar" lalu masukkan 6 Digit PIN SeaBank',
      "Pembayaran Berhasil & Bukti Transaksi Tersimpan Otomatis",
    ],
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

export interface PapuaSamsatOffice {
  regency: string;
  samsatName: string;
  plateExample: string;
  suffixPrefixes: string[];
}

export interface PapuaProvinceCatalog {
  province: string;
  platePrefix: string;
  legacyPlatePrefix?: string;
  offices: PapuaSamsatOffice[];
}

export const PAPUA_SAMSAT_PROVINCES: PapuaProvinceCatalog[] = [
  {
    province: "Papua Barat",
    platePrefix: "PB",
    offices: [
      {
        regency: "Kab. Manokwari",
        samsatName: "Samsat Manokwari",
        plateExample: "PB 1403 MA",
        suffixPrefixes: ["M"],
      },
      {
        regency: "Kab. Manokwari Selatan",
        samsatName: "Samsat Manokwari Selatan",
        plateExample: "PB 1102 MS",
        suffixPrefixes: ["M"],
      },
      {
        regency: "Kab. Pegunungan Arfak",
        samsatName: "Samsat Pegunungan Arfak",
        plateExample: "PB 1054 MA",
        suffixPrefixes: ["M", "A"],
      },
      {
        regency: "Kab. Teluk Bintuni",
        samsatName: "Samsat Teluk Bintuni",
        plateExample: "PB 2041 BA",
        suffixPrefixes: ["B"],
      },
      {
        regency: "Kab. Teluk Wondama",
        samsatName: "Samsat Teluk Wondama",
        plateExample: "PB 3012 WA",
        suffixPrefixes: ["W"],
      },
      {
        regency: "Kab. Fakfak",
        samsatName: "Samsat Fakfak",
        plateExample: "PB 4088 FA",
        suffixPrefixes: ["F"],
      },
      {
        regency: "Kab. Kaimana",
        samsatName: "Samsat Kaimana",
        plateExample: "PB 5019 KA",
        suffixPrefixes: ["K"],
      },
    ],
  },
  {
    province: "Papua",
    platePrefix: "PA",
    offices: [
      {
        regency: "Kota Jayapura",
        samsatName: "Samsat Kota Jayapura",
        plateExample: "PA 1024 AA",
        suffixPrefixes: ["A"],
      },
      {
        regency: "Kab. Jayapura",
        samsatName: "Samsat Sentani (Kab. Jayapura)",
        plateExample: "PA 2180 JA",
        suffixPrefixes: ["J"],
      },
      {
        regency: "Kab. Keerom",
        samsatName: "Samsat Keerom",
        plateExample: "PA 3109 QA",
        suffixPrefixes: ["Q"],
      },
      {
        regency: "Kab. Sarmi",
        samsatName: "Samsat Sarmi",
        plateExample: "PA 4120 SA",
        suffixPrefixes: ["S"],
      },
      {
        regency: "Kab. Mamberamo Raya",
        samsatName: "Samsat Mamberamo Raya",
        plateExample: "PA 4501 RA",
        suffixPrefixes: ["R"],
      },
      {
        regency: "Kab. Biak Numfor",
        samsatName: "Samsat Biak",
        plateExample: "PA 2431 KA",
        suffixPrefixes: ["K", "C"],
      },
      {
        regency: "Kab. Supiori",
        samsatName: "Samsat Supiori",
        plateExample: "PA 2610 UA",
        suffixPrefixes: ["U"],
      },
      {
        regency: "Kab. Kepulauan Yapen",
        samsatName: "Samsat Serui (Kep. Yapen)",
        plateExample: "PA 2705 LA",
        suffixPrefixes: ["L"],
      },
      {
        regency: "Kab. Waropen",
        samsatName: "Samsat Waropen",
        plateExample: "PA 2811 PA",
        suffixPrefixes: ["P"],
      },
    ],
  },
  {
    province: "Papua Barat Daya",
    platePrefix: "PY",
    legacyPlatePrefix: "PB",
    offices: [
      {
        regency: "Kota Sorong",
        samsatName: "Samsat Kota Sorong",
        plateExample: "PY 1204 SA",
        suffixPrefixes: ["S", "A"],
      },
      {
        regency: "Kab. Sorong",
        samsatName: "Samsat Aimas (Kab. Sorong)",
        plateExample: "PY 2108 SB",
        suffixPrefixes: ["S", "V"],
      },
      {
        regency: "Kab. Sorong Selatan",
        samsatName: "Samsat Teminabuan (Sorong Selatan)",
        plateExample: "PY 3112 TA",
        suffixPrefixes: ["T", "S"],
      },
      {
        regency: "Kab. Raja Ampat",
        samsatName: "Samsat Waisai (Raja Ampat)",
        plateExample: "PY 4105 RA",
        suffixPrefixes: ["R", "K"],
      },
      {
        regency: "Kab. Tambrauw",
        samsatName: "Samsat Fef (Tambrauw)",
        plateExample: "PY 5102 FA",
        suffixPrefixes: ["F"],
      },
      {
        regency: "Kab. Maybrat",
        samsatName: "Samsat Kumurkek (Maybrat)",
        plateExample: "PY 6103 MA",
        suffixPrefixes: ["M", "Y"],
      },
    ],
  },
  {
    province: "Papua Tengah",
    platePrefix: "PT",
    legacyPlatePrefix: "PA",
    offices: [
      {
        regency: "Kab. Nabire",
        samsatName: "Samsat Nabire",
        plateExample: "PT 1025 EA",
        suffixPrefixes: ["E"],
      },
      {
        regency: "Kab. Mimika",
        samsatName: "Samsat Timika (Mimika)",
        plateExample: "PT 2208 DA",
        suffixPrefixes: ["D"],
      },
      {
        regency: "Kab. Paniai",
        samsatName: "Samsat Enarotali (Paniai)",
        plateExample: "PT 3104 CA",
        suffixPrefixes: ["C"],
      },
      {
        regency: "Kab. Puncak Jaya",
        samsatName: "Samsat Mulia (Puncak Jaya)",
        plateExample: "PT 4102 PA",
        suffixPrefixes: ["P"],
      },
      {
        regency: "Kab. Puncak",
        samsatName: "Samsat Ilaga (Puncak)",
        plateExample: "PT 4301 HA",
        suffixPrefixes: ["H"],
      },
      {
        regency: "Kab. Dogiyai",
        samsatName: "Samsat Kigamani (Dogiyai)",
        plateExample: "PT 5102 YA",
        suffixPrefixes: ["Y"],
      },
      {
        regency: "Kab. Deiyai",
        samsatName: "Samsat Tigi (Deiyai)",
        plateExample: "PT 5304 IA",
        suffixPrefixes: ["I"],
      },
      {
        regency: "Kab. Intan Jaya",
        samsatName: "Samsat Sugapa (Intan Jaya)",
        plateExample: "PT 6101 NA",
        suffixPrefixes: ["N"],
      },
    ],
  },
  {
    province: "Papua Selatan",
    platePrefix: "PS",
    legacyPlatePrefix: "PA",
    offices: [
      {
        regency: "Kab. Merauke",
        samsatName: "Samsat Merauke",
        plateExample: "PS 1042 GA",
        suffixPrefixes: ["G"],
      },
      {
        regency: "Kab. Boven Digoel",
        samsatName: "Samsat Tanah Merah (Boven Digoel)",
        plateExample: "PS 2105 VA",
        suffixPrefixes: ["V", "G"],
      },
      {
        regency: "Kab. Mappi",
        samsatName: "Samsat Kepi (Mappi)",
        plateExample: "PS 3108 MA",
        suffixPrefixes: ["M", "G"],
      },
      {
        regency: "Kab. Asmat",
        samsatName: "Samsat Agats (Asmat)",
        plateExample: "PS 4103 TA",
        suffixPrefixes: ["T", "G"],
      },
    ],
  },
  {
    province: "Papua Pegunungan",
    platePrefix: "PG",
    legacyPlatePrefix: "PA",
    offices: [
      {
        regency: "Kab. Jayawijaya",
        samsatName: "Samsat Wamena (Jayawijaya)",
        plateExample: "PG 1021 BA",
        suffixPrefixes: ["B"],
      },
      {
        regency: "Kab. Pegunungan Bintang",
        samsatName: "Samsat Oksibil (Peg. Bintang)",
        plateExample: "PG 2104 ZA",
        suffixPrefixes: ["Z", "B"],
      },
      {
        regency: "Kab. Yahukimo",
        samsatName: "Samsat Dekai (Yahukimo)",
        plateExample: "PG 3107 WA",
        suffixPrefixes: ["W", "B"],
      },
      {
        regency: "Kab. Tolikara",
        samsatName: "Samsat Karubaga (Tolikara)",
        plateExample: "PG 4102 XA",
        suffixPrefixes: ["X", "B"],
      },
      {
        regency: "Kab. Lanny Jaya",
        samsatName: "Samsat Tiom (Lanny Jaya)",
        plateExample: "PG 5106 LA",
        suffixPrefixes: ["L", "B"],
      },
      {
        regency: "Kab. Yalimo",
        samsatName: "Samsat Elelim (Yalimo)",
        plateExample: "PG 6103 YA",
        suffixPrefixes: ["Y", "B"],
      },
      {
        regency: "Kab. Mamberamo Tengah",
        samsatName: "Samsat Kobakma (Mamberamo Tengah)",
        plateExample: "PG 7102 MA",
        suffixPrefixes: ["M", "B"],
      },
      {
        regency: "Kab. Nduga",
        samsatName: "Samsat Kenyam (Nduga)",
        plateExample: "PG 8104 NA",
        suffixPrefixes: ["N", "B"],
      },
    ],
  },
];

export const SAMSAT_REGIONS = PAPUA_SAMSAT_PROVINCES.flatMap((p) =>
  p.offices.map((o) => o.samsatName)
);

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
