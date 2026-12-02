"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ClipboardEdit,
  CreditCard,
  FileBadge2,
  FileSearch2,
  ReceiptText,
  RotateCcw,
  Truck,
} from "lucide-react";
import { AuthGuard } from "@/components/layout/AuthGuard";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ScrollableSelect } from "@/components/ui/scrollable-select";
import { StatusBadge, type StatusBadgeVariant } from "@/components/ui/badge";
import { useAuth } from "@/hooks/useAuth";
import { useTransaction } from "@/hooks/useTransaction";
import {
  normalizeVehicleCategoryLabel,
  VEHICLE_CATEGORY_OPTIONS,
} from "@/lib/constants";
import { formatRupiah } from "@/lib/utils/formatRupiah";
import type { Transaction } from "@/types/transaction";

const STATUS_FILTER_OPTIONS = [
  "Semua Status",
  "Proses",
  "Pengiriman",
  "Selesai",
  "Kedaluwarsa",
  "Gagal",
];

const VEHICLE_FILTER_OPTIONS = [
  "Semua Kendaraan",
  ...VEHICLE_CATEGORY_OPTIONS.map((v) => v.label),
];

function matchesStatusFilter(tx: Transaction, filter: string): boolean {
  if (filter === "Semua Status") return true;
  if (filter === "Selesai") {
    return tx.submissionStatus === "SELESAI" || tx.delivery.status === "TIBA";
  }
  if (filter === "Pengiriman") {
    return (
      tx.payment.status === "LUNAS" &&
      (tx.delivery.status === "DISERAHKAN_KURIR" ||
        tx.delivery.status === "DALAM_PERJALANAN")
    );
  }
  if (filter === "Kedaluwarsa") {
    return tx.payment.status === "EXPIRED";
  }
  if (filter === "Gagal") {
    return tx.payment.status === "FAILED" || tx.submissionStatus === "PERLU_REVISI";
  }
  if (filter === "Proses") {
    const isFinished =
      tx.submissionStatus === "SELESAI" || tx.delivery.status === "TIBA";
    const isShipping =
      tx.payment.status === "LUNAS" &&
      (tx.delivery.status === "DISERAHKAN_KURIR" ||
        tx.delivery.status === "DALAM_PERJALANAN");
    const isFailedOrExpired =
      tx.payment.status === "EXPIRED" ||
      tx.payment.status === "FAILED" ||
      tx.submissionStatus === "PERLU_REVISI";
    return !isFinished && !isShipping && !isFailedOrExpired;
  }
  return true;
}

function getBadgeVariant(tx: Transaction): StatusBadgeVariant {
  if (tx.submissionStatus === "PERLU_REVISI") return "PERLU_REVISI";
  if (tx.submissionStatus === "MENUNGGU_VERIFIKASI_ADMIN") return "VERIFIKASI_ADMIN";
  if (tx.submissionStatus === "SELESAI" || tx.delivery.status === "TIBA") return "SELESAI";
  if (tx.payment.status === "EXPIRED" || tx.payment.status === "FAILED") return "GAGAL";
  if (
    tx.payment.status === "LUNAS" &&
    (tx.delivery.status === "DISERAHKAN_KURIR" || tx.delivery.status === "DALAM_PERJALANAN")
  ) {
    return "DALAM_PERJALANAN";
  }
  if (tx.payment.status === "LUNAS") return "LUNAS";
  return "SIAP_BAYAR";
}

