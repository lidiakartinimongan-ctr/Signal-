"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  CalendarCheck2,
  CarFront,
  ClipboardEdit,
  CreditCard,
  FileSpreadsheet,
  Info,
  Lock,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { AuthGuard } from "@/components/layout/AuthGuard";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/badge";
import { ScrollableSelect } from "@/components/ui/scrollable-select";
import {
  DeleteVehicleConfirmModal,
  type DeleteVehicleTarget,
} from "@/components/vehicle/DeleteVehicleConfirmModal";
import { VehicleInfoModal } from "@/components/vehicle/VehicleInfoModal";
import { useAuth } from "@/hooks/useAuth";
import { useTransaction } from "@/hooks/useTransaction";
import { useVehicles } from "@/hooks/useVehicles";
import {
  normalizeVehicleCategoryLabel,
  VEHICLE_CATEGORY_OPTIONS,
} from "@/lib/constants";
import { getAuthToken } from "@/lib/firebase/auth";
import {
  notifyLocalTransactionUpdate,
  notifyLocalVehiclesUpdate,
} from "@/lib/firebase/firestore";
import { getVehicleSubmissionEligibility } from "@/lib/utils/vehicleEligibility";
import { computePaidTaxExpiryIso } from "@/lib/utils/normalizeTransaction";
import { useAppStore } from "@/store/appStore";

const FILTER_OPTIONS = [
  "SEMUA KENDARAAN",
  ...VEHICLE_CATEGORY_OPTIONS.map((v) => v.label),
];

