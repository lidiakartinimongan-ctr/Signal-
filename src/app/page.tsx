"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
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
        <div className="h-14 w-14 mx-auto rounded-card bg-signal-blue-700 text-white flex items-center justify-center text-2xl font-extrabold shadow-card">
          S+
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
