"use client";

import Link from "next/link";
import { ArrowLeft, FileText, ShieldCheck } from "lucide-react";
import { AuthGuard } from "@/components/layout/AuthGuard";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default function SyaratKetentuanPage() {
  return (
    <AuthGuard>
      <div className="space-y-4">
        <div className="flex items-center gap-2.5">
          <Link
            href="/profil"
            aria-label="Kembali ke Profil"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-signal-line bg-white text-signal-ink hover:bg-signal-bg"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="text-[20px] font-bold text-signal-ink">Syarat &amp; Ketentuan</h1>
            <p className="text-[12px] text-signal-inkSoft">
              Ketentuan Layanan SIGNAL+ Terbarukan
            </p>
          </div>
        </div>

        <Card className="space-y-3 text-[13px] text-signal-inkSoft leading-relaxed">
          <div className="flex items-center gap-2 text-signal-blue-900 font-bold text-[14px]">
            <FileText className="h-4 w-4 text-signal-blue-700" />
            <span>1. Pengisian Data Diri &amp; DS Kendaraan</span>
          </div>
          <p>
            Wajib pajak bertanggung jawab atas kebenaran data NIK, Nomor Polisi, 5 digit terakhir
            nomor rangka, dan alamat pengiriman TBPKP. Pengajuan DS diverifikasi terlebih dahulu
            oleh Petugas Samsat sebelum rincian tagihan resmi diterbitkan.
          </p>

          <div className="flex items-center gap-2 text-signal-blue-900 font-bold text-[14px] pt-2 border-t border-signal-line">
            <ShieldCheck className="h-4 w-4 text-signal-blue-700" />
            <span>2. Pembayaran &amp; Idempotency Anti Double Charge</span>
          </div>
          <p>
            Seluruh transaksi diproses melalui Midtrans Sandbox dengan Idempotency Key unik untuk
            mencegah tagihan ganda. Status pembayaran diperbarui secara otomatis dan dapat
            disinkronkan langsung melalui server SIGNAL+.
          </p>

          <div className="pt-2 border-t border-signal-line space-y-1">
            <p className="font-bold text-signal-blue-900 text-[14px]">
              3. Masa Berlaku e-TBPKP Sementara
            </p>
            <p>
              Setelah pembayaran berstatus LUNAS, sistem menerbitkan e-TBPKP Sementara bertanda
              tangan digital JWT HS256 yang berlaku selama 14 hari sebagai bukti sah sementara saat
              TBPKP fisik masih dalam proses cetak dan pengiriman. Saat TBPKP fisik diterima,
              e-TBPKP Sementara otomatis dinonaktifkan.
            </p>
          </div>

          <div className="pt-2 border-t border-signal-line space-y-1">
            <p className="font-bold text-signal-blue-900 text-[14px]">
              4. Perlindungan Data Pribadi (PII)
            </p>
            <p>
              NIK wajib pajak disimpan dalam format tersensor (masked) pada tampilan aplikasi dan
              hanya dapat diakses oleh pemilik akun serta Petugas Samsat yang berwenang.
            </p>
          </div>
        </Card>

        <Link href="/profil" className="block">
          <Button variant="secondary" fullWidth size="sm">
            Kembali ke Profil &amp; Pengaturan
          </Button>
        </Link>
      </div>
    </AuthGuard>
  );
}