export default function TransaksiPage() {
  const { user } = useAuth();
  const { transactions, setSelectedTxId, loading } = useTransaction(user?.uid);

  const [statusFilter, setStatusFilter] = useState("Semua Status");
  const [vehicleFilter, setVehicleFilter] = useState("Semua Kendaraan");

  const filteredTransactions = useMemo(() => {
    return transactions.filter((tx) => {
      const statusOk = matchesStatusFilter(tx, statusFilter);
      const categoryLabel = normalizeVehicleCategoryLabel(tx.ds?.vehicleType);
      const vehicleOk =
        vehicleFilter === "Semua Kendaraan" || categoryLabel === vehicleFilter;
      return statusOk && vehicleOk;
    });
  }, [transactions, statusFilter, vehicleFilter]);

  const hasActiveFilter =
    statusFilter !== "Semua Status" || vehicleFilter !== "Semua Kendaraan";

  return (
    <AuthGuard>
      <div className="space-y-4">
        <h1 className="text-[22px] font-bold text-center text-signal-ink">Transaksi</h1>

        {/* 2 Dropdown Filter Scrollable sesuai referensi */}
        <div className="grid grid-cols-2 gap-2.5">
          <ScrollableSelect
            ariaLabel="Filter Status Transaksi"
            value={statusFilter}
            options={STATUS_FILTER_OPTIONS}
            onChange={setStatusFilter}
          />
          <ScrollableSelect
            ariaLabel="Filter Jenis Kendaraan"
            value={vehicleFilter}
            options={VEHICLE_FILTER_OPTIONS}
            onChange={setVehicleFilter}
          />
        </div>

        {loading ? (
          <div className="space-y-3">
            <div className="skeleton h-32 w-full rounded-card" />
            <div className="skeleton h-32 w-full rounded-card" />
          </div>
        ) : filteredTransactions.length === 0 ? (
          <div className="py-12 text-center space-y-3 px-4">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-signal-blue-50 text-signal-blue-700 border border-signal-blue-100">
              <FileSearch2 className="h-8 w-8" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-[17px] font-extrabold text-signal-blue-900">
                Pencarian Tidak Ditemukan
              </h2>
              <p className="mt-1 text-[13px] text-signal-inkSoft leading-relaxed">
                {transactions.length === 0
                  ? "Anda belum memiliki riwayat transaksi pengesahan pajak kendaraan."
                  : "Kami tidak menemukan pencarian yang sesuai dengan filter yang Anda pilih"}
              </p>
            </div>
            {hasActiveFilter ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  setStatusFilter("Semua Status");
                  setVehicleFilter("Semua Kendaraan");
                }}
              >
                <RotateCcw className="h-4 w-4 inline mr-1.5" />
                Reset Filter
              </Button>
            ) : (
              <Link href="/pengajuan" className="inline-block">
                <Button type="button" variant="primary" size="sm">
                  <ClipboardEdit className="h-4 w-4 inline mr-1.5" />
                  Ajukan Pengesahan DS
                </Button>
              </Link>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {filteredTransactions.map((tx) => {
              const isLunas = tx.payment.status === "LUNAS";
              const needsRevision = tx.submissionStatus === "PERLU_REVISI";
              const isReadyToPay = tx.submissionStatus === "SIAP_BAYAR";

              return (
                <Card key={tx.id} className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <ReceiptText className="h-4 w-4 text-signal-blue-700" aria-hidden="true" />
                        <span className="font-mono text-[11px] font-bold text-signal-inkSoft">
                          #{tx.id}
                        </span>
                      </div>
                      <p className="mt-1 font-mono text-[16px] font-extrabold text-signal-ink">
                        {tx.plate}
                      </p>
                      <p className="text-[12px] text-signal-inkSoft">
                        {tx.vehicleBrand} • {normalizeVehicleCategoryLabel(tx.ds?.vehicleType)}
                      </p>
                    </div>
                    <StatusBadge variant={getBadgeVariant(tx)} />
                  </div>

                  <div className="flex items-center justify-between rounded-xl bg-signal-bg px-3 py-2 text-[12px]">
                    <div>
                      <p className="text-signal-inkSoft text-[11px]">Total Tagihan</p>
                      <p className="font-mono text-[15px] font-extrabold text-signal-blue-700">
                        {formatRupiah(tx.bill.total)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-signal-inkSoft text-[11px]">Diperbarui</p>
                      <p className="font-medium text-signal-ink">
                        {new Date(tx.updatedAt).toLocaleDateString("id-ID", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {needsRevision ? (
                      <Link
                        href={`/pengajuan?edit=${tx.id}`}
                        onClick={() => setSelectedTxId(tx.id)}
                        className="col-span-2 block"
                      >
                        <Button variant="primary" size="sm" fullWidth>
                          <ClipboardEdit className="h-4 w-4 inline mr-1.5" />
                          Perbaiki Data DS
                        </Button>
                      </Link>
                    ) : isReadyToPay && !isLunas ? (
                      <Link
                        href="/bayar"
                        onClick={() => setSelectedTxId(tx.id)}
                        className="col-span-2 block"
                      >
                        <Button variant="primary" size="sm" fullWidth>
                          <CreditCard className="h-4 w-4 inline mr-1.5" />
                          Bayar Sekarang
                        </Button>
                      </Link>
                    ) : isLunas ? (
                      <>
                        <Link
                          href="/etbpkp"
                          onClick={() => setSelectedTxId(tx.id)}
                          className="block"
                        >
                          <Button variant="primary" size="sm" fullWidth>
                            <FileBadge2 className="h-4 w-4 inline mr-1.5" />
                            e-TBPKP
                          </Button>
                        </Link>
                        <Link
                          href="/lacak"
                          onClick={() => setSelectedTxId(tx.id)}
                          className="block"
                        >
                          <Button variant="secondary" size="sm" fullWidth>
                            <Truck className="h-4 w-4 inline mr-1.5" />
                            Lacak
                          </Button>
                        </Link>
                      </>
                    ) : (
                      <Link
                        href="/beranda"
                        onClick={() => setSelectedTxId(tx.id)}
                        className="col-span-2 block"
                      >
                        <Button variant="secondary" size="sm" fullWidth>
                          Lihat Detail Status
                        </Button>
                      </Link>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </AuthGuard>
  );
}
