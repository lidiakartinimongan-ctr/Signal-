"use client";

import { useState } from "react";
import { Check, Copy, Download, Maximize2, ShieldCheck } from "lucide-react";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { QrDisplay } from "@/components/etbpkp/QrDisplay";
import { getDaysRemaining } from "@/lib/etbpkp/qr";
import { downloadEtbpkpPdf } from "@/lib/etbpkp/pdf";
import { useAppStore } from "@/store/appStore";
import type { Transaction } from "@/types/transaction";

export function EtbpkpCard({
  transaction,
  onOpenOfficerMode,
}: {
  transaction: Transaction;
  onOpenOfficerMode: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const showToast = useAppStore((s) => s.showToast);

  const etbpkp = transaction.eTbpkp;
  if (!etbpkp) return null;

  const { daysLeft, percentLeft, formattedDate } = getDaysRemaining(etbpkp.expiresAt);
  const isActive = etbpkp.isActive && transaction.payment.status === "LUNAS";

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(etbpkp.number);
      setCopied(true);
      showToast("success", `Nomor ${etbpkp.number} disalin ke clipboard.`);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast("info", `Nomor e-TBPKP: ${etbpkp.number}`);
    }
  };

  return (
    <Card className="space-y-4 border-signal-blue-100">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-signal-blue-700">
            e-TBPKP SEMENTARA
          </p>
          <p className="text-[12px] font-semibold text-signal-inkSoft mt-0.5">
            SAH UNTUK RAZIA &amp; URUSAN MENDADAK
          </p>
        </div>
        <StatusBadge variant={isActive ? "SAH" : "NONAKTIF"} />
      </div>

      <div className="flex flex-col items-center justify-center rounded-card bg-signal-blue-50/70 py-4 px-3 border border-signal-blue-100">
        <QrDisplay qrToken={etbpkp.qrToken} size={188} />
        <p className="mt-3 font-mono text-[13px] font-bold text-signal-blue-900">
          No: {etbpkp.number}
        </p>
        <p className="mt-0.5 text-[12px] text-signal-inkSoft">
          {transaction.ownerName} • <span className="font-mono font-bold">{transaction.plate}</span>
        </p>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[12px]">
          <span className="font-semibold text-signal-ink">
            Masa berlaku sementara (14 hari)
          </span>
          <span className="font-mono font-bold text-signal-blue-900">
            {daysLeft} hari lagi
          </span>
        </div>
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-signal-line">
          <div
            className="h-full rounded-full bg-signal-gold-500 transition-all duration-300"
            style={{ width: `${percentLeft}%` }}
          />
        </div>
        <p className="text-[12px] text-signal-inkSoft">
          Berlaku sampai <span className="font-semibold text-signal-ink">{formattedDate}</span>
          {!isActive && " — Sudah dinonaktifkan karena TBPKP fisik tiba."}
        </p>
      </div>

      {transaction.delivery.slaBreached && (
        <div className="flex items-start gap-2 rounded-xl bg-signal-gold-100 p-3 text-[12px] text-signal-blue-900 border border-signal-gold-500">
          <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5 text-signal-blue-700" />
          <span>
            Pengiriman fisik sedang mengalami keterlambatan handover Samsat (&gt;24 jam), namun{" "}
            <strong>e-TBPKP Sementara ini tetap SAH dan AKTIF</strong> untuk pemeriksaan petugas.
          </span>
        </div>
      )}

      <div className="space-y-2 pt-1">
        <Button
          type="button"
          fullWidth
          variant="primary"
          onClick={onOpenOfficerMode}
          data-testid="open-officer-mode-btn"
          aria-label="Tunjukkan ke Petugas"
        >
          <Maximize2 className="h-4 w-4 inline mr-2" aria-hidden="true" />
          Tunjukkan ke Petugas
        </Button>

        <div className="grid grid-cols-2 gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => downloadEtbpkpPdf(transaction)}
            aria-label="Unduh PDF e-TBPKP"
          >
            <Download className="h-4 w-4 inline mr-1.5" aria-hidden="true" />
            Unduh PDF
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleCopy}
            aria-label="Salin Nomor e-TBPKP"
          >
            {copied ? (
              <Check className="h-4 w-4 inline mr-1.5 text-signal-success-600" />
            ) : (
              <Copy className="h-4 w-4 inline mr-1.5" />
            )}
            {copied ? "Tersalin" : "Salin Nomor"}
          </Button>
        </div>
      </div>
    </Card>
  );
}
