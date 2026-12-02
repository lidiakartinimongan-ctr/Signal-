"use client";

import { useState } from "react";
import { QrCode, ScanLine, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { QrDisplay } from "@/components/etbpkp/QrDisplay";
import { VerifyResult, type VerifyResponseData } from "@/components/etbpkp/VerifyResult";
import { getDaysRemaining } from "@/lib/etbpkp/qr";
import { useAppStore } from "@/store/appStore";
import type { Transaction } from "@/types/transaction";

export function OfficerMode({
  transaction,
  open,
  onClose,
}: {
  transaction: Transaction;
  open: boolean;
  onClose: () => void;
}) {
  const [scanning, setScanning] = useState(false);
  const [verifyData, setVerifyData] = useState<VerifyResponseData | null>(null);
  const showToast = useAppStore((s) => s.showToast);

  if (!open || !transaction.eTbpkp) return null;

  const { daysLeft, formattedDate } = getDaysRemaining(transaction.eTbpkp.expiresAt);

  const handleVerifyScan = async () => {
    if (!transaction.eTbpkp) return;
    setScanning(true);
    try {
      const res = await fetch("/api/verify-tbpkp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ qrToken: transaction.eTbpkp.qrToken }),
      });
      const data = (await res.json()) as VerifyResponseData;
      setVerifyData(data);
      if (data.valid) {
        showToast("success", "VERIFIKASI BERHASIL: LUNAS, Berlaku 14 hari");
      } else {
        showToast("error", "GAGAL: QR tidak valid / kadaluarsa");
      }
    } catch {
      setVerifyData({
        valid: false,
        reason: "Gagal menghubungi server verifikasi.",
      });
    } finally {
      setScanning(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Mode Petugas — Verifikasi e-TBPKP"
      data-testid="officer-mode-modal"
    >
      <div className="w-full max-w-[400px] max-h-[92vh] overflow-y-auto rounded-card bg-white p-5 shadow-modal space-y-4">
        <div className="flex items-center justify-between border-b border-signal-line pb-3">
          <div className="flex items-center gap-2">
            <QrCode className="h-5 w-5 text-signal-blue-700" />
            <div>
              <h2 className="text-[16px] font-extrabold text-signal-ink">Mode Petugas</h2>
              <p className="text-[11px] text-signal-inkSoft">
                Tunjukkan QR ini saat pemeriksaan petugas lapangan
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Mode Petugas"
            className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-signal-ink hover:bg-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-col items-center">
          <QrDisplay qrToken={transaction.eTbpkp.qrToken} size={240} />
          <div className="mt-3 text-center">
            <span className="plate text-[18px]">{transaction.plate}</span>
            <p className="mt-2 text-[14px] font-bold text-signal-ink">
              {transaction.ownerName}
            </p>
            <p className="text-[12px] text-signal-success-600 font-bold">
              STATUS: LUNAS • Berlaku {daysLeft} hari lagi (s/d {formattedDate})
            </p>
          </div>
        </div>

        {verifyData && (
          <VerifyResult
            result={verifyData}
            verifyUrl={`/verify/${encodeURIComponent(transaction.eTbpkp.qrToken)}`}
          />
        )}

        <div className="space-y-2 pt-1">
          <Button
            type="button"
            variant="gold"
            fullWidth
            loading={scanning}
            onClick={handleVerifyScan}
            data-testid="verify-officer-qr-btn"
          >
            <ScanLine className="h-4 w-4 inline mr-2" />
            Verifikasi QR Petugas
          </Button>
          <Button type="button" variant="secondary" fullWidth onClick={onClose}>
            Tutup
          </Button>
        </div>
      </div>
    </div>
  );
}
