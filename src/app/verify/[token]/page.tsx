"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { VerifyResult, type VerifyResponseData } from "@/components/etbpkp/VerifyResult";

export default function VerifyTokenPage() {
  const params = useParams<{ token: string }>();
  const rawToken = decodeURIComponent(params?.token || "");
  const [loading, setLoading] = useState(true);
  const [result, setResult] = useState<VerifyResponseData | null>(null);

  useEffect(() => {
    let active = true;
    const verify = async () => {
      setLoading(true);
      try {
        const res = await fetch("/api/verify-tbpkp", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ qrToken: rawToken }),
        });
        const data = (await res.json()) as VerifyResponseData;
        if (active) setResult(data);
      } catch {
        if (active) {
          setResult({
            valid: false,
            reason: "Gagal menghubungi server verifikasi.",
          });
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    if (rawToken) void verify();
    return () => {
      active = false;
    };
  }, [rawToken]);

  return (
    <div className="min-h-screen w-full md:py-2">
      <div className="phone-frame">
        <header className="bg-signal-blue-700 text-white px-4 py-4 border-b-[3px] border-signal-gold-500 flex items-center gap-3">
          <BrandLogo size="xs" />
          <div className="min-w-0 flex-1">
            <h1 className="text-[18px] font-extrabold truncate">Verifikasi e-TBPKP SIGNAL+</h1>
            <p className="text-[11px] text-blue-100">
              Portal Pemeriksaan Petugas Lapangan (JWT HS256)
            </p>
          </div>
          <ShieldCheck className="h-5 w-5 text-signal-gold-500 shrink-0" />
        </header>

        <main className="flex-1 overflow-y-auto px-4 py-5 space-y-4">
          {loading || !result ? (
            <Card className="space-y-3">
              <div className="skeleton h-6 w-48 rounded" />
              <div className="skeleton h-28 w-full rounded-xl" />
              <p className="text-center text-[13px] text-signal-inkSoft">
                Memverifikasi signature JWT e-TBPKP...
              </p>
            </Card>
          ) : (
            <VerifyResult result={result} />
          )}

          <Link href="/etbpkp" className="block">
            <Button variant="secondary" fullWidth>
              <ArrowLeft className="h-4 w-4 inline mr-2" />
              Kembali ke SIGNAL+
            </Button>
          </Link>
        </main>
      </div>
    </div>
  );
}
