"use client";

import Link from "next/link";
import {
  CalendarCheck2,
  CheckCircle2,
  CreditCard,
  FileBadge2,
  ReceiptText,
  Truck,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/badge";
import {
  DELIVERY_STEPS,
  getDeliveryOptionMeta,
  PAYMENT_METHODS,
} from "@/lib/constants";
import { formatRupiah } from "@/lib/utils/formatRupiah";
import { computePaidTaxExpiryIso } from "@/lib/utils/normalizeTransaction";
import type { Transaction } from "@/types/transaction";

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

export function PaymentDetailContent({
  transaction,
  showBillBreakdown = true,
}: {
  transaction: Transaction;
  showBillBreakdown?: boolean;
}) {
  const isLunas = transaction.payment.status === "LUNAS";
  const effectiveExpiry =
    isLunas && transaction.payment.paidAt
      ? computePaidTaxExpiryIso(transaction.payment.paidAt, transaction.stnkExpiry)
      : transaction.stnkExpiry;

  const paymentMeta = PAYMENT_METHODS.find((m) => m.id === transaction.payment.method);
  const paymentMethodDisplay = paymentMeta
    ? paymentMeta.category === "VA"
      ? `Virtual Account (${paymentMeta.label})`
      : paymentMeta.category === "EWALLET"
      ? `E-Wallet (${paymentMeta.label})`
      : paymentMeta.label
    : transaction.payment.method;

  const deliveryMeta = getDeliveryOptionMeta(transaction.delivery.option);
  const deliveryStepMeta = DELIVERY_STEPS.find(
    (s) => s.status === transaction.delivery.status
  );

  return (
    <div className="space-y-3 text-[12px]">
      <div
        className={
          isLunas
            ? "rounded-xl border border-signal-success-600/40 bg-signal-success-100/70 p-3.5 space-y-1.5"
            : "rounded-xl border border-signal-blue-100 bg-signal-blue-50/70 p-3.5 space-y-1.5"
        }
      >
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-extrabold text-[13px] text-signal-ink">
            <CheckCircle2
              className={
                isLunas
                  ? "h-4 w-4 text-signal-success-600 shrink-0"
                  : "h-4 w-4 text-signal-blue-700 shrink-0"
              }
            />
            Status: {transaction.payment.status}
          </span>
          <span className="font-mono text-[11px] font-semibold text-signal-inkSoft">
            #{transaction.id}
          </span>
        </div>

        <div className="flex items-center justify-between gap-2 pt-1">
          <span className="inline-flex items-center gap-1.5 text-signal-inkSoft">
            <CalendarCheck2 className="h-3.5 w-3.5 text-signal-success-600 shrink-0" />
            Masa Berlaku Pajak / STNK
          </span>
          <span className="font-bold text-signal-ink text-right">
            s/d {formatLongDate(effectiveExpiry)}
          </span>
        </div>

        {transaction.payment.paidAt && (
          <div className="flex items-center justify-between gap-2">
            <span className="text-signal-inkSoft">Tanggal Pembayaran Lunas</span>
            <span className="font-semibold text-signal-ink text-right">
              {formatDateTime(transaction.payment.paidAt)}
            </span>
          </div>
        )}

        {transaction.eTbpkp?.number && (
          <div className="flex items-center justify-between gap-2">
            <span className="text-signal-inkSoft">No. e-TBPKP</span>
            <span className="font-mono font-bold text-signal-blue-900">
              {transaction.eTbpkp.number}
            </span>
          </div>
        )}
      </div>

      {showBillBreakdown && (
        <div className="rounded-xl border border-signal-line bg-slate-50/70 p-3.5 space-y-2">
          <div className="flex items-center gap-1.5 font-bold text-signal-blue-900">
            <ReceiptText className="h-4 w-4 text-signal-blue-700" />
            <span>Rincian Pembayaran</span>
          </div>
          <div className="divide-y divide-signal-line/70">
            <div className="flex justify-between gap-3 py-1.5">
              <span className="text-signal-inkSoft">PKB (Pajak Kendaraan Bermotor)</span>
              <span className="font-mono font-semibold text-signal-ink">
                {formatRupiah(transaction.bill.pkb)}
              </span>
            </div>
            <div className="flex justify-between gap-3 py-1.5">
              <span className="text-signal-inkSoft">Opsen PKB</span>
              <span className="font-mono font-semibold text-signal-ink">
                {formatRupiah(transaction.bill.opsen)}
              </span>
            </div>
            <div className="flex justify-between gap-3 py-1.5">
              <span className="text-signal-inkSoft">SWDKLLJ (Jasa Raharja)</span>
              <span className="font-mono font-semibold text-signal-ink">
                {formatRupiah(transaction.bill.swdkllj)}
              </span>
            </div>
            <div className="flex justify-between gap-3 py-1.5">
              <span className="text-signal-inkSoft">
                Ongkos Kirim ({deliveryMeta.label})
              </span>
              <span className="font-mono font-semibold text-signal-ink">
                {transaction.bill.shippingCost === 0
                  ? "GRATIS"
                  : formatRupiah(transaction.bill.shippingCost)}
              </span>
            </div>
            <div className="flex justify-between gap-3 pt-2 text-[13.5px]">
              <span className="font-extrabold text-signal-ink">
                {isLunas ? "Total Dibayar" : "Total Tagihan"}
              </span>
              <span className="font-mono font-extrabold text-signal-blue-700">
                {formatRupiah(transaction.bill.total)}
              </span>
            </div>
          </div>
        </div>
      )}

      <div className="rounded-xl border border-signal-line bg-white p-3.5 space-y-2">
        <div className="flex items-center gap-1.5 font-bold text-signal-blue-900">
          <CreditCard className="h-4 w-4 text-signal-blue-700" />
          <span>Metode Pembayaran &amp; Pengiriman</span>
        </div>
        <div className="divide-y divide-signal-line/70">
          <div className="flex justify-between gap-3 py-1.5">
            <span className="text-signal-inkSoft">Metode Pembayaran</span>
            <span className="font-bold text-signal-ink text-right">
              {paymentMethodDisplay}
            </span>
          </div>
          {transaction.payment.paymentCode && (
            <div className="flex justify-between gap-3 py-1.5">
              <span className="text-signal-inkSoft">Kode Bayar / VA</span>
              <span className="font-mono font-semibold text-signal-ink">
                {transaction.payment.paymentCode}
              </span>
            </div>
          )}
          <div className="flex justify-between gap-3 py-1.5">
            <span className="text-signal-inkSoft">Metode Pengiriman</span>
            <span className="font-bold text-signal-ink text-right">
              {deliveryMeta.label} ({transaction.delivery.courier})
            </span>
          </div>
          <div className="flex justify-between gap-3 py-1.5">
            <span className="text-signal-inkSoft">Status Pengiriman</span>
            <span className="inline-flex items-center gap-1 font-semibold text-signal-ink text-right">
              <Truck className="h-3.5 w-3.5 text-signal-blue-700 shrink-0" />
              {deliveryStepMeta?.title || transaction.delivery.status}
            </span>
          </div>
          {transaction.delivery.resi && (
            <div className="flex justify-between gap-3 py-1.5">
              <span className="text-signal-inkSoft">Nomor Resi</span>
              <span className="font-mono font-semibold text-signal-ink">
                {transaction.delivery.resi}
              </span>
            </div>
          )}
          <div className="py-1.5 space-y-0.5">
            <p className="text-signal-inkSoft">Alamat Tujuan Pengiriman</p>
            <p className="font-medium text-signal-ink break-words">
              {transaction.delivery.address || "-"}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function PaymentDetailModal({
  transaction,
  open,
  onClose,
}: {
  transaction: Transaction;
  open: boolean;
  onClose: () => void;
}) {
  if (!open) return null;

  const isLunas = transaction.payment.status === "LUNAS";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="payment-detail-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md max-h-[88vh] overflow-y-auto rounded-2xl border border-signal-line bg-white shadow-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-start justify-between gap-2 border-b border-signal-line bg-white px-4 py-3.5">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-signal-blue-700">
              Detail Pembayaran
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <span id="payment-detail-modal-title" className="plate text-[16px]">
                {transaction.plate}
              </span>
              <StatusBadge
                variant={
                  isLunas
                    ? "LUNAS"
                    : transaction.payment.status === "FAILED" ||
                      transaction.payment.status === "EXPIRED"
                    ? "GAGAL"
                    : "SIAP_BAYAR"
                }
                customLabel={transaction.payment.status}
              />
            </div>
            <p className="mt-1 text-[11.5px] font-semibold text-signal-inkSoft">
              {transaction.vehicleBrand} • {transaction.ownerName}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail pembayaran"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-signal-inkSoft hover:bg-slate-100 hover:text-signal-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-4 space-y-3.5">
          <PaymentDetailContent transaction={transaction} showBillBreakdown />

          <div className="pt-1 space-y-2">
            {isLunas && (
              <Link href="/etbpkp" onClick={onClose} className="block">
                <Button type="button" variant="primary" size="sm" fullWidth>
                  <FileBadge2 className="h-3.5 w-3.5 inline mr-1.5" />
                  Buka e-TBPKP
                </Button>
              </Link>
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
