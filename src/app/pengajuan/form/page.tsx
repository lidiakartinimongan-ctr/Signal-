"use client";

import { Suspense } from "react";
import { AuthGuard } from "@/components/layout/AuthGuard";
import { PengajuanFormContent } from "@/components/vehicle/PengajuanFormContent";

export default function PengajuanFormPage() {
  return (
    <AuthGuard>
      <Suspense fallback={<div className="skeleton h-64 w-full rounded-card" />}>
        <PengajuanFormContent />
      </Suspense>
    </AuthGuard>
  );
}
