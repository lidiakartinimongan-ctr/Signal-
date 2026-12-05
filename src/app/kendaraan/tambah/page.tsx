"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Info } from "lucide-react";
import { AuthGuard } from "@/components/layout/AuthGuard";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ScrollableSelect } from "@/components/ui/scrollable-select";
import { useAuth } from "@/hooks/useAuth";
import { useVehicles } from "@/hooks/useVehicles";
import {
  normalizeVehicleCategoryLabel,
  PAPUA_SAMSAT_PROVINCES,
  VEHICLE_BRAND_MODELS_BY_CATEGORY,
  VEHICLE_BRAND_OTHER,
  VEHICLE_CATEGORY_OPTIONS,
  VEHICLE_MODEL_OTHER,
} from "@/lib/constants";
import { getAuthToken, refreshAuthSession } from "@/lib/firebase/auth";
import {
  notifyLocalTransactionUpdate,
  notifyLocalVehiclesUpdate,
} from "@/lib/firebase/firestore";
import { useAppStore } from "@/store/appStore";
import { cn } from "@/lib/utils/cn";
import type { VehicleOwnershipType, VehicleType } from "@/types/user";

function splitPlateParts(plate: string): [string, string, string] {
  const cleaned = plate.trim().toUpperCase().replace(/\s+/g, " ");
  const parts = cleaned.split(" ");
  if (parts.length >= 3) {
    return [parts[0], parts[1], parts.slice(2).join("")];
  }
  const match = cleaned.replace(/\s+/g, "").match(/^([A-Z]{1,2})(\d{1,4})([A-Z]{0,3})$/);
  if (match) {
    return [match[1] || "", match[2] || "", match[3] || ""];
  }
  return [cleaned, "", ""];
}

function TambahKendaraanContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editVehicleId = searchParams.get("edit");
  const { user } = useAuth();
  const { vehicles } = useVehicles(user?.uid);
  const showToast = useAppStore((s) => s.showToast);

  const editingVehicle = editVehicleId
    ? vehicles.find((v) => v.id === editVehicleId) ?? null
    : null;
  const initializedEditRef = useRef<string | null>(null);

  const defaultProvince = PAPUA_SAMSAT_PROVINCES[0];
  const defaultOffice = defaultProvince.offices[0];

  const [selectedProvince, setSelectedProvince] = useState(defaultProvince.province);
  const [selectedSamsatLabel, setSelectedSamsatLabel] = useState(
    `${defaultOffice.regency} — ${defaultOffice.samsatName}`
  );

  const [ownershipType, setOwnershipType] = useState<VehicleOwnershipType>("SENDIRI");
  const [ownerName, setOwnerName] = useState("");
  const [ownerNik, setOwnerNik] = useState("");
  const [kkNumber, setKkNumber] = useState("");
  const [editKkManually, setEditKkManually] = useState(false);
  const [plate1, setPlate1] = useState(defaultProvince.platePrefix);
  const [plate2, setPlate2] = useState("");
  const [plate3, setPlate3] = useState(defaultOffice.suffixPrefixes[0]);
  const [digits, setDigits] = useState<string[]>(["", "", "", "", ""]);
  const digitRefs = useRef<Array<HTMLInputElement | null>>([]);

  const [categoryLabel, setCategoryLabel] = useState("SEPEDA MOTOR");
  const [selectedBrand, setSelectedBrand] = useState("HONDA");
  const [selectedModel, setSelectedModel] = useState("BEAT");
  const [customBrand, setCustomBrand] = useState("");
  const [customModel, setCustomModel] = useState("");
  const [year, setYear] = useState("2022");
  const [agreed, setAgreed] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!editingVehicle || initializedEditRef.current === editingVehicle.id) return;
    initializedEditRef.current = editingVehicle.id;

    setOwnershipType(editingVehicle.ownershipType || "SENDIRI");
    setOwnerName(editingVehicle.ownerName || "");
    setOwnerNik("");
    setKkNumber("");

    const [p1, p2, p3] = splitPlateParts(editingVehicle.plate);
    const matchedProvince =
      PAPUA_SAMSAT_PROVINCES.find((prov) =>
        prov.offices.some((o) =>
          editingVehicle.samsatRegion.toLowerCase().includes(o.samsatName.toLowerCase())
        )
      ) ||
      PAPUA_SAMSAT_PROVINCES.find(
        (prov) => prov.platePrefix === p1 || prov.legacyPlatePrefix === p1
      ) ||
      defaultProvince;
    const matchedOffice =
      matchedProvince.offices.find((o) =>
        editingVehicle.samsatRegion.toLowerCase().includes(o.samsatName.toLowerCase())
      ) || matchedProvince.offices[0];

    setSelectedProvince(matchedProvince.province);
    setSelectedSamsatLabel(`${matchedOffice.regency} — ${matchedOffice.samsatName}`);
    setPlate1(p1 || matchedProvince.platePrefix);
    setPlate2(p2);
    setPlate3(p3 || matchedOffice.suffixPrefixes[0] || "");

    const ch = (editingVehicle.chassisLast5 || "").toUpperCase().slice(0, 5);
    setDigits([0, 1, 2, 3, 4].map((i) => ch[i] || ""));

    const nextCategory = normalizeVehicleCategoryLabel(editingVehicle.vehicleType);
    setCategoryLabel(nextCategory);

    const catCatalog =
      VEHICLE_BRAND_MODELS_BY_CATEGORY[nextCategory] ??
      VEHICLE_BRAND_MODELS_BY_CATEGORY["SEPEDA MOTOR"];
    const rawBrand = (editingVehicle.brand || "").trim().toUpperCase();
    const dashIdx = rawBrand.indexOf(" - ");
    const brandHead = dashIdx > 0 ? rawBrand.slice(0, dashIdx).trim() : rawBrand.split(" ")[0] || "";
    const modelTail = dashIdx > 0 ? rawBrand.slice(dashIdx + 3).trim() : "";

    if (brandHead && catCatalog[brandHead]) {
      setSelectedBrand(brandHead);
      const knownModels = catCatalog[brandHead];
      if (modelTail && knownModels.includes(modelTail)) {
        setSelectedModel(modelTail);
        setCustomModel("");
      } else if (modelTail) {
        setSelectedModel(VEHICLE_MODEL_OTHER);
        setCustomModel(modelTail);
      } else {
        setSelectedModel(knownModels[0] || VEHICLE_MODEL_OTHER);
      }
      setCustomBrand("");
    } else if (rawBrand) {
      setSelectedBrand(VEHICLE_BRAND_OTHER);
      setCustomBrand(rawBrand);
      setSelectedModel(VEHICLE_MODEL_OTHER);
    }

    setYear(String(editingVehicle.year || 2022));
    setAgreed(true);
  }, [editingVehicle, defaultProvince]);

  const activeProvinceCatalog =
    PAPUA_SAMSAT_PROVINCES.find((p) => p.province === selectedProvince) ?? defaultProvince;
  const regencyOfficeOptions = activeProvinceCatalog.offices.map(
    (o) => `${o.regency} — ${o.samsatName}`
  );
  const activeOffice =
    activeProvinceCatalog.offices.find(
      (o) => `${o.regency} — ${o.samsatName}` === selectedSamsatLabel
    ) ?? activeProvinceCatalog.offices[0];

  const allowedPlatePrefixes = [
    activeProvinceCatalog.platePrefix,
    ...(activeProvinceCatalog.legacyPlatePrefix
      ? [activeProvinceCatalog.legacyPlatePrefix]
      : []),
  ];

  const handleProvinceChange = (nextProvName: string) => {
    setSelectedProvince(nextProvName);
    const nextProv =
      PAPUA_SAMSAT_PROVINCES.find((p) => p.province === nextProvName) ?? defaultProvince;
    const firstOffice = nextProv.offices[0];
    setSelectedSamsatLabel(`${firstOffice.regency} — ${firstOffice.samsatName}`);
    setPlate1(nextProv.platePrefix);
    setPlate3(firstOffice.suffixPrefixes[0] || "");
  };

  const handleSamsatChange = (nextLabel: string) => {
    setSelectedSamsatLabel(nextLabel);
    if (!allowedPlatePrefixes.includes(plate1.trim().toUpperCase())) {
      setPlate1(activeProvinceCatalog.platePrefix);
    }
    const nextOffice =
      activeProvinceCatalog.offices.find(
        (o) => `${o.regency} — ${o.samsatName}` === nextLabel
      ) ?? activeProvinceCatalog.offices[0];
    setPlate3(nextOffice.suffixPrefixes[0] || "");
  };

  const handleDigitChange = (idx: number, val: string) => {
    const char = val.replace(/[^a-zA-Z0-9]/g, "").toUpperCase().slice(-1);
    const next = [...digits];
    next[idx] = char;
    setDigits(next);
    if (char && idx < 4) {
      digitRefs.current[idx + 1]?.focus();
    }
  };

  const handleDigitKeyDown = (idx: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !digits[idx] && idx > 0) {
      digitRefs.current[idx - 1]?.focus();
    }
  };

  const combinedPlate = `${plate1.trim()} ${plate2.trim()} ${plate3.trim()}`
    .trim()
    .toUpperCase();
  const combinedChassis = digits.join("").toUpperCase();

  const brandCatalog =
    VEHICLE_BRAND_MODELS_BY_CATEGORY[categoryLabel] ??
    VEHICLE_BRAND_MODELS_BY_CATEGORY["SEPEDA MOTOR"];
  const brandOptions = [...Object.keys(brandCatalog), VEHICLE_BRAND_OTHER];
  const modelOptions =
    selectedBrand !== VEHICLE_BRAND_OTHER
      ? [...(brandCatalog[selectedBrand] ?? []), VEHICLE_MODEL_OTHER]
      : [VEHICLE_MODEL_OTHER];

  const handleCategoryChange = (nextCategory: string) => {
    setCategoryLabel(nextCategory);
    const nextCatalog =
      VEHICLE_BRAND_MODELS_BY_CATEGORY[nextCategory] ??
      VEHICLE_BRAND_MODELS_BY_CATEGORY["SEPEDA MOTOR"];
    const nextBrands = Object.keys(nextCatalog);
    const nextBrand = nextBrands.includes(selectedBrand) ? selectedBrand : nextBrands[0] || VEHICLE_BRAND_OTHER;
    setSelectedBrand(nextBrand);
    const nextModels = nextBrand !== VEHICLE_BRAND_OTHER ? nextCatalog[nextBrand] ?? [] : [];
    setSelectedModel(nextModels[0] || VEHICLE_MODEL_OTHER);
    setCustomModel("");
  };

  const handleBrandChange = (nextBrand: string) => {
    setSelectedBrand(nextBrand);
    if (nextBrand === VEHICLE_BRAND_OTHER) {
      setSelectedModel(VEHICLE_MODEL_OTHER);
      return;
    }
    const nextModels = brandCatalog[nextBrand] ?? [];
    setSelectedModel(nextModels[0] || VEHICLE_MODEL_OTHER);
    setCustomModel("");
  };

  const resolvedBrand =
    selectedBrand === VEHICLE_BRAND_OTHER
      ? customBrand.trim().toUpperCase()
      : selectedModel === VEHICLE_MODEL_OTHER
      ? customModel.trim()
        ? `${selectedBrand} - ${customModel.trim().toUpperCase()}`
        : ""
      : `${selectedBrand} - ${selectedModel}`;

  const savedKkMasked =
    (user?.kkNumberMasked && user.kkNumberMasked !== "Belum diisi"
      ? user.kkNumberMasked
      : vehicles.find((v) => v.kkNumberMasked)?.kkNumberMasked) || "";

  const isEditMode = Boolean(editingVehicle);
  const isFamilyVehicle = ownershipType === "KELUARGA_KK";
  const hasSavedOwnerNik = Boolean(isEditMode && editingVehicle?.ownerNikMasked);
  const ownerNikValid =
    (/^\d{16}$/.test(ownerNik.trim())) || (hasSavedOwnerNik && ownerNik.trim() === "");
  const kkValid = !kkNumber.trim() || /^\d{16}$/.test(kkNumber.trim());
  const familyFieldsValid =
    !isFamilyVehicle ||
    (ownerName.trim().length >= 3 && ownerNikValid && kkValid);

  const normalizedPlate1 = plate1.trim().toUpperCase();
  const normalizedPlate3 = plate3.trim().toUpperCase();
  const plateMatchesRegion = allowedPlatePrefixes.includes(normalizedPlate1);
  const suffixMatchesRegion =
    normalizedPlate3.length > 0 &&
    activeOffice.suffixPrefixes.some((prefix) => normalizedPlate3.startsWith(prefix));

  const canSave =
    normalizedPlate1.length > 0 &&
    plateMatchesRegion &&
    plate2.trim().length > 0 &&
    suffixMatchesRegion &&
    combinedChassis.length === 5 &&
    resolvedBrand.length >= 2 &&
    /^\d{4}$/.test(year.trim()) &&
    familyFieldsValid &&
    agreed;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave || saving) return;

    const matchedCat = VEHICLE_CATEGORY_OPTIONS.find((c) => c.label === categoryLabel);
    const vehicleType: VehicleType = matchedCat?.id || "SEPEDA_MOTOR";

    setSaving(true);
    try {
      const token = await getAuthToken();
      const res = await fetch("/api/vehicles", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          vehicleId: editingVehicle?.id || undefined,
          plate: combinedPlate,
          chassisLast5: combinedChassis,
          ownershipType,
          ownerName:
            ownershipType === "KELUARGA_KK" && ownerName.trim()
              ? ownerName.trim()
              : user?.name,
          ownerNik: ownershipType === "KELUARGA_KK" ? ownerNik.trim() : undefined,
          kkNumber:
            ownershipType === "KELUARGA_KK" && kkNumber.trim()
              ? kkNumber.trim()
              : undefined,
          brand: resolvedBrand,
          vehicleType,
          year: Number(year) || 2022,
          samsatRegion: `${activeOffice.samsatName} (${activeProvinceCatalog.province})`,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menyimpan kendaraan");

      if (ownershipType === "KELUARGA_KK" && kkNumber.trim()) {
        await refreshAuthSession();
      }
      notifyLocalVehiclesUpdate();
      notifyLocalTransactionUpdate(user?.uid);
      showToast(
        "success",
        isEditMode
          ? `Data kendaraan ${combinedPlate} berhasil diperbarui!`
          : `Kendaraan ${combinedPlate} berhasil disimpan!`
      );
      router.push("/kendaraan");
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Gagal menyimpan kendaraan.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <AuthGuard>
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <Link
            href="/kendaraan"
            aria-label="Kembali ke Kendaraan"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-signal-line bg-white text-signal-ink hover:bg-signal-bg"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <h1 className="text-[20px] font-bold text-signal-ink">
            {isEditMode ? "Edit Kendaraan" : "Tambah Kendaraan"}
          </h1>
        </div>

        <p className="text-[13px] text-signal-inkSoft leading-relaxed">
          {isEditMode
            ? "Perbaiki data kendaraan yang sudah tersimpan lalu tekan Simpan Perubahan."
            : "Mohon isi form dibawah ini dengan benar dan sesuai dengan identitas diri Anda"}
        </p>

        <form onSubmit={handleSave} className="space-y-4">
          {/* Pemilik Kendaraan */}
          <Card className="space-y-2.5">
            <p className="text-[12px] font-semibold text-signal-inkSoft">Pemilik Kendaraan</p>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setOwnershipType("SENDIRI")}
                className="flex items-center gap-2 text-left text-[13px] font-medium text-signal-ink"
              >
                <span
                  className={cn(
                    "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2",
                    ownershipType === "SENDIRI"
                      ? "border-signal-blue-700"
                      : "border-signal-inkSoft"
                  )}
                >
                  {ownershipType === "SENDIRI" && (
                    <span className="h-2.5 w-2.5 rounded-full bg-signal-blue-700" />
                  )}
                </span>
                <span>Milik sendiri</span>
              </button>

              <button
                type="button"
                onClick={() => setOwnershipType("KELUARGA_KK")}
                className="flex items-center gap-2 text-left text-[13px] font-medium text-signal-ink"
              >
                <span
                  className={cn(
                    "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2",
                    ownershipType === "KELUARGA_KK"
                      ? "border-signal-blue-700"
                      : "border-signal-inkSoft"
                  )}
                >
                  {ownershipType === "KELUARGA_KK" && (
                    <span className="h-2.5 w-2.5 rounded-full bg-signal-blue-700" />
                  )}
                </span>
                <span className="leading-tight">Milik keluarga satu KK</span>
              </button>
            </div>

            {ownershipType === "KELUARGA_KK" && (
              <div className="space-y-3 pt-1">
                <div>
                  <label className="block text-[12px] font-semibold text-signal-inkSoft mb-1">
                    Nama Pemilik di STNK <span className="text-signal-danger-600">*</span>
                  </label>
                  <input
                    type="text"
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    placeholder="Nama anggota keluarga sesuai STNK/KTP"
                    className="h-11 w-full rounded-input border border-signal-line px-3 text-[13px] focus:border-signal-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-semibold text-signal-inkSoft mb-1">
                    NIK Pemilik Kendaraan (16 Digit){" "}
                    <span className="text-signal-danger-600">*</span>
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={16}
                    value={ownerNik}
                    onChange={(e) => setOwnerNik(e.target.value.replace(/\D/g, "").slice(0, 16))}
                    placeholder={
                      hasSavedOwnerNik
                        ? `Tersimpan: ${editingVehicle?.ownerNikMasked} (isi jika ingin ubah)`
                        : "3171012345670001"
                    }
                    className="h-11 w-full rounded-input border border-signal-line px-3 font-mono text-[13px] tracking-wider focus:border-signal-blue-500 focus:outline-none"
                  />
                  <p className="mt-1 text-[11px] text-signal-inkSoft">
                    Masukkan NIK anggota keluarga satu KK sesuai pemilik pada STNK kendaraan ini.
                  </p>
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label className="block text-[12px] font-semibold text-signal-inkSoft">
                      Nomor Kartu Keluarga / KK (16 Digit)
                    </label>
                    {savedKkMasked && !editKkManually && (
                      <button
                        type="button"
                        onClick={() => setEditKkManually(true)}
                        className="text-[11px] font-bold text-signal-blue-700 hover:underline"
                      >
                        Ubah No. KK
                      </button>
                    )}
                  </div>

                  {savedKkMasked && !editKkManually ? (
                    <div className="rounded-input border border-emerald-200 bg-signal-success-100/60 px-3 py-2.5 text-[12px]">
                      <p className="font-mono font-bold text-signal-ink">
                        Terisi Otomatis: {savedKkMasked}
                      </p>
                      <p className="text-[11px] text-signal-inkSoft mt-0.5">
                        Nomor KK diambil otomatis dari data Profil Anda.
                      </p>
                    </div>
                  ) : (
                    <>
                      <input
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        maxLength={16}
                        value={kkNumber}
                        onChange={(e) => setKkNumber(e.target.value.replace(/\D/g, "").slice(0, 16))}
                        placeholder="Masukkan 16 digit Nomor KK (opsional)"
                        className="h-11 w-full rounded-input border border-signal-line px-3 font-mono text-[13px] tracking-wider focus:border-signal-blue-500 focus:outline-none"
                      />
                      <p className="mt-1 text-[11px] text-signal-inkSoft">
                        Setelah diisi sekali di sini atau di Profil, Nomor KK akan terisi otomatis
                        untuk pendaftaran kendaraan keluarga berikutnya.
                      </p>
                    </>
                  )}
                </div>
              </div>
            )}
          </Card>

          {/* Data Kendaraan */}
          <Card className="space-y-3.5">
            <h2 className="text-[16px] font-bold text-signal-ink">Data Kendaraan</h2>

            {/* Wilayah Samsat Tanah Papua: 1. Provinsi -> 2. Kabupaten & Kantor Samsat */}
            <div className="rounded-xl border border-signal-blue-100 bg-signal-blue-50/40 p-3 space-y-2.5">
              <div>
                <p className="text-[12.5px] font-bold text-signal-blue-900">
                  Wilayah Samsat Asal Kendaraan
                </p>
                <p className="mt-0.5 text-[11px] leading-snug text-signal-inkSoft">
                  Pilih provinsi, kabupaten/kota, dan kantor Samsat asal tempat kendaraan yang
                  ingin didaftarkan tercatat pada STNK.
                </p>
              </div>

              <div>
                <label className="block text-[11.5px] font-semibold text-signal-inkSoft mb-1">
                  1. Provinsi <span className="text-signal-danger-600">*</span>
                </label>
                <ScrollableSelect
                  ariaLabel="Provinsi Wilayah Samsat"
                  value={selectedProvince}
                  options={PAPUA_SAMSAT_PROVINCES.map((p) => p.province)}
                  onChange={handleProvinceChange}
                />
              </div>

              <div>
                <label className="block text-[11.5px] font-semibold text-signal-inkSoft mb-1">
                  2. Kabupaten / Kota &amp; Kantor Samsat{" "}
                  <span className="text-signal-danger-600">*</span>
                </label>
                <ScrollableSelect
                  ariaLabel="Kabupaten dan Kantor Samsat"
                  value={selectedSamsatLabel}
                  options={regencyOfficeOptions}
                  onChange={handleSamsatChange}
                />
              </div>
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-1.5 mb-2">
                <label className="block text-[12px] font-semibold text-signal-inkSoft">
                  No. Registrasi Kendaraan Bermotor (NRKB)
                  <span className="text-signal-danger-600">*</span>
                </label>
                <span className="rounded-badge bg-signal-blue-100 px-2 py-0.5 font-mono text-[10px] font-bold text-signal-blue-700">
                  Depan: {allowedPlatePrefixes.join("/")} • Belakang:{" "}
                  {activeOffice.suffixPrefixes.join("/")}*
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  maxLength={2}
                  value={plate1}
                  onChange={(e) => setPlate1(e.target.value.toUpperCase().replace(/[^A-Z]/g, ""))}
                  placeholder={activeProvinceCatalog.platePrefix}
                  aria-label="Kode wilayah NRKB"
                  className={cn(
                    "h-12 rounded-input border px-3 text-center font-mono text-[16px] font-bold uppercase focus:outline-none",
                    plate1 && !plateMatchesRegion
                      ? "border-signal-danger-600 bg-signal-danger-100/40 text-signal-danger-600"
                      : "border-signal-line focus:border-signal-blue-500"
                  )}
                />
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={4}
                  value={plate2}
                  onChange={(e) => setPlate2(e.target.value.replace(/\D/g, ""))}
                  placeholder="2431"
                  aria-label="Nomor registrasi angka kendaraan"
                  className="h-12 rounded-input border border-signal-line px-3 text-center font-mono text-[16px] font-bold focus:border-signal-blue-500 focus:outline-none"
                />
                <input
                  type="text"
                  maxLength={3}
                  value={plate3}
                  onChange={(e) => setPlate3(e.target.value.toUpperCase().replace(/[^A-Z]/g, ""))}
                  placeholder={`${activeOffice.suffixPrefixes[0]}A`}
                  aria-label="Seri huruf belakang NRKB"
                  className={cn(
                    "h-12 rounded-input border px-3 text-center font-mono text-[16px] font-bold uppercase focus:outline-none",
                    plate3 && !suffixMatchesRegion
                      ? "border-signal-danger-600 bg-signal-danger-100/40 text-signal-danger-600"
                      : "border-signal-line focus:border-signal-blue-500"
                  )}
                />
              </div>
              {plate1 && !plateMatchesRegion ? (
                <p className="mt-1.5 text-[11px] font-semibold text-signal-danger-600">
                  ⚠️ Kode depan NRKB {normalizedPlate1} tidak sesuai dengan Provinsi{" "}
                  {activeProvinceCatalog.province} (gunakan{" "}
                  {allowedPlatePrefixes.join(" atau ")}).
                </p>
              ) : plate3 && !suffixMatchesRegion ? (
                <p className="mt-1.5 text-[11px] font-semibold text-signal-danger-600">
                  ⚠️ Seri belakang NRKB untuk {activeOffice.regency} harus diawali huruf{" "}
                  {activeOffice.suffixPrefixes.join(" / ")} (cth: {activeOffice.plateExample}).
                </p>
              ) : (
                <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1.5 text-[11px] text-signal-inkSoft">
                  <span className="flex items-center gap-1">
                    <Info className="h-3.5 w-3.5 text-signal-inkFaint shrink-0" />
                    Cth: {activeOffice.plateExample}
                  </span>
                  {activeProvinceCatalog.legacyPlatePrefix && (
                    <button
                      type="button"
                      onClick={() =>
                        setPlate1(
                          normalizedPlate1 === activeProvinceCatalog.legacyPlatePrefix
                            ? activeProvinceCatalog.platePrefix
                            : activeProvinceCatalog.legacyPlatePrefix!
                        )
                      }
                      className="font-bold text-signal-blue-700 hover:underline"
                    >
                      {normalizedPlate1 === activeProvinceCatalog.legacyPlatePrefix
                        ? `Pakai kode baru ${activeProvinceCatalog.platePrefix}`
                        : `Pakai seri lama ${activeProvinceCatalog.legacyPlatePrefix}`}
                    </button>
                  )}
                </div>
              )}
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-signal-inkSoft mb-2">
                5 Digit Terakhir No. Rangka <span className="text-signal-danger-600">*</span>
              </label>
              <div className="grid grid-cols-5 gap-2">
                {digits.map((d, idx) => (
                  <input
                    key={idx}
                    ref={(el) => {
                      digitRefs.current[idx] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={1}
                    value={d}
                    onChange={(e) => handleDigitChange(idx, e.target.value)}
                    onKeyDown={(e) => handleDigitKeyDown(idx, e)}
                    aria-label={`Digit rangka ke-${idx + 1}`}
                    className="h-12 w-full rounded-input border border-signal-line text-center font-mono text-[16px] font-bold uppercase focus:border-signal-blue-500 focus:outline-none"
                  />
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[12px] font-semibold text-signal-inkSoft mb-1">
                  Jenis Kendaraan
                </label>
                <ScrollableSelect
                  ariaLabel="Jenis Kendaraan"
                  value={categoryLabel}
                  options={VEHICLE_CATEGORY_OPTIONS.map((v) => v.label)}
                  onChange={handleCategoryChange}
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-signal-inkSoft mb-1">
                  Merek Kendaraan <span className="text-signal-danger-600">*</span>
                </label>
                <ScrollableSelect
                  ariaLabel="Merek Kendaraan"
                  alignRight
                  value={selectedBrand}
                  options={brandOptions}
                  onChange={handleBrandChange}
                />
              </div>
            </div>

            {selectedBrand === VEHICLE_BRAND_OTHER ? (
              <div>
                <label className="block text-[12px] font-semibold text-signal-inkSoft mb-1">
                  Tulis Merek &amp; Tipe Kendaraan <span className="text-signal-danger-600">*</span>
                </label>
                <input
                  type="text"
                  value={customBrand}
                  onChange={(e) => setCustomBrand(e.target.value)}
                  placeholder="Cth: DUCATI - MONSTER / HINO - DUTRO"
                  className="h-11 w-full rounded-input border border-signal-line px-3 text-[13px] uppercase focus:border-signal-blue-500 focus:outline-none"
                />
              </div>
            ) : (
              <div className="space-y-2">
                <div>
                  <label className="block text-[12px] font-semibold text-signal-inkSoft mb-1">
                    Tipe / Model Kendaraan <span className="text-signal-danger-600">*</span>
                  </label>
                  <ScrollableSelect
                    ariaLabel="Tipe atau Model Kendaraan"
                    value={selectedModel}
                    options={modelOptions}
                    onChange={setSelectedModel}
                  />
                </div>
                {selectedModel === VEHICLE_MODEL_OTHER && (
                  <input
                    type="text"
                    value={customModel}
                    onChange={(e) => setCustomModel(e.target.value)}
                    placeholder={`Ketik tipe ${selectedBrand} (Cth: BEAT A/T CBS)`}
                    className="h-11 w-full rounded-input border border-signal-line px-3 text-[13px] uppercase focus:border-signal-blue-500 focus:outline-none"
                  />
                )}
              </div>
            )}

            <div>
              <label className="block text-[12px] font-semibold text-signal-inkSoft mb-1">
                Tahun Pembuatan Kendaraan <span className="text-signal-danger-600">*</span>
              </label>
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={4}
                value={year}
                onChange={(e) => setYear(e.target.value.replace(/\D/g, "").slice(0, 4))}
                placeholder="Cth: 2022"
                className="h-11 w-full rounded-input border border-signal-line px-3 font-mono text-[13px] focus:border-signal-blue-500 focus:outline-none"
              />
            </div>

            <div className="rounded-input border border-signal-blue-100 bg-signal-blue-50/70 px-3 py-2.5 text-[11.5px] leading-relaxed text-signal-inkSoft">
              <span className="block font-bold text-signal-blue-900">Masa Berlaku STNK</span>
              Otomatis diperbarui oleh sistem (+1 tahun) setelah pembayaran pajak kendaraan Anda berstatus{" "}
              <span className="font-bold text-signal-success-600">LUNAS</span>.
            </div>

            <label className="flex items-start gap-2.5 text-[13px] text-signal-ink cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded-full border-signal-line text-signal-blue-700"
              />
              <span>Saya menjamin kebenaran data yang diberikan</span>
            </label>

            <Button
              type="submit"
              fullWidth
              variant="primary"
              loading={saving}
              disabled={!canSave}
            >
              {isEditMode ? "Simpan Perubahan" : "Simpan"}
            </Button>
          </Card>
        </form>
      </div>
    </AuthGuard>
  );
}

export default function TambahKendaraanPage() {
  return (
    <Suspense fallback={<div className="skeleton h-64 w-full rounded-card" />}>
      <TambahKendaraanContent />
    </Suspense>
  );
}
