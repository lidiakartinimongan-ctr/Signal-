"use client";

import { AlertCircle, CheckCircle2, ExternalLink } from "lucide-react";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";

export interface VerifyResponseData {
  valid: boolean;
  plate?: string;
  ownerName?: string;
  etbpkpNumber?: string;
  status?: string;
  issuedAt?: string;
  expiresAt?: string;
  reason?: string;
}

export function VerifyResult({
  result,
  verifyUrl,
}: {
  result: VerifyResponseData;
  verifyUrl?: string;
}) {
  if (result.valid) {
    return (
      <Card
        className="border-2 border-signal-success-600 bg-signal-success-100/70 space-y-3"
        data-testid="verify-result-valid"
      >
        <div className="flex items-start gap-3">
          <CheckCircle2 className="h-8 w-8 shrink-0 text-signal-success-600" aria-hidden="true" />
          <div>
            <StatusBadge variant="VERIFIKASI_BERHASIL" />
            <h3 className="mt-1.5 text-[16px] font-extrabold text-signal-success-600">
              VERIFIKASI BERHASIL: LUNAS, Berlaku 14 hari
            </h3>
            <p className="text-[12px] text-signal-inkSoft mt-0.5">
              Signature JWT terverifikasi oleh server SIGNAL+.
            </p>
          </div>
        </div>

        <div className="rounded-xl bg-white p-3 text-[13px] space-y-1 border border-emerald-200">
          <div className="flex justify-between">
            <span className="text-signal-inkSoft">Plat Nomor</span>
            <span className="font-mono font-bold text-signal-ink">{result.plate}</span>
          </div>
          {result.ownerName && (
            <div className="flex justify-between">
              <span className="text-signal-inkSoft">Wajib Pajak</span>
              <span className="font-semibold text-signal-ink">{result.ownerName}</span>
            </div>
          )}
          {result.etbpkpNumber && (
            <div className="flex justify-between">
              <span className="text-signal-inkSoft">No. e-TBPKP</span>
              <span className="font-mono font-bold text-signal-blue-700">
                {result.etbpkpNumber}
              </span>
            </div>
          )}
          {result.expiresAt && (
            <div className="flex justify-between">
              <span className="text-signal-inkSoft">Berlaku s/d</span>
              <span className="font-semibold text-signal-ink">
                {new Date(result.expiresAt).toLocaleDateString("id-ID", {
                  day: "2-digit",
                  month: "short",
                  year: "numeric",
                })}
              </span>
            </div>
          )}
        </div>

        {verifyUrl && (
          <Link
            href={verifyUrl}
            className="inline-flex items-center gap-1 text-[12px] font-semibold text-signal-blue-700 hover:underline"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Buka halaman publik verifikasi QR
          </Link>
        )}
      </Card>
    );
  }

  return (
    <Card
      className="border-2 border-signal-danger-600 bg-signal-danger-100/80 space-y-2"
      data-testid="verify-result-invalid"
    >
      <div className="flex items-start gap-3">
        <AlertCircle className="h-8 w-8 shrink-0 text-signal-danger-600" aria-hidden="true" />
        <div>
          <StatusBadge variant="GAGAL" />
          <h3 className="mt-1.5 text-[16px] font-extrabold text-signal-danger-600">
            GAGAL: QR tidak valid / kadaluarsa
          </h3>
          <p className="text-[13px] text-signal-ink mt-1">
            {result.reason || "Token QR ditolak atau telah dimodifikasi."}
          </p>
        </div>
      </div>
    </Card>
  );
}
