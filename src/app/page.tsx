"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { useAuth } from "@/hooks/useAuth";

export default function RootPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (user) {
      router.replace("/beranda");
    } else {
      router.replace("/login");
    }
  }, [user, loading, router]);

  return (
    <div className="phone-frame flex items-center justify-center p-6">
      <div className="w-full space-y-4">
        <div className="flex justify-center">
          <BrandLogo size="lg" />
        </div>
        <div className="skeleton h-6 w-44 mx-auto rounded-lg" />
        <div className="skeleton h-28 w-full rounded-card" />
        <p className="text-center text-[13px] text-signal-inkSoft">
          Menyiapkan SIGNAL+...
        </p>
      </div>
    </div>
  );
}
