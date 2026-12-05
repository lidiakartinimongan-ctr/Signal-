"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  CarFront,
  CheckCircle2,
  ClipboardCheck,
  ClipboardEdit,
  CreditCard,
  FileBadge2,
  FileSignature,
  Lock,
  MapPin,
  Plus,
  Send,
  Truck,
  UserCheck,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/badge";
import { ScrollableSelect } from "@/components/ui/scrollable-select";
import { DeliveryOptionCard } from "@/components/payment/DeliveryOptionCard";
import { useAuth } from "@/hooks/useAuth";
import { useTransaction } from "@/hooks/useTransaction";
import { useVehicles } from "@/hooks/useVehicles";
import {
  normalizeVehicleCategoryLabel,
  PAPUA_SAMSAT_PROVINCES,
  SAMSAT_REGIONS,
} from "@/lib/constants";
import { cn } from "@/lib/utils/cn";
import { getAuthToken } from "@/lib/firebase/auth";
import {
  notifyLocalTransactionUpdate,
  notifyLocalVehiclesUpdate,
} from "@/lib/firebase/firestore";
import {
  getVehicleSubmissionEligibility,
  normalizePlateCompact,
  type VehicleSubmissionEligibility,
} from "@/lib/utils/vehicleEligibility";
import { useAppStore } from "@/store/appStore";
import type { DeliveryOption, Transaction } from "@/types/transaction";
import type { UserAddress, Vehicle } from "@/types/user";

interface RegisteredVehicleOption {
  key: string;
  vehicleId?: string;
  plate: string;
  brand: string;
  year: number;
  chassisLast5: string;
  bpkbNumber?: string;
  samsatRegion: string;
  vehicleType: Vehicle["vehicleType"];
  ownershipType: "SENDIRI" | "KELUARGA_KK";
  ownerName?: string;
  ownerNikMasked?: string;
  eligibility: VehicleSubmissionEligibility;
}

function formatFullAddress(address?: UserAddress): string {
  if (!address || !address.street?.trim()) return "";
  return [
    address.street?.trim(),
    address.rtRw ? `RT/RW ${address.rtRw.trim()}` : "",
    address.kelurahan?.trim(),
    address.kecamatan?.trim(),
    address.city?.trim(),
    address.postalCode?.trim(),
  ]
    .filter(Boolean)
    .join(", ");
}

function getEligibilityOptionTag(eligibility: VehicleSubmissionEligibility): string {
  switch (eligibility.status) {
    case "PERLU_REVISI":
      return "PERLU REVISI";
    case "MENUNGGU_VERIFIKASI":
      return "MENUNGGU VERIFIKASI";
    case "SIAP_BAYAR":
      return "SIAP BAYAR";
    case "LUNAS_LOCKED":
      return "SUDAH LUNAS";
    default:
      return "SIAP AJUKAN DS";
  }
}

