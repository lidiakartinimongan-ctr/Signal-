"use client";

import { useState } from "react";
import Link from "next/link";
import { ClipboardEdit, CreditCard, FileBadge2 } from "lucide-react";
import { AuthGuard } from "@/components/layout/AuthGuard";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { TransactionSwitcher } from "@/components/vehicle/TransactionSwitcher";
import { EtbpkpCard } from "@/components/etbpkp/EtbpkpCard";
import { OfficerMode } from "@/components/etbpkp/OfficerMode";
import { useAuth } from "@/hooks/useAuth";
import { useTransaction } from "@/hooks/useTransaction";

export default function EtbpkpPage() {
  const { user } = useAuth();
  const {
    transactions,
    transaction,
    selectedTxId,
    setSelectedTxId,
    loading,
  } = useTransaction(user?.uid);
  const [officerOpen, setOfficerOpen] = useState(false);

  return (
    <AuthGuard>
      <div className="space-y-4">
        <div>
          <h1 className="text-[22px] font-bold text-signal-ink">e-TBPKP Sementara</h1>
          <p className="text-[13px] text-signal-inkSoft">
            SAH UNTUK RAZIA &amp; URUSAN MENDADAK — Berlaku 14 hari setelah pembayaran lunas
          </p>
        </div>

        <TransactionSwitcher
          transactions={transactions}
          selectedId={selectedTxId}
          onSelect={setSelectedTxId}
        />

        {loading ? (
          <Card className="space-y-3">
            <div className="skeleton h-6 w-44 rounded" />
            <div className="skeleton h-52 w-52 mx-auto rounded-card" />
            <div className="skeleton h-12 w-full rounded-button" />
          </Card>
        ) : !transaction ? (
          <Card className="py-8 text-center space-y-3">
            <ClipboardEdit className="h-12 w-12 mx-auto text-signal-inkFaint" aria-hidden="true" />
            <div>
              <h2 className="text-[16px] font-bold text-signal-ink">
                Belum Ada Pengajuan Kendaraan
              </h2>
              <p className="mt-1 text-[13px] text-signal-inkSoft">
                Lengkapi pengisian Data Diri &amp; Kendaraan (DS) terlebih dahulu.
              </p>
            </div>
            <Link href="/pengajuan" className="block pt-1">
              <Button fullWidth variant="primary">
                Isi Data &amp; DS Sekarang
              </Button>
            </Link>
          </Card>
        ) : !transaction.eTbpkp || transaction.payment.status !== "LUNAS" ? (
          <Card className="py-8 text-center space-y-3" data-testid="etbpkp-empty-state">
            <FileBadge2 className="h-12 w-12 mx-auto text-signal-inkFaint" aria-hidden="true" />
            <div>
              <h2 className="text-[16px] font-bold text-signal-ink">
                e-TBPKP Sementara Belum Terbit
              </h2>
              <p className="mt-1 text-[13px] text-signal-inkSoft">
                Setelah pengajuan DS diverifikasi Admin dan pembayaran Midtrans berstatus LUNAS, QR
                JWT berlaku 14 hari akan terbit otomatis.
              </p>
            </div>
            <Link href="/bayar" className="block pt-1">
              <Button fullWidth variant="primary">
                <CreditCard className="h-4 w-4 inline mr-2" />
                Lanjut ke Halaman Bayar
              </Button>
            </Link>
          </Card>
        ) : (
          <>
            <EtbpkpCard
              transaction={transaction}
              onOpenOfficerMode={() => setOfficerOpen(true)}
            />
            <OfficerMode
              transaction={transaction}
              open={officerOpen}
              onClose={() => setOfficerOpen(false)}
            />
          </>
        )}
      </div>
    </AuthGuard>
  );
}
