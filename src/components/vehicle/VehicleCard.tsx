"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertCircle, Calendar, ClipboardEdit, CreditCard, FileBadge2, Truck } from "lucide-react";
import { Card } from "@/components/ui/card";
import { StatusBadge, type StatusBadgeVariant } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PaymentDetailModal } from "@/components/payment/PaymentDetailModal";
import { ProgressSteps } from "@/components/vehicle/ProgressSteps";
import type { Transaction } from "@/types/transaction";

function getMainBadgeVariant(tx: Transaction): StatusBadgeVariant {
  if (tx.submissionStatus === "PERLU_REVISI") return "PERLU_REVISI";
  if (tx.submissionStatus === "MENUNGGU_VERIFIKASI_ADMIN") return "VERIFIKASI_ADMIN";
  if (tx.submissionStatus === "SELESAI" || tx.delivery.status === "TIBA") return "SELESAI";

  if (tx.payment.status !== "LUNAS") {
    if (tx.payment.status === "FAILED" || tx.payment.status === "EXPIRED") return "GAGAL";
    return "SIAP_BAYAR";
  }

  if (
    tx.delivery.status === "DISERAHKAN_KURIR" ||
    tx.delivery.status === "DALAM_PERJALANAN"
  ) {
    return "DALAM_PERJALANAN";
  }
  return "LUNAS";
}

function getProgressStepCount(tx: Transaction): number {
  if (tx.submissionStatus === "MENUNGGU_VERIFIKASI_ADMIN" || tx.submissionStatus === "PERLU_REVISI") {
    return 1;
  }
  if (tx.payment.status !== "LUNAS") return 2;
  if (tx.delivery.status === "DIPROSES" || tx.delivery.status === "DICETAK") return 3;
  return 4;
}

export function VehicleCard({ transaction }: { transaction: Transaction }) {
  const [showPaymentDetail, setShowPaymentDetail] = useState(false);
  const badgeVariant = getMainBadgeVariant(transaction);
  const currentStep = getProgressStepCount(transaction);
  const isLunas = transaction.payment.status === "LUNAS";
  const needsRevision = transaction.submissionStatus === "PERLU_REVISI";
  const waitingAdmin = transaction.submissionStatus === "MENUNGGU_VERIFIKASI_ADMIN";

  const expiryText = new Date(transaction.stnkExpiry).toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  return (
    <Card className="space-y-3.5 overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-[12px] font-bold uppercase tracking-wide text-signal-inkSoft truncate">
            {transaction.vehicleBrand}
          </p>
          <div className="mt-1.5">
            <span className="plate text-[18px] sm:text-[20px]" data-testid="vehicle-plate">
              {transaction.plate}
            </span>
          </div>
        </div>
        <div className="shrink-0 max-w-full" data-testid="vehicle-status-badge">
          <StatusBadge variant={badgeVariant} />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[12px] text-signal-inkSoft">
        <span className="inline-flex items-center gap-1.5 shrink-0">
          <Calendar className="h-4 w-4 text-signal-blue-700" aria-hidden="true" />
          STNK s/d {expiryText}
        </span>
        <span className="font-mono text-[11px] truncate max-w-full">
          {transaction.ds?.samsatRegion || "-"}
        </span>
      </div>

      {needsRevision && transaction.ds?.revisionReason && (
        <div className="flex items-start gap-2 rounded-xl bg-signal-danger-100 p-3 text-[12px] text-signal-danger-600">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">Catatan Revisi Admin Samsat:</p>
            <p className="text-signal-ink mt-0.5">{transaction.ds.revisionReason}</p>
          </div>
        </div>
      )}

      {waitingAdmin && (
        <div className="rounded-xl bg-signal-warning-100/80 p-3 text-[12px] text-[#92400E]">
          Data DS &amp; kendaraan sedang diperiksa oleh Petugas Samsat. Anda akan menerima rincian
          tagihan resmi setelah disetujui.
        </div>
      )}

      {!waitingAdmin && !needsRevision && transaction.ds?.adminNote && !isLunas && (
        <div className="rounded-xl bg-signal-blue-50 p-3 text-[12px] text-signal-blue-900 border border-signal-blue-100">
          <p className="font-bold">Catatan Petugas Samsat:</p>
          <p className="mt-0.5 text-signal-inkSoft">{transaction.ds.adminNote}</p>
        </div>
      )}

      <ProgressSteps currentStep={currentStep} isLunas={isLunas} />

      <div className="grid grid-cols-2 gap-2 pt-1">
        {needsRevision ? (
          <Link href={`/pengajuan?edit=${transaction.id}`} className="col-span-2 block">
            <Button variant="primary" fullWidth size="sm">
              <ClipboardEdit className="h-4 w-4 inline mr-1.5" aria-hidden="true" />
              Perbaiki Data DS Sekarang
            </Button>
          </Link>
        ) : waitingAdmin ? (
          <>
            <Link href="/pengajuan" className="block">
              <Button variant="secondary" fullWidth size="sm">
                <ClipboardEdit className="h-4 w-4 inline mr-1.5" aria-hidden="true" />
                Tambah / Cek DS
              </Button>
            </Link>
            <Link href="/bantuan" className="block">
              <Button variant="secondary" fullWidth size="sm">
                Hubungi Admin CS
              </Button>
            </Link>
          </>
        ) : (
          <>
            {isLunas ? (
              <Button
                type="button"
                variant="secondary"
                fullWidth
                size="sm"
                aria-label="Detail Bayar"
                onClick={() => setShowPaymentDetail(true)}
              >
                <CreditCard className="h-4 w-4 inline mr-1.5" aria-hidden="true" />
                Detail Bayar
              </Button>
            ) : (
              <Link href="/bayar" className="block">
                <Button
                  variant="primary"
                  fullWidth
                  size="sm"
                  aria-label="Bayar Sekarang"
                >
                  <CreditCard className="h-4 w-4 inline mr-1.5" aria-hidden="true" />
                  Bayar Sekarang
                </Button>
              </Link>
            )}
            <Link href={isLunas ? "/etbpkp" : "/lacak"} className="block">
              <Button
                variant={isLunas ? "primary" : "secondary"}
                fullWidth
                size="sm"
                aria-label={isLunas ? "Lihat e-TBPKP" : "Status Proses"}
              >
                {isLunas ? (
                  <>
                    <FileBadge2 className="h-4 w-4 inline mr-1.5" aria-hidden="true" />
                    Lihat e-TBPKP
                  </>
                ) : (
                  <>
                    <Truck className="h-4 w-4 inline mr-1.5" aria-hidden="true" />
                    Status Proses
                  </>
                )}
              </Button>
            </Link>
          </>
        )}
      </div>
      <PaymentDetailModal
        transaction={transaction}
        open={showPaymentDetail}
        onClose={() => setShowPaymentDetail(false)}
      />
    </Card>
  );
}
