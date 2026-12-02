"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { PhoneFrame } from "@/components/layout/PhoneFrame";

export function AuthGuard({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/login");
    }
  }, [user, loading, router]);

  if (loading || !user) {
    return (
      <PhoneFrame>
        <div className="space-y-4">
          <div className="skeleton h-8 w-48 rounded-lg" />
          <div className="skeleton h-40 w-full rounded-card" />
          <div className="skeleton h-28 w-full rounded-card" />
          <p className="text-center text-[13px] text-signal-inkSoft">
            Memuat data Wajib Pajak...
          </p>
        </div>
      </PhoneFrame>
    );
  }

  return <PhoneFrame>{children}</PhoneFrame>;
}
