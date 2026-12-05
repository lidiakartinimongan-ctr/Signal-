"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Calendar,
  CarFront,
  ClipboardEdit,
  CreditCard,
  FileBadge2,
  Info,
  Search,
  Sparkles,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/badge";
import { useAuth } from "@/hooks/useAuth";
import { useTransaction } from "@/hooks/useTransaction";
import { useVehicles } from "@/hooks/useVehicles";
import {
  calculateBillServer,
  getDefaultTaxByVehicleType,
  normalizeVehicleCategoryLabel,
} from "@/lib/constants";
import { getAuthToken } from "@/lib/firebase/auth";
import { formatRupiah } from "@/lib/utils/formatRupiah";
import { cn } from "@/lib/utils/cn";
import type { Transaction } from "@/types/transaction";
import type { Vehicle } from "@/types/user";

function splitPlate(plate: string): [string, string, string] {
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

function isValidChassisLast5(val?: string): boolean {
  return Boolean(val && /^[A-Za-z0-9]{5}$/.test(val.trim()));
}

interface SavedVehicleEntry {
  key: string;
  plate: string;
  brand: string;
  chassisLast5: string;
  phone?: string;
  nikMasked?: string;
  transaction?: Transaction;
  vehicle?: Vehicle;
}

export function VehicleLookupForm({ mode }: { mode: "ranmor" | "pajak" }) {
  const { user } = useAuth();
  const { transactions, loading: txLoading } = useTransaction(user?.uid);
  const { vehicles, loading: vehLoading } = useVehicles(user?.uid);

  const savedEntries = useMemo<SavedVehicleEntry[]>(() => {
    const map = new Map<string, SavedVehicleEntry>();
    transactions.forEach((tx) => {
      const compact = tx.plate.replace(/\s+/g, "").toUpperCase();
      if (!map.has(compact)) {
        const txChassis = isValidChassisLast5(tx.ds?.chassisLast5)
          ? tx.ds.chassisLast5.trim().toUpperCase()
          : "";
        map.set(compact, {
          key: `tx-${tx.id}`,
          plate: tx.plate,
          brand: tx.vehicleBrand,
          chassisLast5: txChassis,
          phone: tx.ds?.phone,
          nikMasked: tx.ds?.nikMasked,
          transaction: tx,
        });
      }
    });
    vehicles.forEach((v) => {
      const compact = v.plate.replace(/\s+/g, "").toUpperCase();
      const existing = map.get(compact);
      const vehChassis = isValidChassisLast5(v.chassisLast5)
        ? v.chassisLast5.trim().toUpperCase()
        : "";
      const vehicleNikMasked =
        v.ownershipType === "KELUARGA_KK" && v.ownerNikMasked
          ? v.ownerNikMasked
          : v.ownerNikMasked || existing?.nikMasked;
      if (existing) {
        existing.vehicle = v;
        if (!isValidChassisLast5(existing.chassisLast5) && vehChassis) {
          existing.chassisLast5 = vehChassis;
        }
        if (vehicleNikMasked) existing.nikMasked = vehicleNikMasked;
      } else {
        map.set(compact, {
          key: `veh-${v.id}`,
          plate: v.plate,
          brand: `${v.brand} (${v.year})`,
          chassisLast5: vehChassis,
          nikMasked: vehicleNikMasked,
          vehicle: v,
        });
      }
    });
    return Array.from(map.values());
  }, [transactions, vehicles]);

  const [selectedKey, setSelectedKey] = useState<string>("");

  // 3-box NRKB
  const [plate1, setPlate1] = useState("");
  const [plate2, setPlate2] = useState("");
  const [plate3, setPlate3] = useState("");

  // 5-box Chassis Last 5
  const [digits, setDigits] = useState<string[]>(["", "", "", "", ""]);
  const digitRefs = useRef<Array<HTMLInputElement | null>>([]);

  // Profile fields (auto-filled for Cek Pajak)
  const [nikDisplay, setNikDisplay] = useState("");
  const [phoneInput, setPhoneInput] = useState("");
  const [emailInput, setEmailInput] = useState("");
  const [agreed, setAgreed] = useState(true);

  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    transaction?: Transaction;
    vehicle?: Vehicle;
  } | null>(null);
  const resultRef = useRef<HTMLDivElement | null>(null);
  const lastAutoFilledRef = useRef<string>("");

  const activeEntry = useMemo(() => {
    if (savedEntries.length === 0) return null;
    return savedEntries.find((e) => e.key === selectedKey) ?? savedEntries[0];
  }, [savedEntries, selectedKey]);

  const runLookup = useCallback(async (fullPlate: string, chassis: string) => {
    if (!fullPlate.trim() || chassis.length !== 5) return;
    setChecking(true);
    setError(null);
    try {
      const token = await getAuthToken();
      const res = await fetch("/api/cek-kendaraan", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          plate: fullPlate,
          chassisLast5: chassis,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setResult(null);
        setError(data.error || "Data kendaraan tidak ditemukan.");
        return;
      }
      setResult({
        transaction: data.transaction,
        vehicle: data.vehicle,
      });
      setTimeout(() => {
        resultRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }, 50);
    } catch {
      setError("Gagal menghubungi server pengecekan kendaraan.");
    } finally {
      setChecking(false);
    }
  }, []);

  // Auto-fill form dari kendaraan tersimpan & profil, tanpa auto-submit sebelum tombol Cek Kendaraan diklik
  useEffect(() => {
    if (user) {
      setNikDisplay(
        activeEntry?.nikMasked &&
          activeEntry.nikMasked !== "Belum dilengkapi" &&
          activeEntry.nikMasked !== "Belum diisi"
          ? activeEntry.nikMasked
          : user.nikMasked || ""
      );
      setPhoneInput(user.phone || activeEntry?.phone || "");
      setEmailInput(user.email || "");
    }

    if (activeEntry) {
      const syncSignature = `${activeEntry.key}:${activeEntry.plate}:${activeEntry.chassisLast5}`;
      if (lastAutoFilledRef.current === syncSignature) {
        return;
      }
      lastAutoFilledRef.current = syncSignature;

      const [p1, p2, p3] = splitPlate(activeEntry.plate);
      setPlate1(p1);
      setPlate2(p2);
      setPlate3(p3);

      const cleanChassis = isValidChassisLast5(activeEntry.chassisLast5)
        ? activeEntry.chassisLast5.trim().toUpperCase().slice(0, 5)
        : "";
      setDigits([0, 1, 2, 3, 4].map((i) => cleanChassis[i] || ""));
      setAgreed(true);
    }
  }, [activeEntry, user]);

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

  const canSubmit =
    plate1.trim().length > 0 &&
    plate2.trim().length > 0 &&
    combinedChassis.length === 5 &&
    (mode === "ranmor" ? agreed : Boolean(nikDisplay && phoneInput && emailInput));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    void runLookup(combinedPlate, combinedChassis);
  };

  const matchedTx = result?.transaction;
  const matchedVeh = result?.vehicle;
  const hasMatch = Boolean(matchedTx || matchedVeh);

  const displayPlate = matchedTx?.plate || matchedVeh?.plate || "";
  const displayBrand =
    matchedTx?.vehicleBrand ||
    (matchedVeh ? `${matchedVeh.brand} (${matchedVeh.year})` : "");
  const displayType = matchedTx?.ds?.vehicleType || matchedVeh?.vehicleType || "MOTOR";
  const displayTypeLabel = normalizeVehicleCategoryLabel(displayType);
  const displayChassis = isValidChassisLast5(matchedVeh?.chassisLast5)
    ? matchedVeh!.chassisLast5
    : isValidChassisLast5(matchedTx?.ds?.chassisLast5)
    ? matchedTx!.ds.chassisLast5
    : "-";
  const displaySamsat = matchedTx?.ds?.samsatRegion || matchedVeh?.samsatRegion || "-";
  const displayExpiry = matchedTx?.stnkExpiry || matchedVeh?.stnkExpiry || new Date().toISOString();
  const displayOwner = matchedVeh?.ownerName || matchedTx?.ownerName || user?.name || "-";

  const estimatedBill = matchedTx
    ? matchedTx.bill
    : calculateBillServer("AMBIL_SAMSAT", getDefaultTaxByVehicleType(displayType));

  return (
    <div className="space-y-4">
      {savedEntries.length > 0 && (
        <Card className="bg-signal-blue-50/70 border-signal-blue-100 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[12px] font-bold text-signal-blue-900">
              <Sparkles className="h-4 w-4 text-signal-gold-500" />
              Terisi Otomatis dari Data Tersimpan
            </span>
            <span className="rounded-badge bg-signal-blue-100 px-2 py-0.5 text-[10px] font-bold text-signal-blue-700">
              {savedEntries.length} Kendaraan
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {savedEntries.map((entry) => {
              const selected = activeEntry?.key === entry.key;
              return (
                <button
                  key={entry.key}
                  type="button"
                  onClick={() => {
                    setSelectedKey(entry.key);
                    setResult(null);
                    setError(null);
                  }}
                  className={cn(
                    "rounded-xl border px-3 py-1.5 text-left text-[12px] font-bold transition-all",
                    selected
                      ? "border-signal-blue-700 bg-signal-blue-700 text-white shadow-sm"
                      : "border-signal-line bg-white text-signal-ink hover:border-signal-blue-500"
                  )}
                >
                  <span className="font-mono">{entry.plate}</span>
                  <span className="ml-1.5 font-normal opacity-85 text-[11px]">
                    {entry.brand}
                  </span>
                </button>
              );
            })}
          </div>
        </Card>
      )}

      {!txLoading && !vehLoading && savedEntries.length === 0 && (
        <Card className="border-2 border-dashed border-signal-blue-100 bg-signal-blue-50/40 text-center space-y-2.5 py-5">
          <CarFront className="h-9 w-9 mx-auto text-signal-blue-700" />
          <div>
            <p className="text-[14px] font-bold text-signal-ink">
              Belum Ada Kendaraan Tersimpan
            </p>
            <p className="text-[12px] text-signal-inkSoft mt-0.5">
              Tambahkan kendaraan terlebih dahulu di menu Kendaraan agar Cek Ranmor, Cek Pajak,
              dan Pengajuan DS langsung terisi otomatis.
            </p>
          </div>
          <Link href="/kendaraan/tambah" className="inline-block">
            <Button size="sm" variant="primary">
              <ClipboardEdit className="h-4 w-4 inline mr-1.5" />
              Tambah Data Kendaraan
            </Button>
          </Link>
        </Card>
      )}

      <Card className="space-y-4">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-[13px] font-semibold text-signal-inkSoft mb-2">
              No. Registrasi Kendaraan Bermotor (NRKB)
              <span className="text-signal-danger-600">*</span>
            </label>
            <div className="grid grid-cols-3 gap-2">
              <input
                type="text"
                maxLength={2}
                value={plate1}
                onChange={(e) => setPlate1(e.target.value.toUpperCase().replace(/[^A-Z]/g, ""))}
                placeholder="B"
                aria-label="Kode wilayah plat"
                className="h-12 rounded-input border border-signal-line bg-white px-3 text-center font-mono text-[16px] font-bold uppercase focus:border-signal-blue-500 focus:outline-none"
              />
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={4}
                value={plate2}
                onChange={(e) => setPlate2(e.target.value.replace(/\D/g, ""))}
                placeholder="6286"
                aria-label="Nomor polisi"
                className="h-12 rounded-input border border-signal-line bg-white px-3 text-center font-mono text-[16px] font-bold focus:border-signal-blue-500 focus:outline-none"
              />
              <input
                type="text"
                maxLength={3}
                value={plate3}
                onChange={(e) => setPlate3(e.target.value.toUpperCase().replace(/[^A-Z]/g, ""))}
                placeholder="VUJ"
                aria-label="Seri huruf belakang plat"
                className="h-12 rounded-input border border-signal-line bg-white px-3 text-center font-mono text-[16px] font-bold uppercase focus:border-signal-blue-500 focus:outline-none"
              />
            </div>
            <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-signal-inkSoft">
              <Info className="h-3.5 w-3.5 text-signal-inkFaint" />
              Cth: B 6286 VUJ
            </p>
          </div>

          <div>
            <label className="block text-[13px] font-semibold text-signal-inkSoft mb-2">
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
                  className="h-12 w-full rounded-input border border-signal-line bg-white text-center font-mono text-[16px] font-bold uppercase focus:border-signal-blue-500 focus:outline-none"
                />
              ))}
            </div>
          </div>

          {mode === "pajak" && (
            <div className="space-y-3 pt-1 border-t border-signal-line">
              <div>
                <label className="block text-[12px] font-semibold text-signal-inkSoft mb-1">
                  NIK Pemilik Kendaraan (Terisi Otomatis)
                  <span className="text-signal-danger-600">*</span>
                </label>
                <input
                  type="text"
                  value={nikDisplay}
                  onChange={(e) => setNikDisplay(e.target.value)}
                  placeholder="NIK Wajib Pajak"
                  className="h-11 w-full rounded-input border border-signal-line bg-signal-bg/60 px-3 font-mono text-[13px] font-semibold text-signal-ink focus:border-signal-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-signal-inkSoft mb-1">
                  Nomor Telepon <span className="text-signal-danger-600">*</span>
                </label>
                <input
                  type="tel"
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  placeholder="081234567890"
                  className="h-11 w-full rounded-input border border-signal-line bg-signal-bg/60 px-3 font-mono text-[13px] text-signal-ink focus:border-signal-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-signal-inkSoft mb-1">
                  Email <span className="text-signal-danger-600">*</span>
                </label>
                <input
                  type="email"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="nama@email.com"
                  className="h-11 w-full rounded-input border border-signal-line bg-signal-bg/60 px-3 text-[13px] text-signal-ink focus:border-signal-blue-500 focus:outline-none"
                />
              </div>
            </div>
          )}

          {mode === "ranmor" && (
            <label className="flex items-center gap-2.5 text-[13px] text-signal-ink cursor-pointer">
              <input
                type="checkbox"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
                className="h-4 w-4 rounded-full border-signal-line text-signal-blue-700"
              />
              <span>Saya menjamin kebenaran data yang diberikan</span>
            </label>
          )}

          <Button
            type="submit"
            fullWidth
            variant="primary"
            loading={checking}
            disabled={!canSubmit}
          >
            <Search className="h-4 w-4 inline mr-1.5" />
            Cek Kendaraan
          </Button>
        </form>
      </Card>

      {error && (
        <Card className="border-2 border-signal-danger-600 bg-signal-danger-100/80">
          <div className="flex items-start gap-2 text-signal-danger-600 text-[13px]">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        </Card>
      )}

      {hasMatch && (
        <div ref={resultRef}>
        <Card className="space-y-3 border-2 border-signal-blue-700 overflow-hidden">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-bold uppercase tracking-wider text-signal-blue-700">
                {mode === "ranmor" ? "HASIL CEK RANMOR" : "HASIL CEK PAJAK KENDARAAN"}
              </p>
              <div className="mt-1">
                <span className="plate text-[18px]">{displayPlate}</span>
              </div>
            </div>
            <StatusBadge
              variant={
                matchedTx
                  ? matchedTx.payment.status === "LUNAS"
                    ? "LUNAS"
                    : matchedTx.submissionStatus === "PERLU_REVISI"
                    ? "PERLU_REVISI"
                    : matchedTx.submissionStatus === "MENUNGGU_VERIFIKASI_ADMIN"
                    ? "VERIFIKASI_ADMIN"
                    : "SIAP_BAYAR"
                  : "GOLD"
              }
              customLabel={matchedTx ? undefined : "TERSIMPAN (BELUM AJU DS)"}
              className="max-w-full"
            />
          </div>

          <div className="rounded-xl bg-signal-bg p-3 space-y-1.5 text-[12px]">
            <div className="flex justify-between gap-2">
              <span className="text-signal-inkSoft">Pemilik / Wajib Pajak</span>
              <span className="font-bold text-signal-ink text-right">{displayOwner}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-signal-inkSoft">Merk / Tahun</span>
              <span className="font-semibold text-signal-ink text-right">
                {displayBrand} ({displayTypeLabel})
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-signal-inkSoft">5 Digit No. Rangka</span>
              <span className="font-mono font-bold text-signal-ink">...{displayChassis}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-signal-inkSoft">Wilayah Samsat</span>
              <span className="font-semibold text-signal-ink text-right">{displaySamsat}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-signal-inkSoft inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5 text-signal-blue-700" />
                Masa Berlaku STNK
              </span>
              <span className="font-semibold text-signal-ink">
                {new Date(displayExpiry).toLocaleDateString("id-ID", {
                  day: "2-digit",
                  month: "short",
                  year: "numeric",
                })}
              </span>
            </div>
          </div>

          {mode === "pajak" && (
            <div className="rounded-xl border border-signal-blue-100 bg-signal-blue-50/60 p-3 space-y-1.5 text-[13px]">
              <p className="text-[11px] font-bold uppercase tracking-wider text-signal-blue-900">
                {matchedTx ? "Rincian Pajak Kendaraan" : "Estimasi Pajak Kendaraan"}
              </p>
              <div className="flex justify-between">
                <span className="text-signal-inkSoft">PKB</span>
                <span className="font-mono font-semibold">{formatRupiah(estimatedBill.pkb)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-signal-inkSoft">Opsen PKB</span>
                <span className="font-mono font-semibold">{formatRupiah(estimatedBill.opsen)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-signal-inkSoft">SWDKLLJ</span>
                <span className="font-mono font-semibold">
                  {formatRupiah(estimatedBill.swdkllj)}
                </span>
              </div>
              {matchedTx && (
                <div className="flex justify-between">
                  <span className="text-signal-inkSoft">
                    Ongkir ({matchedTx.delivery.option})
                  </span>
                  <span className="font-mono font-semibold">
                    {estimatedBill.shippingCost === 0
                      ? "Rp 0"
                      : formatRupiah(estimatedBill.shippingCost)}
                  </span>
                </div>
              )}
              <div className="pt-2 border-t border-signal-line flex justify-between items-center">
                <span className="font-bold text-signal-ink">
                  {matchedTx ? "TOTAL TAGIHAN" : "ESTIMASI PAJAK"}
                </span>
                <span className="font-mono text-[18px] font-extrabold text-signal-blue-700">
                  {formatRupiah(estimatedBill.total)}
                </span>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-2 pt-1">
            {mode === "ranmor" ? (
              <Link href="/cek-pajak" className="block">
                <Button variant="secondary" fullWidth size="sm">
                  Lihat Rincian Pajak
                </Button>
              </Link>
            ) : !matchedTx ? (
              <Link
                href={`/pengajuan?plate=${encodeURIComponent(displayPlate)}${
                  matchedVeh?.id ? `&vehicleId=${encodeURIComponent(matchedVeh.id)}` : ""
                }`}
                className="block"
              >
                <Button variant="primary" fullWidth size="sm">
                  <ClipboardEdit className="h-4 w-4 inline mr-1.5" />
                  Ajukan DS &amp; Bayar
                </Button>
              </Link>
            ) : matchedTx.payment.status === "LUNAS" ? (
              <Link href="/etbpkp" className="block">
                <Button variant="primary" fullWidth size="sm">
                  <FileBadge2 className="h-4 w-4 inline mr-1.5" />
                  Buka e-TBPKP
                </Button>
              </Link>
            ) : matchedTx.submissionStatus === "PERLU_REVISI" ? (
              <Link href={`/pengajuan?edit=${matchedTx.id}`} className="block">
                <Button variant="primary" fullWidth size="sm">
                  <ClipboardEdit className="h-4 w-4 inline mr-1.5" />
                  Perbaiki Data DS
                </Button>
              </Link>
            ) : matchedTx.submissionStatus === "MENUNGGU_VERIFIKASI_ADMIN" ? (
              <Link href="/pengajuan" className="block">
                <Button variant="secondary" fullWidth size="sm">
                  <ClipboardEdit className="h-4 w-4 inline mr-1.5" />
                  Lihat Status DS
                </Button>
              </Link>
            ) : (
              <Link href="/bayar" className="block">
                <Button variant="primary" fullWidth size="sm">
                  <CreditCard className="h-4 w-4 inline mr-1.5" />
                  Bayar Pajak
                </Button>
              </Link>
            )}
          </div>
        </Card>
        </div>
      )}
    </div>
  );
}
