"use client";

import { QRCodeSVG } from "qrcode.react";
import { buildVerifyUrl } from "@/lib/etbpkp/qr";

export function QrDisplay({
  qrToken,
  size = 192,
}: {
  qrToken: string;
  size?: number;
}) {
  const verifyUrl = buildVerifyUrl(qrToken);
  const safeSize = Math.max(180, size);

  return (
    <div
      className="inline-flex items-center justify-center rounded-qr border border-signal-line bg-white p-3 shadow-card"
      aria-label="Kode QR Verifikasi e-TBPKP Sementara"
      data-testid="etbpkp-qr-container"
    >
      <QRCodeSVG
        value={verifyUrl}
        size={safeSize}
        level="M"
        bgColor="#FFFFFF"
        fgColor="#0F172A"
      />
    </div>
  );
}
