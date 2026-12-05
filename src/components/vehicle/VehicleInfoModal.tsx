"use client";

import Link from "next/link";
import {
  CalendarCheck2,
  CarFront,
  CheckCircle2,
  FileBadge2,
  ShieldCheck,
  Truck,
  UserCheck,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/badge";
import { normalizeVehicleCategoryLabel } from "@/lib/constants";
import { formatRupiah } from "@/lib/utils/formatRupiah";
import { computePaidTaxExpiryIso } from "@/lib/utils/normalizeTransaction";
import type { VehicleSubmissionEligibility } from "@/lib/utils/vehicleEligibility";
import type { Transaction } from "@/types/transaction";
import type { Vehicle } from "@/types/user";

function formatLongDate(iso?: string): string {
  if (!iso) return "-";
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return "-";
  return new Date(ms).toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

function formatDateTime(iso?: string): string {
  if (!iso) return "-";
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return "-";
  return new Date(ms).toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function isValidChassis(value?: string): boolean {
  return Boolean(value && /^[A-Za-z0-9]{5}$/.test(value.trim()));
}

export function VehicleInfoModal({
  vehicle,
  eligibility,
  fallbackOwnerName,
  onClose,
}: {
  vehicle: Vehicle | null;
  eligibility?: VehicleSubmissionEligibility;
  fallbackOwnerName?: string;
  onClose: () => void;
}) {
  if (!vehicle) return null;

  const tx: Transaction | undefined = eligibility?.transaction;
  const isLunas =
    eligibility?.status === "LUNAS_LOCKED" || tx?.payment.status === "LUNAS";
  const effectiveExpiry =
    isLunas && tx?.payment?.paidAt
      ? computePaidTaxExpiryIso(tx.payment.paidAt, tx.stnkExpiry || vehicle.stnkExpiry)
      : tx?.stnkExpiry || vehicle.stnkExpiry;
  const effectiveChassis = isValidChassis(vehicle.chassisLast5)
    ? vehicle.chassisLast5.toUpperCase()
    : isValidChassis(tx?.ds?.chassisLast5)
    ? tx!.ds.chassisLast5.toUpperCase()
    : "-";
  const effectiveBpkb = vehicle.bpkbNumber || tx?.ds?.bpkbNumber || "-";
  const effectiveSamsat =
    vehicle.samsatRegion && vehicle.samsatRegion !== "-"
      ? vehicle.samsatRegion
      : tx?.ds?.samsatRegion || "-";
  const ownerNameDisplay =
    vehicle.ownerName || tx?.ownerName || fallbackOwnerName || "-";
  const ownerNikDisplay =
    vehicle.ownerNikMasked ||
    (tx?.ds?.nikMasked && tx.ds.nikMasked !== "Belum dilengkapi"
      ? tx.ds.nikMasked
      : undefined);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="vehicle-info-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md max-h-[88vh] overflow-y-auto rounded-2xl border border-signal-line bg-white shadow-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-start justify-between gap-2 border-b border-signal-line bg-white px-4 py-3.5">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-signal-blue-700">
              Informasi Kendaraan
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <span id="vehicle-info-modal-title" className="plate text-[16px]">
                {vehicle.plate}
              </span>
              {isLunas ? (
                <StatusBadge variant="LUNAS" customLabel="SUDAH LUNAS" />
              ) : (
                <StatusBadge
                  variant={
                    eligibility?.status === "SIAP_BAYAR"
                      ? "SIAP_BAYAR"
                      : eligibility?.status === "MENUNGGU_VERIFIKASI"
                      ? "VERIFIKASI_ADMIN"
                      : eligibility?.status === "PERLU_REVISI"
                      ? "PERLU_REVISI"
                      : "GOLD"
                  }
                  customLabel={
                    eligibility?.eligible ? "SIAP AJUKAN DS" : undefined
                  }
                />
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup informasi kendaraan"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-signal-inkSoft hover:bg-slate-100 hover:text-signal-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-4 space-y-3.5 text-[12.5px]">
          {isLunas ? (
            <div className="rounded-xl border border-signal-success-600/40 bg-signal-success-100/70 p-3.5 space-y-2">
              <div className="flex items-center gap-2 text-signal-success-600">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span className="text-[13px] font-extrabold">
                  Pajak Kendaraan Tahun Berjalan Sudah Lunas
                </span>
              </div>
              <div className="grid grid-cols-1 gap-1.5 text-[12px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-signal-inkSoft">
                    <CalendarCheck2 className="h-3.5 w-3.5 text-signal-success-600" />
                    Masa Berlaku Pajak / STNK
                  </span>
                  <span className="font-bold text-signal-ink">
                    s/d {formatLongDate(effectiveExpiry)}
                  </span>
                </div>
                {tx?.payment?.paidAt && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-signal-inkSoft">Tanggal Pembayaran Lunas</span>
                    <span className="font-semibold text-signal-ink">
                      {formatDateTime(tx.payment.paidAt)}
                    </span>
                  </div>
                )}
                {tx?.eTbpkp?.number && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-signal-inkSoft">No. e-TBPKP</span>
                    <span className="font-mono font-bold text-signal-blue-900">
                      {tx.eTbpkp.number}
                    </span>
                  </div>
                )}
                {tx?.bill?.total ? (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-signal-inkSoft">Total Pajak Dibayar</span>
                    <span className="font-bold text-signal-ink">
                      {formatRupiah(tx.bill.total)} ({tx.payment.method})
                    </span>
                  </div>
                ) : null}
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-signal-blue-100 bg-signal-blue-50/70 p-3 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[12px] text-signal-inkSoft">
                <CalendarCheck2 className="h-4 w-4 text-signal-blue-700" />
                Masa Berlaku STNK Tercatat
              </span>
              <span className="font-bold text-signal-ink">
                s/d {formatLongDate(effectiveExpiry)}
              </span>
            </div>
          )}

          <div className="rounded-xl border border-signal-line bg-slate-50/70 p-3.5 space-y-2">
            <div className="flex items-center gap-1.5 text-[12px] font-bold text-signal-blue-900">
              <CarFront className="h-4 w-4 text-signal-blue-700" />
              <span>Data Kendaraan Saat Didaftarkan</span>
            </div>
            <div className="divide-y divide-signal-line/70 text-[12px]">
              <div className="flex justify-between gap-3 py-1.5">
                <span className="text-signal-inkSoft">Plat Nomor (NRKB)</span>
                <span className="font-mono font-bold text-signal-ink">{vehicle.plate}</span>
              </div>
              <div className="flex justify-between gap-3 py-1.5">
                <span className="text-signal-inkSoft">5 Digit Terakhir No. Rangka</span>
                <span className="font-mono font-bold text-signal-ink">
                  {effectiveChassis === "-" ? "-" : `...${effectiveChassis}`}
                </span>
              </div>
              <div className="flex justify-between gap-3 py-1.5">
                <span className="text-signal-inkSoft">Nomor BPKB</span>
                <span className="font-mono font-semibold text-signal-ink">{effectiveBpkb}</span>
              </div>
              <div className="flex justify-between gap-3 py-1.5">
                <span className="text-signal-inkSoft">Jenis Kendaraan</span>
                <span className="font-semibold text-signal-ink">
                  {normalizeVehicleCategoryLabel(vehicle.vehicleType)}
                </span>
              </div>
              <div className="flex justify-between gap-3 py-1.5">
                <span className="text-signal-inkSoft">Merek / Tipe</span>
                <span className="font-bold text-signal-ink text-right">{vehicle.brand}</span>
              </div>
              <div className="flex justify-between gap-3 py-1.5">
                <span className="text-signal-inkSoft">Tahun Pembuatan</span>
                <span className="font-semibold text-signal-ink">{vehicle.year}</span>
              </div>
              <div className="flex justify-between gap-3 py-1.5">
                <span className="text-signal-inkSoft">Wilayah Samsat</span>
                <span className="font-semibold text-signal-ink text-right">{effectiveSamsat}</span>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-signal-line bg-white p-3.5 space-y-2">
            <div className="flex items-center gap-1.5 text-[12px] font-bold text-signal-blue-900">
              <UserCheck className="h-4 w-4 text-signal-blue-700" />
              <span>Data Pemilik &amp; Pendaftaran</span>
            </div>
            <div className="divide-y divide-signal-line/70 text-[12px]">
              <div className="flex justify-between gap-3 py-1.5">
                <span className="text-signal-inkSoft">Nama Pemilik (STNK)</span>
                <span className="font-bold text-signal-ink text-right uppercase">
                  {ownerNameDisplay}
                </span>
              </div>
              <div className="flex justify-between gap-3 py-1.5">
                <span className="text-signal-inkSoft">Status Kepemilikan</span>
                <span className="font-semibold text-signal-ink">
                  {vehicle.ownershipType === "KELUARGA_KK"
                    ? "Milik Keluarga Satu KK"
                    : "Milik Sendiri"}
                </span>
              </div>
              {ownerNikDisplay && (
                <div className="flex justify-between gap-3 py-1.5">
                  <span className="text-signal-inkSoft">NIK Pemilik</span>
                  <span className="font-mono font-semibold text-signal-ink">
                    {ownerNikDisplay}
                  </span>
                </div>
              )}
              {vehicle.kkNumberMasked && (
                <div className="flex justify-between gap-3 py-1.5">
                  <span className="text-signal-inkSoft">Nomor Kartu Keluarga</span>
                  <span className="font-mono font-semibold text-signal-ink">
                    {vehicle.kkNumberMasked}
                  </span>
                </div>
              )}
              <div className="flex justify-between gap-3 py-1.5">
                <span className="text-signal-inkSoft">Tanggal Ditambahkan</span>
                <span className="font-semibold text-signal-ink">
                  {formatDateTime(vehicle.createdAt)}
                </span>
              </div>
              <div className="flex justify-between gap-3 py-1.5">
                <span className="text-signal-inkSoft">Terakhir Diperbarui</span>
                <span className="font-semibold text-signal-ink">
                  {formatDateTime(vehicle.updatedAt)}
                </span>
              </div>
            </div>
          </div>

          {isLunas && (
            <div className="flex items-start gap-2 rounded-xl bg-signal-blue-50 px-3 py-2.5 text-[11px] text-signal-blue-900">
              <ShieldCheck className="h-4 w-4 shrink-0 text-signal-blue-700 mt-0.5" />
              <span>
                Pengesahan STNK tahunan aktif hingga{" "}
                <strong>{formatLongDate(effectiveExpiry)}</strong>. Anda dapat mengunduh e-TBPKP
                atau melacak pengiriman TBPKP fisik di bawah ini.
              </span>
            </div>
          )}

          <div className="pt-1 space-y-2">
            {isLunas && (
              <div className="grid grid-cols-2 gap-2">
                <Link href="/etbpkp" onClick={onClose} className="block">
                  <Button type="button" variant="primary" size="sm" fullWidth>
                    <FileBadge2 className="h-3.5 w-3.5 inline mr-1.5" />
                    Buka e-TBPKP
                  </Button>
                </Link>
                <Link href="/lacak" onClick={onClose} className="block">
                  <Button type="button" variant="secondary" size="sm" fullWidth>
                    <Truck className="h-3.5 w-3.5 inline mr-1.5" />
                    Lacak TBPKP
                  </Button>
                </Link>
              </div>
            )}
            <Button type="button" variant="secondary" size="sm" fullWidth onClick={onClose}>
              Tutup
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
