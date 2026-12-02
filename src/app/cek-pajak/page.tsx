"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AuthGuard } from "@/components/layout/AuthGuard";
import { VehicleLookupForm } from "@/components/vehicle/VehicleLookupForm";

export default function CekPajakPage() {
  return (
    <AuthGuard>
      <div className="space-y-4">
        <div className="flex items-center gap-2.5">
          <Link
            href="/beranda"
            aria-label="Kembali ke Beranda"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-signal-line bg-white text-signal-ink hover:bg-signal-bg"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="text-[22px] font-bold text-signal-ink">Cek Pajak Kendaraan</h1>
            <p className="text-[12px] text-signal-inkSoft">
              NRKB, rangka, NIK, telepon &amp; email terisi otomatis dari profil Anda.
            </p>
          </div>
        </div>

        <VehicleLookupForm mode="pajak" />
      </div>
    </AuthGuard>
  );
}
