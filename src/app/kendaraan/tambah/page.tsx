"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Info } from "lucide-react";
import { AuthGuard } from "@/components/layout/AuthGuard";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ScrollableSelect } from "@/components/ui/scrollable-select";
import { useAuth } from "@/hooks/useAuth";
import { SAMSAT_REGIONS, VEHICLE_CATEGORY_OPTIONS } from "@/lib/constants";
import { getAuthToken } from "@/lib/firebase/auth";
import { notifyLocalVehiclesUpdate } from "@/lib/firebase/firestore";
import { useAppStore } from "@/store/appStore";
import { cn } from "@/lib/utils/cn";
import type { VehicleOwnershipType, VehicleType } from "@/types/user";

export default function TambahKendaraanPage() {
  const router = useRouter();
  const { user } = useAuth();
  const showToast = useAppStore((s) => s.showToast);

  const [ownershipType, setOwnershipType] = useState<VehicleOwnershipType>("SENDIRI");
  const [ownerName, setOwnerName] = useState("");
  const [plate1, setPlate1] = useState("");
  const [plate2, setPlate2] = useState("");
  const [plate3, setPlate3] = useState("");
  const [digits, setDigits] = useState<string[]>(["", "", "", "", ""]);
  const digitRefs = useRef<Array<HTMLInputElement | null>>([]);

  const [brand, setBrand] = useState("");
  const [categoryLabel, setCategoryLabel] = useState("SEPEDA MOTOR");
  const [year, setYear] = useState("2022");
  const [stnkExpiry, setStnkExpiry] = useState("2026-12-31");
  const [samsatRegion, setSamsatRegion] = useState(SAMSAT_REGIONS[0]);
  const [agreed, setAgreed] = useState(false);
  const [saving, setSaving] = useState(false);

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

  const canSave =
    plate1.trim().length > 0 &&
    plate2.trim().length > 0 &&
    combinedChassis.length === 5 &&
    brand.trim().length >= 2 &&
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
          plate: combinedPlate,
          chassisLast5: combinedChassis,
          ownershipType,
          ownerName:
            ownershipType === "KELUARGA_KK" && ownerName.trim()
              ? ownerName.trim()
              : user?.name,
          brand: brand.trim(),
          vehicleType,
          year: Number(year) || 2022,
          stnkExpiry: new Date(`${stnkExpiry}T23:59:59.000Z`).toISOString(),
          samsatRegion,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menyimpan kendaraan");

      notifyLocalVehiclesUpdate();
      showToast("success", `Kendaraan ${combinedPlate} berhasil disimpan!`);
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
          <h1 className="text-[20px] font-bold text-signal-ink">Tambah Kendaraan</h1>
        </div>

        <p className="text-[13px] text-signal-inkSoft leading-relaxed">
          Mohon isi form dibawah ini dengan benar dan sesuai dengan identitas diri Anda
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
              <div className="pt-1">
                <label className="block text-[12px] font-semibold text-signal-inkSoft mb-1">
                  Nama Pemilik di STNK
                </label>
                <input
                  type="text"
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  placeholder="Nama anggota keluarga sesuai STNK"
                  className="h-11 w-full rounded-input border border-signal-line px-3 text-[13px] focus:border-signal-blue-500 focus:outline-none"
                />
              </div>
            )}
          </Card>

          {/* Data Kendaraan */}
          <Card className="space-y-3.5">
            <h2 className="text-[16px] font-bold text-signal-ink">Data Kendaraan</h2>

            <div>
              <label className="block text-[12px] font-semibold text-signal-inkSoft mb-2">
                No. Registrasi Kendaraan Bermotor (NRKB)
                <span className="text-signal-danger-600">*</span>
              </label>
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  maxLength={2}
                  value={plate1}
                  onChange={(e) => setPlate1(e.target.value.toUpperCase().replace(/[^A-Z]/g, ""))}
                  placeholder="PA"
                  className="h-12 rounded-input border border-signal-line px-3 text-center font-mono text-[16px] font-bold uppercase focus:border-signal-blue-500 focus:outline-none"
                />
                <input
                  type="text"
                  maxLength={4}
                  value={plate2}
                  onChange={(e) => setPlate2(e.target.value.replace(/\D/g, ""))}
                  placeholder="2431"
                  className="h-12 rounded-input border border-signal-line px-3 text-center font-mono text-[16px] font-bold focus:border-signal-blue-500 focus:outline-none"
                />
                <input
                  type="text"
                  maxLength={3}
                  value={plate3}
                  onChange={(e) => setPlate3(e.target.value.toUpperCase().replace(/[^A-Z]/g, ""))}
                  placeholder="CM"
                  className="h-12 rounded-input border border-signal-line px-3 text-center font-mono text-[16px] font-bold uppercase focus:border-signal-blue-500 focus:outline-none"
                />
              </div>
              <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-signal-inkSoft">
                <Info className="h-3.5 w-3.5 text-signal-inkFaint" />
                Cth: AA 12345 BC
              </p>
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
                  Merek/Tipe <span className="text-signal-danger-600">*</span>
                </label>
                <input
                  type="text"
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  placeholder="HONDA - BEAT A/T"
                  className="h-11 w-full rounded-input border border-signal-line px-3 text-[13px] focus:border-signal-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-signal-inkSoft mb-1">
                  Jenis Kendaraan
                </label>
                <ScrollableSelect
                  ariaLabel="Jenis Kendaraan"
                  value={categoryLabel}
                  options={VEHICLE_CATEGORY_OPTIONS.map((v) => v.label)}
                  onChange={setCategoryLabel}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[12px] font-semibold text-signal-inkSoft mb-1">
                  Tahun
                </label>
                <input
                  type="number"
                  value={year}
                  onChange={(e) => setYear(e.target.value)}
                  className="h-11 w-full rounded-input border border-signal-line px-3 font-mono text-[13px] focus:border-signal-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-signal-inkSoft mb-1">
                  Masa Berlaku STNK
                </label>
                <input
                  type="date"
                  value={stnkExpiry}
                  onChange={(e) => setStnkExpiry(e.target.value)}
                  className="h-11 w-full rounded-input border border-signal-line px-3 font-mono text-[13px] focus:border-signal-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-signal-inkSoft mb-1">
                Wilayah Samsat
              </label>
              <ScrollableSelect
                ariaLabel="Wilayah Samsat"
                value={samsatRegion}
                options={SAMSAT_REGIONS}
                onChange={setSamsatRegion}
              />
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
              Simpan
            </Button>
          </Card>
        </form>
      </div>
    </AuthGuard>
  );
}
