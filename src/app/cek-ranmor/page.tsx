"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AuthGuard } from "@/components/layout/AuthGuard";
import { VehicleLookupForm } from "@/components/vehicle/VehicleLookupForm";

export default function CekRanmorPage() {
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
            <h1 className="text-[22px] font-bold text-signal-ink">Cek Ranmor</h1>
            <p className="text-[12px] text-signal-inkSoft">
              Identitas kendaraan terisi otomatis dari data yang telah Anda input.
            </p>
          </div>
        </div>

        <VehicleLookupForm mode="ranmor" />
      </div>
    </AuthGuard>
  );
}