export default function KendaraanPage() {
  const { user } = useAuth();
  const { transactions, setSelectedTxId } = useTransaction(user?.uid);
  const { vehicles, loading } = useVehicles(user?.uid);
  const showToast = useAppStore((s) => s.showToast);

  const [categoryFilter, setCategoryFilter] = useState("SEMUA KENDARAAN");
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<DeleteVehicleTarget | null>(null);
  const [infoVehicleId, setInfoVehicleId] = useState<string | null>(null);

  const infoTarget = useMemo(
    () => (infoVehicleId ? vehicles.find((v) => v.id === infoVehicleId) || null : null),
    [infoVehicleId, vehicles]
  );
  const infoEligibility = useMemo(
    () =>
      infoTarget ? getVehicleSubmissionEligibility(infoTarget.plate, transactions) : undefined,
    [infoTarget, transactions]
  );

  const filteredVehicles = useMemo(() => {
    if (categoryFilter === "SEMUA KENDARAAN") return vehicles;
    return vehicles.filter(
      (v) => normalizeVehicleCategoryLabel(v.vehicleType) === categoryFilter
    );
  }, [vehicles, categoryFilter]);

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return;
    setDeletingId(confirmDelete.id);
    try {
      const token = await getAuthToken();
      const res = await fetch(`/api/vehicles?id=${encodeURIComponent(confirmDelete.id)}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Gagal menghapus kendaraan");
      setSelectedTxId(null);
      notifyLocalVehiclesUpdate();
      notifyLocalTransactionUpdate(user?.uid);
      setMenuOpenId(null);
      const txCount = Number(data.deletedTransactions || 0);
      showToast(
        "info",
        txCount > 0
          ? `Kendaraan ${confirmDelete.plate} dan ${txCount} proses pengajuan/transaksi terkait dihapus.`
          : `Kendaraan ${confirmDelete.plate} dihapus dari daftar.`
      );
      setConfirmDelete(null);
    } catch {
      showToast("error", "Gagal menghapus kendaraan.");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <AuthGuard>
      <div className="space-y-4">
        <h1 className="text-[22px] font-bold text-center text-signal-ink">Kendaraan</h1>

        {/* Card Pilih Kendaraan + Tambah Kendaraan sesuai foto referensi */}
        <Card className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[14px] font-bold text-signal-ink">Pilih Kendaraan</span>
            <Link
              href="/kendaraan/tambah"
              className="inline-flex items-center gap-1 text-[13px] font-bold text-signal-blue-700 hover:underline"
              data-testid="add-vehicle-link"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Tambah Kendaraan
            </Link>
          </div>

          <ScrollableSelect
            ariaLabel="Filter jenis kendaraan"
            value={categoryFilter}
            options={FILTER_OPTIONS}
            onChange={setCategoryFilter}
          />
        </Card>

        {loading ? (
          <div className="space-y-3">
            <div className="skeleton h-32 w-full rounded-card" />
            <div className="skeleton h-32 w-full rounded-card" />
          </div>
        ) : filteredVehicles.length === 0 ? (
          <Card className="py-8 text-center space-y-3">
            <CarFront className="h-11 w-11 mx-auto text-signal-inkFaint" aria-hidden="true" />
            <div>
              <h2 className="text-[16px] font-bold text-signal-ink">
                {vehicles.length === 0
                  ? "Belum Ada Kendaraan Terdaftar"
                  : "Tidak Ada Kendaraan pada Kategori Ini"}
              </h2>
              <p className="mt-1 text-[13px] text-signal-inkSoft">
                Tambahkan kendaraan milik sendiri atau keluarga satu KK untuk langsung digunakan pada
                Cek Ranmor, Cek Pajak, dan Pengajuan DS.
              </p>
            </div>
            <Link href="/kendaraan/tambah" className="inline-block">
              <Button size="sm" variant="primary">
                <Plus className="h-4 w-4 inline mr-1.5" />
                Tambah Kendaraan
              </Button>
            </Link>
          </Card>
        ) : (
          <div className="space-y-3">
            {filteredVehicles.map((v) => {
              const ownerDisplay = (v.ownerName || user?.name || "WAJIB PAJAK").toUpperCase();
              const isMenuOpen = menuOpenId === v.id;
              const eligibility = getVehicleSubmissionEligibility(v.plate, transactions);
              const effectiveExpiry =
                eligibility.transaction?.payment.status === "LUNAS" &&
                eligibility.transaction.payment.paidAt
                  ? computePaidTaxExpiryIso(
                      eligibility.transaction.payment.paidAt,
                      eligibility.transaction.stnkExpiry || v.stnkExpiry
                    )
                  : eligibility.transaction?.stnkExpiry || v.stnkExpiry;
              const formattedExpiry = effectiveExpiry
                ? new Date(effectiveExpiry).toLocaleDateString("id-ID", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                  })
                : "-";
              const displaySamsat =
                v.samsatRegion && v.samsatRegion !== "-"
                  ? v.samsatRegion
                  : eligibility.transaction?.ds?.samsatRegion || "-";

              return (
                <div
                  key={v.id}
                  className="relative rounded-card border border-signal-blue-100 bg-gradient-to-r from-signal-blue-50 via-white to-amber-50/75 p-4 shadow-card space-y-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-medium text-signal-inkSoft">Atas Nama</p>
                      <p className="mt-0.5 text-[14px] font-extrabold uppercase tracking-wide text-signal-ink truncate">
                        {ownerDisplay}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        {v.ownershipType === "KELUARGA_KK" && (
                          <span className="inline-block rounded-badge bg-signal-blue-100 px-2 py-0.5 text-[9px] font-bold text-signal-blue-700">
                            KELUARGA SATU KK{v.ownerNikMasked ? ` • NIK ${v.ownerNikMasked}` : ""}
                          </span>
                        )}
                        <StatusBadge
                          variant={
                            eligibility.status === "LUNAS_LOCKED"
                              ? "LUNAS"
                              : eligibility.status === "SIAP_BAYAR"
                              ? "SIAP_BAYAR"
                              : eligibility.status === "MENUNGGU_VERIFIKASI"
                              ? "VERIFIKASI_ADMIN"
                              : eligibility.status === "PERLU_REVISI"
                              ? "PERLU_REVISI"
                              : "GOLD"
                          }
                          customLabel={
                            eligibility.status === "LUNAS_LOCKED"
                              ? "SUDAH LUNAS"
                              : eligibility.status === "NEW" ||
                                eligibility.status === "RENEWAL_ELIGIBLE"
                              ? "SIAP AJUKAN DS"
                              : undefined
                          }
                        />
                      </div>
                    </div>

                    <div className="relative shrink-0">
                      <button
                        type="button"
                        aria-label={`Opsi untuk ${v.plate}`}
                        onClick={() => setMenuOpenId(isMenuOpen ? null : v.id)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-signal-inkSoft hover:bg-white/80 hover:text-signal-ink"
                      >
                        <MoreHorizontal className="h-5 w-5" />
                      </button>

                      {isMenuOpen && (
                        <div className="absolute right-0 top-9 z-30 w-52 rounded-input border border-signal-line bg-white py-1 shadow-modal text-[12px]">
                          <button
                            type="button"
                            onClick={() => {
                              setMenuOpenId(null);
                              setInfoVehicleId(v.id);
                            }}
                            className="flex w-full items-center gap-2 px-3 py-2 font-semibold text-signal-ink hover:bg-signal-blue-50"
                          >
                            <Info className="h-3.5 w-3.5 text-signal-blue-700" />
                            Informasi Kendaraan
                          </button>
                          <Link
                            href="/cek-ranmor"
                            onClick={() => setMenuOpenId(null)}
                            className="flex items-center gap-2 px-3 py-2 font-semibold text-signal-ink hover:bg-signal-blue-50"
                          >
                            <Search className="h-3.5 w-3.5 text-signal-blue-700" />
                            Cek Ranmor
                          </Link>
                          <Link
                            href="/cek-pajak"
                            onClick={() => setMenuOpenId(null)}
                            className="flex items-center gap-2 px-3 py-2 font-semibold text-signal-ink hover:bg-signal-blue-50"
                          >
                            <FileSpreadsheet className="h-3.5 w-3.5 text-signal-blue-700" />
                            Cek Pajak
                          </Link>
                          {eligibility.eligible ? (
                            <Link
                              href={
                                eligibility.status === "PERLU_REVISI" && eligibility.transaction
                                  ? `/pengajuan?edit=${encodeURIComponent(
                                      eligibility.transaction.id
                                    )}`
                                  : `/pengajuan?vehicleId=${encodeURIComponent(
                                      v.id
                                    )}&plate=${encodeURIComponent(v.plate)}`
                              }
                              onClick={() => setMenuOpenId(null)}
                              className="flex items-center gap-2 px-3 py-2 font-semibold text-signal-ink hover:bg-signal-blue-50"
                            >
                              <ClipboardEdit className="h-3.5 w-3.5 text-signal-blue-700" />
                              {eligibility.status === "PERLU_REVISI"
                                ? "Perbaiki Data DS"
                                : "Ajukan Pengesahan DS"}
                            </Link>
                          ) : eligibility.status === "SIAP_BAYAR" && eligibility.transaction ? (
                            <Link
                              href="/bayar"
                              onClick={() => {
                                setSelectedTxId(eligibility.transaction!.id);
                                setMenuOpenId(null);
                              }}
                              className="flex items-center gap-2 px-3 py-2 font-semibold text-signal-blue-700 hover:bg-signal-blue-50"
                            >
                              <CreditCard className="h-3.5 w-3.5" />
                              Lanjut Bayar Sekarang
                            </Link>
                          ) : (
                            <div className="flex items-center gap-2 px-3 py-2 font-semibold text-signal-inkFaint cursor-not-allowed">
                              <Lock className="h-3.5 w-3.5" />
                              {eligibility.status === "LUNAS_LOCKED"
                                ? "Sudah Lunas (Terkunci)"
                                : "Menunggu Verifikasi"}
                            </div>
                          )}
                          {eligibility.status !== "LUNAS_LOCKED" && (
                            <Link
                              href={`/kendaraan/tambah?edit=${encodeURIComponent(v.id)}`}
                              onClick={() => setMenuOpenId(null)}
                              className="flex items-center gap-2 px-3 py-2 font-semibold text-signal-ink hover:bg-signal-blue-50"
                            >
                              <Pencil className="h-3.5 w-3.5 text-signal-blue-700" />
                              Edit Kendaraan
                            </Link>
                          )}
                          <button
                            type="button"
                            disabled={deletingId === v.id}
                            onClick={() => {
                              setMenuOpenId(null);
                              setConfirmDelete({
                                id: v.id,
                                plate: v.plate,
                                brand: `${v.brand} (${v.year})`,
                              });
                            }}
                            className="flex w-full items-center gap-2 px-3 py-2 font-semibold text-signal-danger-600 hover:bg-signal-danger-100/60"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            {deletingId === v.id ? "Menghapus..." : "Hapus Kendaraan"}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-end justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[11px] font-medium text-signal-inkSoft">Merek/Tipe</p>
                      <p className="mt-0.5 text-[14px] font-extrabold uppercase text-signal-ink truncate">
                        {v.brand} ({v.year})
                      </p>
                      <p className="mt-0.5 text-[10px] font-semibold text-signal-inkSoft">
                        {normalizeVehicleCategoryLabel(v.vehicleType)} • {displaySamsat}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-[11px] font-medium text-signal-inkSoft">Plat Nomor</p>
                      <p className="mt-0.5 font-mono text-[15px] font-extrabold text-signal-ink">
                        {v.plate}
                      </p>
                    </div>
                  </div>

                  {eligibility.status === "LUNAS_LOCKED" && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-signal-success-600/30 bg-white/85 px-3 py-2 text-[11.5px]">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-signal-ink">
                        <CalendarCheck2 className="h-3.5 w-3.5 text-signal-success-600 shrink-0" />
                        Pajak berlaku s/d <strong>{formattedExpiry}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => setInfoVehicleId(v.id)}
                        className="inline-flex items-center gap-1 font-bold text-signal-blue-700 hover:underline"
                      >
                        <Info className="h-3.5 w-3.5" />
                        Info Kendaraan
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
        <DeleteVehicleConfirmModal
          target={confirmDelete}
          loading={Boolean(confirmDelete && deletingId === confirmDelete.id)}
          onCancel={() => setConfirmDelete(null)}
          onConfirm={() => void handleConfirmDelete()}
        />
        <VehicleInfoModal
          vehicle={infoTarget}
          eligibility={infoEligibility}
          fallbackOwnerName={user?.name}
          onClose={() => setInfoVehicleId(null)}
        />
      </div>
    </AuthGuard>
  );
}
