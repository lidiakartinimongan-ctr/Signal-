"use client";

import Link from "next/link";
import {
  ArrowRight,
  CarFront,
  ChevronRight,
  ClipboardEdit,
  FileBadge2,
  FileSpreadsheet,
  MessageSquareMore,
  PlusCircle,
  ShieldCheck,
  User,
} from "lucide-react";
import { AuthGuard } from "@/components/layout/AuthGuard";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { TransactionSwitcher } from "@/components/vehicle/TransactionSwitcher";
import { VehicleCard } from "@/components/vehicle/VehicleCard";
import { useAuth } from "@/hooks/useAuth";
import { useLiveChat } from "@/hooks/useLiveChat";
import { useTransaction } from "@/hooks/useTransaction";
import { useVehicles } from "@/hooks/useVehicles";
import { maskPlate } from "@/lib/utils/maskPlate";

export default function BerandaPage() {
  const { user } = useAuth();
  const {
    transactions,
    transaction,
    selectedTxId,
    setSelectedTxId,
    loading,
    error,
  } = useTransaction(user?.uid);
  const { vehicles } = useVehicles(user?.uid);
  const { unreadChatCount, presence } = useLiveChat(user?.uid);
  const savedVehicle = vehicles[0] ?? null;

  const firstName = user?.name.split(" ")[0] || "Warga";
  const isStaff =
    user && (user.role === "admin" || user.role === "samsat" || user.role === "cs");

  return (
    <AuthGuard>
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h1 className="text-[28px] font-extrabold tracking-[-0.02em] text-signal-ink leading-tight">
              Halo, {firstName} 👋
            </h1>
            <p className="mt-1 text-[13px] text-signal-inkSoft">
              Kelola data kendaraan (DS), bayar pajak, dan pantau TBPKP realtime.
            </p>
          </div>
          {isStaff && (
            <Link
              href="/admin"
              className="inline-flex items-center gap-1 rounded-badge bg-signal-blue-100 px-2.5 py-1 text-[11px] font-bold text-signal-blue-700"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Portal Admin
            </Link>
          )}
        </div>

        <TransactionSwitcher
          transactions={transactions}
          selectedId={selectedTxId}
          onSelect={setSelectedTxId}
        />

        {/* Menu Cepat Layanan SIGNAL (Terintegrasi Otomatis) */}
        <div className="grid grid-cols-2 gap-2.5">
          <Link
            href="/cek-ranmor"
            className="flex items-center gap-2.5 rounded-card border border-signal-line bg-white p-3 shadow-card hover:border-signal-blue-500 transition-colors"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-signal-blue-50 text-signal-blue-700">
              <CarFront className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-[13px] font-bold text-signal-ink truncate">Cek Ranmor</p>
              <p className="text-[10px] text-signal-inkSoft truncate">Otomatis terisi</p>
            </div>
          </Link>

          <Link
            href="/cek-pajak"
            className="flex items-center gap-2.5 rounded-card border border-signal-line bg-white p-3 shadow-card hover:border-signal-blue-500 transition-colors"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-signal-gold-100 text-signal-blue-900">
              <FileSpreadsheet className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-[13px] font-bold text-signal-ink truncate">Cek Pajak</p>
              <p className="text-[10px] text-signal-inkSoft truncate">PKB &amp; SWDKLLJ</p>
            </div>
          </Link>
        </div>

        {/* Card Data DS & e-TBPKP di Beranda (di bawah Cek Ranmor & Cek Pajak) */}
        <div className="grid grid-cols-2 gap-2.5">
          <Link
            href="/pengajuan"
            className="flex flex-col justify-between rounded-card border border-signal-line bg-white p-3.5 shadow-card hover:border-signal-blue-500 transition-colors"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-signal-blue-700 text-white">
                <ClipboardEdit className="h-4 w-4" aria-hidden="true" />
              </div>
              <ChevronRight className="h-4 w-4 text-signal-inkFaint" />
            </div>
            <div className="mt-2.5">
              <p className="text-[14px] font-bold text-signal-ink">Data DS</p>
              <p className="text-[11px] text-signal-inkSoft leading-snug mt-0.5">
                Isi data diri, STNK &amp; ajukan pengesahan
              </p>
            </div>
          </Link>

          <Link
            href="/etbpkp"
            className="flex flex-col justify-between rounded-card border border-signal-line bg-white p-3.5 shadow-card hover:border-signal-blue-500 transition-colors"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-signal-gold-500 text-signal-blue-900">
                <FileBadge2 className="h-4 w-4" aria-hidden="true" />
              </div>
              {transaction?.eTbpkp?.isActive && transaction.payment.status === "LUNAS" ? (
                <span className="rounded-badge bg-signal-success-100 px-2 py-0.5 text-[9px] font-bold text-signal-success-600">
                  SAH AKTIF
                </span>
              ) : (
                <ChevronRight className="h-4 w-4 text-signal-inkFaint" />
              )}
            </div>
            <div className="mt-2.5">
              <p className="text-[14px] font-bold text-signal-ink">e-TBPKP</p>
              <p className="text-[11px] text-signal-inkSoft leading-snug mt-0.5">
                Bukti sah digital ber-QR JWT (14 hari)
              </p>
            </div>
          </Link>
        </div>

        {loading ? (
          <Card className="space-y-3">
            <div className="skeleton h-6 w-40 rounded" />
            <div className="skeleton h-10 w-36 rounded" />
            <div className="skeleton h-20 w-full rounded-xl" />
          </Card>
        ) : error && !transaction ? (
          <Card className="border-2 border-signal-danger-600 bg-signal-danger-100/70 space-y-2">
            <p className="text-[14px] font-bold text-signal-danger-600">
              Gagal memuat data kendaraan
            </p>
            <p className="text-[12px] text-signal-ink">{error}</p>
          </Card>
        ) : transaction ? (
          <VehicleCard transaction={transaction} />
        ) : savedVehicle ? (
          <Card className="space-y-3 border-signal-blue-100">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-signal-blue-700">
                  Kendaraan Tersimpan
                </p>
                <div className="mt-1">
                  <span className="plate text-[18px]">{savedVehicle.plate}</span>
                </div>
                <p className="mt-1.5 text-[13px] font-semibold text-signal-ink">
                  {savedVehicle.brand} ({savedVehicle.year}) • Rangka ...{savedVehicle.chassisLast5}
                </p>
              </div>
              <span className="rounded-badge bg-signal-gold-100 px-2.5 py-1 text-[10px] font-bold text-signal-blue-900">
                SIAP CEK PAJAK
              </span>
            </div>
            <Link href="/pengajuan" className="block">
              <Button fullWidth variant="primary" size="sm">
                <ClipboardEdit className="h-4 w-4 inline mr-1.5" aria-hidden="true" />
                Lanjutkan Pengajuan DS ke Admin
              </Button>
            </Link>
          </Card>
        ) : (
          <Card className="py-7 text-center space-y-3 border-2 border-dashed border-signal-blue-100 bg-signal-blue-50/40">
            <ClipboardEdit className="h-11 w-11 mx-auto text-signal-blue-700" aria-hidden="true" />
            <div>
              <h2 className="text-[17px] font-bold text-signal-ink">
                Belum Ada Pengajuan Kendaraan (DS)
              </h2>
              <p className="mt-1 text-[13px] text-signal-inkSoft">
                Lengkapi Data Diri, Data Kendaraan/STNK, dan Alamat Pengiriman terlebih dahulu
                untuk diverifikasi oleh Petugas Samsat sebelum pembayaran.
              </p>
            </div>
            <Link href="/pengajuan" className="block pt-1">
              <Button fullWidth variant="primary">
                <PlusCircle className="h-4 w-4 inline mr-2" aria-hidden="true" />
                Isi Data Diri &amp; Kendaraan (DS)
              </Button>
            </Link>
          </Card>
        )}

        {user && (
          <Card className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-bold uppercase tracking-wider text-signal-inkSoft">
                DATA WAJIB PAJAK
              </span>
              <Link
                href="/profil"
                className="text-[11px] font-bold text-signal-blue-700 hover:underline"
              >
                Ubah Profil &amp; Alamat
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-2 text-[12px]">
              <div>
                <p className="text-signal-inkFaint">Nama</p>
                <p className="font-semibold text-signal-ink truncate">{user.name}</p>
              </div>
              <div>
                <p className="text-signal-inkFaint">NIK (Tersensor)</p>
                <p className="font-mono font-semibold text-signal-ink">
                  {user.nikMasked || "Belum diisi"}
                </p>
              </div>
              <div>
                <p className="text-signal-inkFaint">No. HP</p>
                <p className="font-mono text-signal-ink">{user.phone || "-"}</p>
              </div>
              <div>
                <p className="text-signal-inkFaint">Plat Aktif</p>
                <p className="font-mono font-semibold text-signal-ink">
                  {transaction
                    ? maskPlate(transaction.plate)
                    : savedVehicle
                    ? maskPlate(savedVehicle.plate)
                    : "-"}
                </p>
              </div>
            </div>
            {user.address && (
              <div className="pt-1 border-t border-signal-line text-[11px] text-signal-inkSoft flex items-start gap-1.5">
                <User className="h-3.5 w-3.5 shrink-0 mt-0.5 text-signal-blue-700" />
                <span>
                  {user.address.street}, RT/RW {user.address.rtRw}, {user.address.kelurahan},{" "}
                  {user.address.kecamatan}, {user.address.city} {user.address.postalCode}
                </span>
              </div>
            )}
          </Card>
        )}

        <div className="space-y-2.5">
          {transaction && (
            <Link href="/pengajuan?new=1" className="block">
              <Button fullWidth variant="secondary" size="sm">
                <PlusCircle className="h-4 w-4 inline mr-1.5" aria-hidden="true" />
                Daftarkan Kendaraan / Pengajuan DS Baru
              </Button>
            </Link>
          )}

          <Link href="/bantuan" className="block">
            <Button fullWidth variant="gold">
              <MessageSquareMore className="h-4 w-4 inline mr-2" aria-hidden="true" />
              Layanan Customer Service ({presence.online ? "Online" : "Siap Membantu"})
              {unreadChatCount > 0 ? ` • ${unreadChatCount} baru` : ""}
              <ArrowRight className="h-4 w-4 inline ml-1.5" aria-hidden="true" />
            </Button>
          </Link>
        </div>

        <footer className="pt-2 text-center text-[11px] text-signal-inkSoft">
          SIGNAL+ — Samsat Digital Nasional Plus (Midtrans Sandbox &amp; Firebase Realtime).
        </footer>
      </div>
    </AuthGuard>
  );
}
