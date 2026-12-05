"use client";

import Link from "next/link";
import { ArrowLeft, Clock, History } from "lucide-react";
import { AuthGuard } from "@/components/layout/AuthGuard";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { TransactionSwitcher } from "@/components/vehicle/TransactionSwitcher";
import { useAuth } from "@/hooks/useAuth";
import { useTransaction } from "@/hooks/useTransaction";

export default function RiwayatAktivitasPage() {
  const { user } = useAuth();
  const isStaff = Boolean(
    user && (user.role === "admin" || user.role === "samsat" || user.role === "cs")
  );
  const {
    transactions,
    transaction,
    selectedTxId,
    setSelectedTxId,
    loading,
  } = useTransaction(isStaff ? undefined : user?.uid);

  const historyList = transaction?.statusHistory
    ? [...transaction.statusHistory].reverse()
    : [];

  return (
    <AuthGuard>
      <div className="space-y-4">
        <div className="flex items-center gap-2.5">
          <Link
            href="/bayar"
            aria-label="Kembali ke halaman Bayar"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-signal-line bg-white text-signal-ink hover:bg-signal-blue-50"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="text-[20px] font-bold text-signal-ink">Riwayat Aktivitas</h1>
            <p className="text-[12px] text-signal-inkSoft">
              Catatan aktivitas transaksi, sinkronisasi pembayaran, &amp; status pengesahan.
            </p>
          </div>
        </div>

        <TransactionSwitcher
          transactions={transactions}
          selectedId={selectedTxId}
          onSelect={setSelectedTxId}
        />

        {loading ? (
          <div className="space-y-3">
            <div className="skeleton h-40 w-full rounded-card" />
            <div className="skeleton h-32 w-full rounded-card" />
          </div>
        ) : !transaction ? (
          <Card className="py-8 text-center space-y-3">
            <History className="h-10 w-10 mx-auto text-signal-blue-700" />
            <div>
              <h2 className="text-[15px] font-bold text-signal-ink">
                Belum Ada Riwayat Aktivitas
              </h2>
              <p className="mt-1 text-[12.5px] text-signal-inkSoft">
                Ajukan DS kendaraan Anda terlebih dahulu untuk melihat riwayat aktivitas di sini.
              </p>
            </div>
            <Link href="/pengajuan" className="inline-block">
              <Button size="sm" variant="primary">
                Ajukan DS &amp; Bayar
              </Button>
            </Link>
          </Card>
        ) : (
          <Card className="space-y-3">
            <div className="flex items-center justify-between gap-2 border-b border-signal-line pb-2">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-signal-blue-700" aria-hidden="true" />
                <h2 className="text-[14px] font-bold text-signal-ink">
                  Linimasa Status Pengajuan
                </h2>
              </div>
              <span className="font-mono text-[11px] font-bold text-signal-blue-700">
                {transaction.plate}
              </span>
            </div>

            {historyList.length === 0 ? (
              <p className="py-3 text-center text-[12px] text-signal-inkSoft">
                Belum ada catatan riwayat aktivitas.
              </p>
            ) : (
              <div className="space-y-2.5">
                {historyList.map((entry, idx) => (
                  <div
                    key={`${entry.status}-${entry.at}-${idx}`}
                    className="rounded-xl border border-signal-line bg-signal-bg/60 p-3 space-y-1"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-extrabold uppercase tracking-wide text-signal-blue-900">
                        {entry.status.replace(/_/g, " ")}
                      </span>
                      <span className="font-mono text-[10.5px] text-signal-inkSoft">
                        {new Date(entry.at).toLocaleString("id-ID", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                    <p className="text-[12px] text-signal-ink">{entry.label}</p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        )}
      </div>
    </AuthGuard>
  );
}