export function PengajuanFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editTxId = searchParams.get("edit");
  const paramVehicleId = searchParams.get("vehicleId");
  const paramPlate = searchParams.get("plate");

  const { user } = useAuth();
  const { transactions, setSelectedTxId, loading: txLoading } = useTransaction(user?.uid);
  const { vehicles, loading: vehLoading } = useVehicles(user?.uid);
  const showToast = useAppStore((s) => s.showToast);
  const addNotification = useAppStore((s) => s.addNotification);

  const editTarget = useMemo(
    () => (editTxId ? transactions.find((t) => t.id === editTxId) || null : null),
    [editTxId, transactions]
  );

  // Tampilkan SEMUA kendaraan yang sudah terdaftar agar bisa dipilih langsung di Ajukan DS & Bayar
  const registeredVehicles = useMemo<RegisteredVehicleOption[]>(() => {
    const map = new Map<string, RegisteredVehicleOption>();

    vehicles.forEach((v) => {
      const compact = normalizePlateCompact(v.plate);
      map.set(compact, {
        key: v.id,
        vehicleId: v.id,
        plate: v.plate,
        brand: v.brand,
        year: v.year,
        chassisLast5: v.chassisLast5,
        bpkbNumber: v.bpkbNumber,
        samsatRegion: v.samsatRegion || SAMSAT_REGIONS[0],
        vehicleType: v.vehicleType,
        ownershipType: v.ownershipType || "SENDIRI",
        ownerName: v.ownerName,
        ownerNikMasked: v.ownerNikMasked,
        eligibility: getVehicleSubmissionEligibility(v.plate, transactions, editTxId),
      });
    });

    transactions.forEach((tx) => {
      const compact = normalizePlateCompact(tx.plate);
      if (tx.submissionStatus === "PERLU_REVISI" && !map.has(compact)) {
        map.set(compact, {
          key: tx.vehicleId || tx.id,
          vehicleId: tx.vehicleId,
          plate: tx.plate,
          brand: tx.vehicleBrand.replace(/\s*\(\d{4}\)$/, ""),
          year: tx.ds?.year || 2022,
          chassisLast5:
            tx.ds?.chassisLast5 && /^[A-Za-z0-9]{5}$/.test(tx.ds.chassisLast5)
              ? tx.ds.chassisLast5
              : "",
          bpkbNumber: tx.ds?.bpkbNumber,
          samsatRegion: tx.ds?.samsatRegion || SAMSAT_REGIONS[0],
          vehicleType: tx.ds?.vehicleType || "SEPEDA_MOTOR",
          ownershipType: "SENDIRI",
          ownerName: tx.ownerName,
          eligibility: getVehicleSubmissionEligibility(tx.plate, transactions, editTxId),
        });
      }
    });

    const list = Array.from(map.values());
    list.sort((a, b) => Number(b.eligibility.eligible) - Number(a.eligibility.eligible));

    if (paramVehicleId || paramPlate) {
      const targetCompact = paramPlate ? normalizePlateCompact(paramPlate) : "";
      list.sort((a, b) => {
        const aMatch =
          (paramVehicleId && a.vehicleId === paramVehicleId) ||
          (targetCompact && normalizePlateCompact(a.plate) === targetCompact);
        const bMatch =
          (paramVehicleId && b.vehicleId === paramVehicleId) ||
          (targetCompact && normalizePlateCompact(b.plate) === targetCompact);
        if (aMatch && !bMatch) return -1;
        if (!aMatch && bMatch) return 1;
        return 0;
      });
    }

    return list;
  }, [vehicles, transactions, editTxId, paramVehicleId, paramPlate]);

  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  useEffect(() => {
    if (editTarget) {
      const found = registeredVehicles.find(
        (v) => normalizePlateCompact(v.plate) === normalizePlateCompact(editTarget.plate)
      );
      if (found) {
        setSelectedKey(found.key);
        return;
      }
    }
    if (paramVehicleId || paramPlate) {
      const targetCompact = paramPlate ? normalizePlateCompact(paramPlate) : "";
      const found = registeredVehicles.find(
        (v) =>
          (paramVehicleId && v.vehicleId === paramVehicleId) ||
          (targetCompact && normalizePlateCompact(v.plate) === targetCompact)
      );
      if (found) {
        setSelectedKey(found.key);
        return;
      }
    }
    if (!selectedKey || !registeredVehicles.some((v) => v.key === selectedKey)) {
      setSelectedKey(registeredVehicles[0]?.key ?? null);
    }
  }, [registeredVehicles, editTarget, paramVehicleId, paramPlate, selectedKey]);

  const selectedVehicle = useMemo(
    () => registeredVehicles.find((v) => v.key === selectedKey) ?? registeredVehicles[0] ?? null,
    [registeredVehicles, selectedKey]
  );

  // Pengiriman & Pengesahan DS state
  const OTHER_DEST_PROVINCE = "Provinsi Lainnya (Ketik Manual)";
  const [deliveryScope, setDeliveryScope] = useState<"SAME_REGION" | "OUT_OF_REGION">(
    "SAME_REGION"
  );
  const [sameAsHome, setSameAsHome] = useState(true);
  const [shippingAddress, setShippingAddress] = useState("");
  const [destProvince, setDestProvince] = useState(PAPUA_SAMSAT_PROVINCES[0].province);
  const [destRegency, setDestRegency] = useState(
    PAPUA_SAMSAT_PROVINCES[0].offices[0].regency
  );
  const [customDestProvince, setCustomDestProvince] = useState("");
  const [customDestRegency, setCustomDestRegency] = useState("");
  const [outRegionDetailAddress, setOutRegionDetailAddress] = useState("");
  const [courierNote, setCourierNote] = useState("");
  const [deliveryOption, setDeliveryOption] = useState<DeliveryOption>("SAME_DAY");
  const [signerName, setSignerName] = useState("");
  const [agreedStatement, setAgreedStatement] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const signerInitializedRef = useRef(false);

  const profileAddressText = useMemo(() => formatFullAddress(user?.address), [user?.address]);

  const destProvinceOptions = useMemo(
    () => [...PAPUA_SAMSAT_PROVINCES.map((p) => p.province), OTHER_DEST_PROVINCE],
    []
  );
  const activeDestProvinceObj = useMemo(
    () => PAPUA_SAMSAT_PROVINCES.find((p) => p.province === destProvince) ?? null,
    [destProvince]
  );
  const destRegencyOptions = useMemo(
    () =>
      activeDestProvinceObj ? activeDestProvinceObj.offices.map((o) => o.regency) : [],
    [activeDestProvinceObj]
  );

  const resolvedDestProvince =
    destProvince === OTHER_DEST_PROVINCE ? customDestProvince.trim() : destProvince;
  const resolvedDestRegency =
    destProvince === OTHER_DEST_PROVINCE ? customDestRegency.trim() : destRegency;

  const finalShippingAddress = useMemo(() => {
    if (deliveryScope === "SAME_REGION") {
      return shippingAddress.trim();
    }
    const parts = [
      outRegionDetailAddress.trim(),
      resolvedDestRegency,
      resolvedDestProvince ? `Prov. ${resolvedDestProvince}` : "",
    ].filter(Boolean);
    return parts.join(", ");
  }, [
    deliveryScope,
    shippingAddress,
    outRegionDetailAddress,
    resolvedDestRegency,
    resolvedDestProvince,
  ]);

  const handleDeliveryScopeChange = (nextScope: "SAME_REGION" | "OUT_OF_REGION") => {
    setDeliveryScope(nextScope);
    if (nextScope === "OUT_OF_REGION") {
      if (deliveryOption === "AMBIL_SAMSAT" || deliveryOption === "SAME_DAY") {
        setDeliveryOption("EXPRESS");
      }
      if (!outRegionDetailAddress && profileAddressText) {
        setOutRegionDetailAddress(user?.address?.street || "");
      }
    }
  };

  const handleDestProvinceChange = (nextProv: string) => {
    setDestProvince(nextProv);
    const found = PAPUA_SAMSAT_PROVINCES.find((p) => p.province === nextProv);
    if (found && found.offices.length > 0) {
      setDestRegency(found.offices[0].regency);
    }
  };

  useEffect(() => {
    if (editTarget) {
      signerInitializedRef.current = true;
      setSameAsHome(false);
      setShippingAddress(editTarget.ds?.shippingAddress || profileAddressText);
      setCourierNote(editTarget.ds?.courierNote || "");
      setDeliveryOption(editTarget.delivery.option);
      setSignerName(editTarget.ds?.signerName || user?.name || "");
      setAgreedStatement(false);
      return;
    }
    if (user?.name && !signerInitializedRef.current) {
      signerInitializedRef.current = true;
      setSignerName(user.name);
    }
  }, [editTarget, user?.name, profileAddressText]);

  useEffect(() => {
    if (sameAsHome && profileAddressText) {
      setShippingAddress(profileAddressText);
    }
  }, [sameAsHome, profileAddressText]);

  // Validasi kelengkapan Data Diri dari Profil (dikelola di menu Profil)
  const missingProfileItems = useMemo(() => {
    const missing: string[] = [];
    if (!user?.name || user.name.trim().length < 3) missing.push("Nama lengkap");
    const hasAccountNik = Boolean(user?.nikMasked && user.nikMasked !== "Belum diisi");
    const hasVehicleNik = Boolean(
      selectedVehicle?.ownershipType === "KELUARGA_KK" && selectedVehicle.ownerNikMasked
    );
    if (!hasAccountNik && !hasVehicleNik) {
      missing.push("NIK (16 digit) di Profil");
    }
    if (!user?.phone || user.phone.trim().length < 9) {
      missing.push("No. HP/WhatsApp (min. 9 digit)");
    }
    const addr = user?.address;
    if (
      !addr ||
      !addr.street?.trim() ||
      addr.street.trim().length < 5 ||
      !addr.rtRw?.trim() ||
      !addr.kelurahan?.trim() ||
      !addr.kecamatan?.trim() ||
      !addr.city?.trim() ||
      !/^\d{5}$/.test(addr.postalCode?.trim() || "")
    ) {
      missing.push("Alamat Domisili lengkap beserta Kode Pos (5 digit)");
    }
    return missing;
  }, [user, selectedVehicle]);

  const profileReady = missingProfileItems.length === 0;
  const activeEligibility = selectedVehicle?.eligibility ?? null;
  const isSelectedEligible = Boolean(activeEligibility?.eligible);
  const outRegionValid =
    deliveryScope === "SAME_REGION" ||
    (resolvedDestProvince.length >= 3 &&
      resolvedDestRegency.length >= 3 &&
      outRegionDetailAddress.trim().length >= 5);
  const canSubmit =
    Boolean(selectedVehicle) &&
    isSelectedEligible &&
    profileReady &&
    outRegionValid &&
    finalShippingAddress.length >= 8 &&
    signerName.trim().length >= 3 &&
    agreedStatement &&
    !submitting;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedVehicle || !user || !isSelectedEligible) return;

    if (!profileReady) {
      showToast(
        "warning",
        "Lengkapi Data Diri & Alamat Anda di menu Profil terlebih dahulu sebelum mengajukan DS."
      );
      return;
    }
    if (deliveryScope === "OUT_OF_REGION" && !outRegionValid) {
      showToast(
        "warning",
        "Pilih provinsi, kabupaten/kota tujuan, dan isi detail alamat pengiriman luar wilayah."
      );
      return;
    }
    if (finalShippingAddress.length < 8) {
      showToast("warning", "Alamat tujuan pengiriman TBPKP minimal 8 karakter.");
      return;
    }
    if (signerName.trim().length < 3) {
      showToast("warning", "Nama penandatangan digital (DS) minimal 3 karakter.");
      return;
    }
    if (!agreedStatement) {
      showToast("warning", "Centang pernyataan kebenaran data DS terlebih dahulu.");
      return;
    }

    setSubmitting(true);
    try {
      const token = await getAuthToken();
      const res = await fetch("/api/pengajuan", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          transactionId:
            editTarget?.id ||
            (selectedVehicle.eligibility.status === "PERLU_REVISI"
              ? selectedVehicle.eligibility.transaction?.id
              : undefined),
          ownerName: user.name.trim(),
          phone: user.phone.trim(),
          address: {
            street: user.address!.street.trim(),
            rtRw: user.address!.rtRw.trim(),
            kelurahan: user.address!.kelurahan.trim(),
            kecamatan: user.address!.kecamatan.trim(),
            city: user.address!.city.trim(),
            postalCode: user.address!.postalCode.trim(),
          },
          plate: selectedVehicle.plate,
          chassisLast5: selectedVehicle.chassisLast5,
          bpkbNumber: selectedVehicle.bpkbNumber || undefined,
          brand: selectedVehicle.brand,
          vehicleType: selectedVehicle.vehicleType,
          year: selectedVehicle.year,
          samsatRegion: selectedVehicle.samsatRegion,
          deliveryOption,
          shippingAddress: finalShippingAddress,
          courierNote: courierNote.trim() || undefined,
          agreedStatement: true,
          signerName: signerName.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Gagal mengirim pengajuan DS");
      }

      if (data.transaction?.id) {
        setSelectedTxId(data.transaction.id);
      }
      notifyLocalTransactionUpdate(user.uid);
      notifyLocalVehiclesUpdate();
      addNotification(
        "Pengajuan DS Terkirim",
        `Pengajuan DS kendaraan ${selectedVehicle.plate} menunggu verifikasi Admin Samsat.`
      );
      showToast(
        "success",
        `Pengajuan DS ${selectedVehicle.plate} terkirim! Lanjutkan pembayaran setelah diverifikasi Admin.`
      );
      router.push("/beranda");
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Gagal mengirim pengajuan DS.");
    } finally {
      setSubmitting(false);
    }
  };

  const loading = txLoading || vehLoading;

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-2.5">
        <Link
          href="/beranda"
          aria-label="Kembali ke Beranda"
          className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-signal-line bg-white text-signal-ink hover:bg-signal-bg"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="text-[20px] sm:text-[22px] font-bold text-signal-ink leading-tight">
            {editTarget ? "Perbaiki Pengajuan DS" : "Ajukan DS & Bayar"}
          </h1>
          <p className="text-[12.5px] text-signal-inkSoft mt-0.5">
            Pilih kendaraan terdaftar dari Profil Anda untuk pengesahan digital (DS) dan pembayaran.
          </p>
        </div>
      </div>

      {editTarget?.ds?.revisionReason && (
        <Card className="border-2 border-signal-danger-600 bg-signal-danger-100/80 space-y-1">
          <div className="flex items-center gap-2 text-signal-danger-600 font-bold text-[13px]">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>Permintaan Revisi dari Admin Samsat</span>
          </div>
          <p className="text-[13px] text-signal-ink">{editTarget.ds.revisionReason}</p>
        </Card>
      )}

      {/* 1. PILIH KENDARAAN YANG SUDAH TERDAFTAR */}
      <Card className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-signal-line pb-2">
          <div className="flex items-center gap-2 min-w-0">
            <CarFront className="h-4 w-4 shrink-0 text-signal-blue-700" />
            <h2 className="text-[15px] font-bold text-signal-ink">
              1. Pilih Kendaraan Terdaftar
            </h2>
          </div>
          <Link
            href="/kendaraan/tambah"
            className="inline-flex items-center gap-1 text-[11.5px] font-bold text-signal-blue-700 hover:underline shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            Tambah Kendaraan
          </Link>
        </div>

        {loading ? (
          <div className="skeleton h-16 w-full rounded-xl" />
        ) : registeredVehicles.length === 0 ? (
          <div className="rounded-xl border-2 border-dashed border-signal-blue-100 bg-signal-blue-50/40 p-4 text-center space-y-2.5">
            <p className="text-[13px] font-bold text-signal-ink">
              Belum Ada Kendaraan Terdaftar
            </p>
            <p className="text-[12px] text-signal-inkSoft">
              Tambahkan kendaraan Anda di Profil / Menu Kendaraan agar langsung dapat dipilih untuk
              pengajuan DS.
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              <Link href="/kendaraan/tambah">
                <Button type="button" size="sm" variant="primary">
                  <Plus className="h-4 w-4 inline mr-1.5" />
                  Tambah Kendaraan
                </Button>
              </Link>
              <Link href="/profil?tab=KENDARAAN">
                <Button type="button" size="sm" variant="secondary">
                  Buka Profil Kendaraan
                </Button>
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-2.5">
            <div>
              <label
                htmlFor="registered-vehicle-select"
                className="block text-[11.5px] font-semibold text-signal-inkSoft mb-1"
              >
                Pilih dari Daftar Kendaraan Terdaftar ({registeredVehicles.length})
              </label>
              <select
                id="registered-vehicle-select"
                value={selectedVehicle?.key || ""}
                onChange={(e) => setSelectedKey(e.target.value)}
                className="h-11 w-full rounded-input border border-signal-line bg-signal-bg px-3 text-[13px] font-semibold text-signal-ink focus:border-signal-blue-500 focus:outline-none"
              >
                {registeredVehicles.map((item) => (
                  <option key={item.key} value={item.key}>
                    {item.plate} — {item.brand} ({item.year}) [{getEligibilityOptionTag(item.eligibility)}]
                  </option>
                ))}
              </select>
            </div>

            {selectedVehicle && (
              <div className="rounded-xl border border-signal-blue-100 bg-signal-blue-50/50 p-3 space-y-2 text-[12px]">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[15px] font-extrabold text-signal-ink">
                        {selectedVehicle.plate}
                      </span>
                      {selectedVehicle.ownershipType === "KELUARGA_KK" && (
                        <span className="rounded-badge bg-signal-blue-100 px-2 py-0.5 text-[9px] font-bold text-signal-blue-700">
                          KELUARGA KK
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 font-semibold text-signal-ink">
                      {selectedVehicle.brand} ({selectedVehicle.year}) •{" "}
                      {normalizeVehicleCategoryLabel(selectedVehicle.vehicleType)}
                    </p>
                    <p className="text-[11px] text-signal-inkSoft">
                      Rangka ...{selectedVehicle.chassisLast5} • {selectedVehicle.samsatRegion}
                    </p>
                  </div>
                  <StatusBadge
                    variant={
                      selectedVehicle.eligibility.status === "LUNAS_LOCKED"
                        ? "LUNAS"
                        : selectedVehicle.eligibility.status === "SIAP_BAYAR"
                        ? "SIAP_BAYAR"
                        : selectedVehicle.eligibility.status === "MENUNGGU_VERIFIKASI"
                        ? "VERIFIKASI_ADMIN"
                        : selectedVehicle.eligibility.status === "PERLU_REVISI"
                        ? "PERLU_REVISI"
                        : "GOLD"
                    }
                    customLabel={getEligibilityOptionTag(selectedVehicle.eligibility)}
                  />
                </div>
                <div className="flex items-center justify-between pt-1 border-t border-signal-blue-100 text-[11px]">
                  <span className="text-signal-inkSoft">
                    Masa Berlaku STNK diperbarui otomatis (+1 tahun) saat LUNAS
                  </span>
                  <Link
                    href="/profil?tab=KENDARAAN"
                    className="font-bold text-signal-blue-700 hover:underline shrink-0 ml-2"
                  >
                    Kelola di Profil
                  </Link>
                </div>
              </div>
            )}
          </div>
        )}
      </Card>

      {/* JIKA KENDARAAN TERPILIH SUDAH LUNAS / MENUNGGU VERIFIKASI / SIAP BAYAR */}
      {selectedVehicle && !isSelectedEligible && activeEligibility && (
        <Card className="border-2 border-signal-blue-100 bg-slate-50/90 space-y-3">
          <div className="flex items-start gap-2.5">
            <Lock className="h-5 w-5 shrink-0 text-signal-blue-700 mt-0.5" />
            <div className="text-[12.5px] min-w-0 flex-1">
              <p className="font-extrabold text-signal-ink">
                {activeEligibility.status === "LUNAS_LOCKED"
                  ? "Pengesahan Tahunan Kendaraan Ini Sudah Lunas"
                  : activeEligibility.status === "SIAP_BAYAR"
                  ? "Kendaraan Ini Sudah Diverifikasi & Siap Dibayar"
                  : "Kendaraan Ini Sedang Menunggu Verifikasi Admin"}
              </p>
              <p className="text-signal-inkSoft mt-0.5">{activeEligibility.reason}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {activeEligibility.status === "SIAP_BAYAR" && activeEligibility.transaction ? (
              <Link
                href="/bayar"
                onClick={() => setSelectedTxId(activeEligibility.transaction!.id)}
                className="col-span-2 block"
              >
                <Button type="button" variant="primary" size="sm" fullWidth>
                  <CreditCard className="h-4 w-4 inline mr-1.5" />
                  Lanjut Bayar Sekarang
                </Button>
              </Link>
            ) : activeEligibility.status === "LUNAS_LOCKED" && activeEligibility.transaction ? (
              <>
                <Link
                  href="/etbpkp"
                  onClick={() => setSelectedTxId(activeEligibility.transaction!.id)}
                  className="block"
                >
                  <Button type="button" variant="secondary" size="sm" fullWidth>
                    <FileBadge2 className="h-4 w-4 inline mr-1.5" />
                    e-TBPKP
                  </Button>
                </Link>
                <Link
                  href="/lacak"
                  onClick={() => setSelectedTxId(activeEligibility.transaction!.id)}
                  className="block"
                >
                  <Button type="button" variant="secondary" size="sm" fullWidth>
                    <Truck className="h-4 w-4 inline mr-1.5" />
                    Lacak
                  </Button>
                </Link>
              </>
            ) : (
              <Link href="/bayar" className="col-span-2 block">
                <Button type="button" variant="secondary" size="sm" fullWidth>
                  Cek Status di Menu Bayar
                </Button>
              </Link>
            )}
          </div>
        </Card>
      )}

      {/* FORM PENGAJUAN DS UNTUK KENDARAAN YANG SIAP DIAJUKAN */}
      {selectedVehicle && isSelectedEligible && (
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* 2. RINGKASAN DATA DIRI & ALAMAT DARI PROFIL */}
          <Card className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-signal-line pb-2">
              <div className="flex items-center gap-2 min-w-0">
                <UserCheck className="h-4 w-4 shrink-0 text-signal-blue-700" />
                <h2 className="text-[15px] font-bold text-signal-ink">
                  2. Data Diri dari Profil (Otomatis)
                </h2>
              </div>
              <Link
                href="/profil"
                className="text-[11.5px] font-bold text-signal-blue-700 hover:underline shrink-0"
              >
                Ubah di Profil
              </Link>
            </div>

            {!profileReady && (
              <div className="rounded-xl border border-signal-warning-500 bg-signal-warning-100/70 p-3 space-y-2 text-[12px]">
                <p className="font-bold text-[#92400E]">
                  Lengkapi Data Diri / Alamat di Profil Terlebih Dahulu:
                </p>
                <ul className="list-disc pl-4 text-signal-ink space-y-0.5">
                  {missingProfileItems.map((m) => (
                    <li key={m}>{m}</li>
                  ))}
                </ul>
                <div className="flex flex-wrap gap-2 pt-1">
                  <Link href="/profil?tab=DETAIL">
                    <Button type="button" size="sm" variant="primary">
                      Lengkapi Data Diri &amp; NIK
                    </Button>
                  </Link>
                  <Link href="/profil?tab=ALAMAT">
                    <Button type="button" size="sm" variant="secondary">
                      Lengkapi Alamat Domisili
                    </Button>
                  </Link>
                </div>
              </div>
            )}

            <div className="rounded-xl border border-signal-line bg-signal-bg/60 p-3 space-y-1.5 text-[12px]">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-signal-ink truncate">
                  {user?.name || "-"} • {user?.phone || "No. HP belum diisi"}
                </span>
                {profileReady && (
                  <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-signal-success-600 shrink-0">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Lengkap
                  </span>
                )}
              </div>
              <p className="font-mono text-[11px] text-signal-inkSoft">
                NIK:{" "}
                {selectedVehicle.ownershipType === "KELUARGA_KK" && selectedVehicle.ownerNikMasked
                  ? `${selectedVehicle.ownerNikMasked} (${selectedVehicle.ownerName || "Keluarga KK"})`
                  : user?.nikMasked || "Belum diisi"}
              </p>
              <p className="text-[11.5px] text-signal-inkSoft">
                Alamat: {profileAddressText || "Alamat domisili belum diisi di Profil."}
              </p>
            </div>
          </Card>

          {/* 3. PENGIRIMAN TBPKP FISIK */}
          <Card className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-signal-line pb-2">
              <div className="flex items-center gap-2 min-w-0">
                <MapPin className="h-4 w-4 shrink-0 text-signal-blue-700" />
                <h2 className="text-[15px] font-bold text-signal-ink">3. Pengiriman TBPKP Fisik</h2>
              </div>
              {deliveryScope === "SAME_REGION" && (
                <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-signal-blue-700 cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={sameAsHome}
                    onChange={(e) => setSameAsHome(e.target.checked)}
                    className="rounded border-signal-line"
                  />
                  Sama dgn domisili
                </label>
              )}
            </div>

            {/* Pemilih 2 Fitur: Dalam Wilayah Sama vs Luar Wilayah Asal Kendaraan */}
            <div>
              <p className="text-[11.5px] font-semibold text-signal-inkSoft mb-1.5">
                Lokasi Tujuan Pengiriman (Asal: {selectedVehicle.samsatRegion})
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleDeliveryScopeChange("SAME_REGION")}
                  className={cn(
                    "rounded-xl border-2 px-2.5 py-2 text-left transition-all",
                    deliveryScope === "SAME_REGION"
                      ? "border-signal-blue-700 bg-signal-blue-50 text-signal-blue-900"
                      : "border-signal-line bg-white text-signal-inkSoft hover:border-signal-blue-500/50"
                  )}
                >
                  <p className="text-[12px] font-bold leading-tight">Dalam Wilayah Sama</p>
                  <p className="text-[10px] opacity-85 mt-0.5 leading-snug">
                    Satu kota/kab. dengan Samsat asal
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => handleDeliveryScopeChange("OUT_OF_REGION")}
                  className={cn(
                    "rounded-xl border-2 px-2.5 py-2 text-left transition-all",
                    deliveryScope === "OUT_OF_REGION"
                      ? "border-signal-blue-700 bg-signal-blue-50 text-signal-blue-900"
                      : "border-signal-line bg-white text-signal-inkSoft hover:border-signal-blue-500/50"
                  )}
                >
                  <p className="text-[12px] font-bold leading-tight">Luar Kota / Antarkota</p>
                  <p className="text-[10px] opacity-85 mt-0.5 leading-snug">
                    Pilih provinsi &amp; kab. tujuan lain
                  </p>
                </button>
              </div>
            </div>

            {deliveryScope === "SAME_REGION" ? (
              <div>
                <label className="block text-[12px] font-semibold text-signal-inkSoft mb-1">
                  Alamat Tujuan Pengiriman TBPKP
                </label>
                <textarea
                  rows={2}
                  value={shippingAddress}
                  onChange={(e) => {
                    setSameAsHome(false);
                    setShippingAddress(e.target.value);
                  }}
                  placeholder="Alamat lengkap pengiriman dokumen TBPKP dalam wilayah..."
                  className="w-full rounded-input border border-signal-line p-3 text-[13px] focus:border-signal-blue-500 focus:outline-none"
                />
              </div>
            ) : (
              <div className="space-y-2.5 rounded-xl border border-signal-blue-100 bg-signal-blue-50/40 p-3">
                <p className="text-[11px] font-bold text-signal-blue-900">
                  Tujuan Pengiriman Luar Wilayah ({selectedVehicle.samsatRegion} →{" "}
                  {resolvedDestRegency || "Tujuan"})
                </p>

                <div>
                  <label className="block text-[11.5px] font-semibold text-signal-inkSoft mb-1">
                    Provinsi Tujuan Pengiriman
                  </label>
                  <ScrollableSelect
                    ariaLabel="Provinsi Tujuan Pengiriman"
                    value={destProvince}
                    options={destProvinceOptions}
                    onChange={handleDestProvinceChange}
                  />
                </div>

                {destProvince === OTHER_DEST_PROVINCE ? (
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={customDestProvince}
                      onChange={(e) => setCustomDestProvince(e.target.value)}
                      placeholder="Nama Provinsi..."
                      className="h-10 w-full rounded-input border border-signal-line bg-white px-2.5 text-[12.5px] focus:border-signal-blue-500 focus:outline-none"
                    />
                    <input
                      type="text"
                      value={customDestRegency}
                      onChange={(e) => setCustomDestRegency(e.target.value)}
                      placeholder="Kabupaten / Kota..."
                      className="h-10 w-full rounded-input border border-signal-line bg-white px-2.5 text-[12.5px] focus:border-signal-blue-500 focus:outline-none"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-[11.5px] font-semibold text-signal-inkSoft mb-1">
                      Kabupaten / Kota Tujuan Pengiriman
                    </label>
                    <ScrollableSelect
                      ariaLabel="Kabupaten atau Kota Tujuan Pengiriman"
                      value={destRegency}
                      options={destRegencyOptions}
                      onChange={setDestRegency}
                    />
                  </div>
                )}

                <div>
                  <label className="block text-[11.5px] font-semibold text-signal-inkSoft mb-1">
                    Detail Jalan / Kelurahan / Kode Pos Tujuan
                  </label>
                  <textarea
                    rows={2}
                    value={outRegionDetailAddress}
                    onChange={(e) => setOutRegionDetailAddress(e.target.value)}
                    placeholder="Cth: Jl. Trikora Wosi No. 12, Kel. Wosi, Kode Pos 98312"
                    className="w-full rounded-input border border-signal-line bg-white p-2.5 text-[12.5px] focus:border-signal-blue-500 focus:outline-none"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-[12px] font-semibold text-signal-inkSoft mb-1">
                Catatan untuk Kurir (Opsional)
              </label>
              <input
                type="text"
                value={courierNote}
                onChange={(e) => setCourierNote(e.target.value)}
                placeholder="Patokan rumah, pagar hitam, titip ke satpam, dll."
                className="h-11 w-full rounded-input border border-signal-line px-3 text-[13px] focus:border-signal-blue-500 focus:outline-none"
              />
            </div>

            <DeliveryOptionCard
              selected={deliveryOption}
              onSelect={setDeliveryOption}
              disabled={submitting}
              outOfRegion={deliveryScope === "OUT_OF_REGION"}
            />
          </Card>

          {/* 4. PERNYATAAN & PENGESAHAN DIGITAL (DS) */}
          <Card className="space-y-3 border-signal-gold-500 bg-signal-blue-50/40">
            <div className="flex items-center gap-2 border-b border-signal-line pb-2">
              <FileSignature className="h-4 w-4 shrink-0 text-signal-blue-700" />
              <h2 className="text-[15px] font-bold text-signal-ink">
                4. Pernyataan &amp; Pengesahan Digital (DS)
              </h2>
            </div>

            <p className="text-[12px] text-signal-inkSoft leading-relaxed">
              Dengan ini saya menyatakan bahwa seluruh data diri, nomor rangka, data STNK, serta
              alamat pengiriman TBPKP untuk kendaraan{" "}
              <strong className="font-mono text-signal-ink">{selectedVehicle.plate}</strong> adalah
              benar dan kendaraan tidak dalam status blokir/sita.
            </p>

            <div>
              <label className="block text-[12px] font-semibold text-signal-inkSoft mb-1">
                Nama Penandatangan Digital (DS)
              </label>
              <input
                type="text"
                value={signerName}
                onChange={(e) => setSignerName(e.target.value)}
                placeholder="Ketik nama lengkap Anda sebagai tanda tangan digital"
                className="h-11 w-full rounded-input border border-signal-line bg-white px-3 text-[14px] font-semibold focus:border-signal-blue-500 focus:outline-none"
              />
            </div>

            <label className="flex items-start gap-2.5 rounded-xl bg-white p-3 border border-signal-line cursor-pointer">
              <input
                type="checkbox"
                checked={agreedStatement}
                onChange={(e) => setAgreedStatement(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-signal-line text-signal-blue-700"
              />
              <span className="text-[12px] font-medium text-signal-ink">
                Saya menyetujui Pernyataan Digital (DS) dan siap melanjutkan ke verifikasi Petugas
                Samsat sebelum pembayaran.
              </span>
            </label>
          </Card>

          <Button type="submit" fullWidth loading={submitting} disabled={!canSubmit}>
            <Send className="h-4 w-4 inline mr-2" aria-hidden="true" />
            {editTarget ? "KIRIM PERBAIKAN DS KE ADMIN" : "AJUKAN DS & BAYAR"}
          </Button>
        </form>
      )}

      {/* DAFTAR PENGAJUAN DS & STATUSNYA */}
      <Card className="space-y-3 overflow-hidden">
        <div className="flex items-center justify-between gap-2 border-b border-signal-line pb-2">
          <div className="flex items-center gap-2 min-w-0">
            <ClipboardCheck className="h-4 w-4 shrink-0 text-signal-blue-700" />
            <h3 className="text-[15px] font-bold text-signal-ink">
              Daftar Pengajuan DS &amp; Status ({transactions.length})
            </h3>
          </div>
          <Link
            href="/kendaraan/tambah"
            className="text-[11.5px] font-bold text-signal-blue-700 hover:underline shrink-0"
          >
            + Kendaraan Baru
          </Link>
        </div>

        {transactions.length === 0 ? (
          <p className="text-[12.5px] text-signal-inkSoft py-2 text-center">
            Belum ada pengajuan DS yang tercatat.
          </p>
        ) : (
          <div className="space-y-2.5">
            {transactions.map((tx: Transaction) => {
              const isSelesai = tx.submissionStatus === "SELESAI" || tx.delivery.status === "TIBA";
              const isLunas = tx.payment.status === "LUNAS";
              const isRevision = tx.submissionStatus === "PERLU_REVISI";
              const isWaiting = tx.submissionStatus === "MENUNGGU_VERIFIKASI_ADMIN";
              const isReadyPay = tx.submissionStatus === "SIAP_BAYAR" && !isLunas;
              const eligibility = getVehicleSubmissionEligibility(tx.plate, transactions);

              return (
                <div
                  key={tx.id}
                  className="rounded-xl border border-signal-line bg-signal-bg/40 p-3 space-y-2.5 text-[12px]"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="font-mono text-[14px] font-extrabold text-signal-ink">
                        {tx.plate}
                      </p>
                      <p className="text-signal-inkSoft truncate">
                        {tx.vehicleBrand} • {tx.ds?.samsatRegion || "-"}
                      </p>
                    </div>
                    <StatusBadge
                      variant={
                        isRevision
                          ? "PERLU_REVISI"
                          : isWaiting
                          ? "VERIFIKASI_ADMIN"
                          : isSelesai
                          ? "SELESAI"
                          : isLunas
                          ? "LUNAS"
                          : "SIAP_BAYAR"
                      }
                    />
                  </div>

                  {isLunas && eligibility.nextEligibleAt && (
                    <p className="text-[11px] text-signal-inkSoft">
                      Terkunci hingga{" "}
                      <strong>
                        {new Date(eligibility.nextEligibleAt).toLocaleDateString("id-ID", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })}
                      </strong>{" "}
                      sebelum periode pengajuan berikutnya.
                    </p>
                  )}

                  <div className="grid grid-cols-2 gap-2">
                    {isReadyPay ? (
                      <Link
                        href="/bayar"
                        onClick={() => setSelectedTxId(tx.id)}
                        className="col-span-2 block"
                      >
                        <Button fullWidth size="sm" variant="primary">
                          <CreditCard className="h-3.5 w-3.5 inline mr-1.5" />
                          Bayar Sekarang
                        </Button>
                      </Link>
                    ) : isRevision ? (
                      <Link
                        href={`/pengajuan?edit=${encodeURIComponent(tx.id)}`}
                        className="col-span-2 block"
                      >
                        <Button fullWidth size="sm" variant="primary">
                          <ClipboardEdit className="h-3.5 w-3.5 inline mr-1.5" />
                          Perbaiki Data DS
                        </Button>
                      </Link>
                    ) : isLunas ? (
                      <>
                        <Link
                          href="/etbpkp"
                          onClick={() => setSelectedTxId(tx.id)}
                          className="block"
                        >
                          <Button fullWidth size="sm" variant="secondary">
                            <FileBadge2 className="h-3.5 w-3.5 inline mr-1.5" />
                            e-TBPKP
                          </Button>
                        </Link>
                        <Link
                          href="/lacak"
                          onClick={() => setSelectedTxId(tx.id)}
                          className="block"
                        >
                          <Button fullWidth size="sm" variant="secondary">
                            <Truck className="h-3.5 w-3.5 inline mr-1.5" />
                            Lacak
                          </Button>
                        </Link>
                      </>
                    ) : (
                      <Button fullWidth size="sm" variant="secondary" disabled className="col-span-2">
                        <Lock className="h-3.5 w-3.5 inline mr-1.5" />
                        Menunggu Verifikasi Petugas
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
