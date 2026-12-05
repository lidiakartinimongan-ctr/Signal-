export type UserRole = "warga" | "admin" | "samsat" | "cs";

export interface UserAddress {
  street: string;
  rtRw: string;
  kelurahan: string;
  kecamatan: string;
  city: string;
  postalCode: string;
}

export interface SignalUser {
  uid: string;
  name: string;
  email: string;
  phone: string;
  nikMasked: string;
  kkNumberMasked?: string;
  address?: UserAddress;
  role: UserRole;
  profileCompleted?: boolean;
  createdAt: string;
  updatedAt: string;
}

export type VehicleType =
  | "MOTOR"
  | "MOBIL"
  | "SEPEDA_MOTOR"
  | "MOBIL_PENUMPANG"
  | "MOBIL_BUS"
  | "MOBIL_BARANG"
  | "KENDARAAN_KHUSUS";

export type VehicleOwnershipType = "SENDIRI" | "KELUARGA_KK";

export type VehicleVerificationStatus =
  | "MENUNGGU_VERIFIKASI"
  | "TERVERIFIKASI"
  | "PERLU_REVISI";

export interface Vehicle {
  id: string;
  ownerUid: string;
  ownerName?: string;
  ownershipType?: VehicleOwnershipType;
  ownerNikMasked?: string;
  kkNumberMasked?: string;
  plate: string;
  chassisLast5: string;
  bpkbNumber?: string;
  brand: string;
  vehicleType: VehicleType;
  year: number;
  stnkExpiry: string;
  samsatRegion: string;
  verificationStatus: VehicleVerificationStatus;
  adminNote?: string;
  createdAt: string;
  updatedAt: string;
}
