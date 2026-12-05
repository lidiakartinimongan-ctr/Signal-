"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  ClipboardEdit,
  MessageSquareMore,
  PackageCheck,
  Send,
} from "lucide-react";
import { AuthGuard } from "@/components/layout/AuthGuard";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TransactionSwitcher } from "@/components/vehicle/TransactionSwitcher";
import { TrackingTimeline } from "@/components/tracking/TrackingTimeline";
import { MiniMap } from "@/components/tracking/MiniMap";
import { useAuth } from "@/hooks/useAuth";
import { useTransaction } from "@/hooks/useTransaction";
import { getAuthToken } from "@/lib/firebase/auth";
import {
  notifyLocalChatUpdate,
  notifyLocalTransactionUpdate,
} from "@/lib/firebase/firestore";
import { getDeliveryOptionMeta } from "@/lib/constants";
import { getDeliveryVerificationReminderState } from "@/lib/utils/deliveryReminder";
import { useAppStore } from "@/store/appStore";

export default function LacakPage() {
  const { user } = useAuth();
  const {
    transactions,
    transaction,
    selectedTxId,
    setSelectedTxId,
    loading,
  } = useTransaction(user?.uid);
  const showToast = useAppStore((s) => s.showToast);
  const addNotification = useAppStore((s) => s.addNotification);
  const [busy, setBusy] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportNote, setReportNote] = useState("");

  const handleConfirmReceived = async () => {
    if (!transaction) return;
    setBusy(true);
    try {
      const token = await getAuthToken();
      const res = await fetch(
        `/api/transactions/${encodeURIComponent(transaction.id)}/confirm-delivery`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ action: "CONFIRM_RECEIVED" }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal mengonfirmasi penerimaan");

      setReportOpen(false);
      notifyLocalTransactionUpdate(user?.uid);
      addNotification(
        "TBPKP Fisik Diterima",
        `Pengesahan ${transaction.plate} selesai. e-TBPKP Sementara dinonaktifkan.`
      );
      showToast(
        "success",
        "Terima kasih! Penerimaan TBPKP fisik tercatat & e-TBPKP Sementara dinonaktifkan."
      );
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Gagal konfirmasi.");
    } finally {
      setBusy(false);
    }
  };

  const handleReportNotReceived = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transaction) return;
    setBusy(true);
    try {
      const token = await getAuthToken();
      const res = await fetch(
        `/api/transactions/${encodeURIComponent(transaction.id)}/confirm-delivery`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            action: "NOT_RECEIVED",
            note: reportNote.trim() || undefined,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal mengirim laporan ke petugas");

      setReportOpen(false);
      setReportNote("");
      notifyLocalTransactionUpdate(user?.uid);
      notifyLocalChatUpdate();
      addNotification(
        "Laporan TBPKP Belum Sampai Terkirim",
        `Petugas Samsat telah diberitahu bahwa TBPKP ${transaction.plate} belum diterima. e-TBPKP Sementara aktif kembali.`
      );
      showToast(
        "info",
        "Laporan terkirim ke Petugas Samsat & CS! e-TBPKP Sementara Anda diaktifkan kembali."
      );
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Gagal mengirim laporan.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthGuard>
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h1 className="text-[22px] font-bold text-signal-ink">Lacak TBPKP Fisik</h1>
            <p className="text-[13px] text-signal-inkSoft">
              Pantau progres pencetakan &amp; pengiriman resmi dari Admin Samsat.
            </p>
          </div>
          {transaction && (
            <StatusBadge
              variant={
                transaction.delivery.status === "TIBA"
                  ? "LUNAS"
                  : transaction.delivery.status === "DALAM_PERJALANAN"
                  ? "DALAM_PERJALANAN"
                  : "DIPROSES"
              }
              customLabel={transaction.delivery.status.replace(/_/g, " ")}
            />
          )}
        </div>

        <TransactionSwitcher
          transactions={transactions}
          selectedId={selectedTxId}
          onSelect={setSelectedTxId}
        />

        {loading ? (
          <div className="space-y-3">
            <div className="skeleton h-44 w-full rounded-card" />
            <div className="skeleton h-64 w-full rounded-card" />
          </div>
        ) : !transaction ? (
          <Card className="py-8 text-center space-y-3">
            <ClipboardEdit className="h-11 w-11 mx-auto text-signal-inkFaint" />
            <div>
              <h2 className="text-[16px] font-bold text-signal-ink">
                Belum Ada Pengiriman Aktif
              </h2>
              <p className="mt-1 text-[13px] text-signal-inkSoft">
                Ajukan data kendaraan (DS) terlebih dahulu untuk memulai pengesahan STNK.
              </p>
            </div>
            <Link href="/pengajuan" className="block">
              <Button fullWidth variant="primary">
                Isi Data &amp; DS Sekarang
              </Button>
            </Link>
          </Card>
        ) : (
          <>
            <Card className="space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <PackageCheck className="h-5 w-5 text-signal-blue-700" aria-hidden="true" />
                  <span className="text-[14px] font-bold text-signal-ink">
                    {transaction.delivery.courier} (
                    {getDeliveryOptionMeta(transaction.delivery.option).shortLabel})
                  </span>
                </div>
                {transaction.payment.status !== "LUNAS" && (
                  <Link
                    href="/bayar"
                    className="inline-flex items-center gap-1 text-[12px] font-semibold text-signal-blue-700 hover:underline"
                  >
                    <ArrowLeftRight className="h-3.5 w-3.5" />
                    Ganti Kurir
                  </Link>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 rounded-xl bg-signal-bg p-2.5 text-[12px]">
                <div>
                  <p className="text-signal-inkFaint">No. Resi Resmi</p>
                  <p className="font-mono font-bold text-signal-ink truncate">
                    {transaction.delivery.resi || "Menunggu cetak & resi"}
                  </p>
                </div>
                <div>
                  <p className="text-signal-inkFaint">Estimasi Tiba</p>
                  <p className="font-semibold text-signal-ink">
                    {new Date(transaction.delivery.estimatedArrival).toLocaleDateString("id-ID", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    })}
                  </p>
                </div>
              </div>

              {transaction.delivery.courierNote && (
                <p className="text-[12px] text-signal-inkSoft bg-signal-blue-50 rounded-lg px-2.5 py-1.5">
                  Catatan Petugas/Kurir: <strong>{transaction.delivery.courierNote}</strong>
                </p>
              )}
            </Card>

            <MiniMap transaction={transaction} />

            {/* Verifikasi & Konfirmasi Penerimaan TBPKP oleh Pengguna */}
            {transaction.payment.status === "LUNAS" && (
              <>
                {transaction.delivery.confirmedByUserAt &&
                transaction.delivery.userReportStatus !== "NOT_RECEIVED" ? (
                  <Card className="bg-signal-success-100/70 border-2 border-signal-success-600 space-y-1.5">
                    <div className="flex items-start gap-2.5">
                      <CheckCircle2 className="h-5 w-5 text-signal-success-600 shrink-0 mt-0.5" />
                      <div className="text-[13px] text-signal-ink">
                        <p className="font-bold text-signal-success-600">
                          Terverifikasi Pengguna • TBPKP Fisik Sudah Diterima
                        </p>
                        <p className="mt-0.5 text-[12px] text-signal-inkSoft">
                          Dikonfirmasi pada{" "}
                          {new Date(transaction.delivery.confirmedByUserAt).toLocaleString("id-ID", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                          . e-TBPKP Sementara otomatis dinonaktifkan.
                        </p>
                      </div>
                    </div>
                  </Card>
                ) : transaction.delivery.userReportStatus === "NOT_RECEIVED" ? (
                  <Card className="border-2 border-signal-danger-600 bg-signal-danger-100/70 space-y-3">
                    <div className="flex items-start gap-2.5">
                      <AlertTriangle className="h-5 w-5 text-signal-danger-600 shrink-0 mt-0.5" />
                      <div className="text-[13px] text-signal-ink">
                        <p className="font-bold text-signal-danger-600">
                          Laporan Terkirim ke Petugas: TBPKP Belum Sampai
                        </p>
                        <p className="mt-1 text-[12px] text-signal-inkSoft">
                          {transaction.delivery.userReportNote ||
                            "Anda melaporkan TBPKP belum sampai di tangan Anda."}
                        </p>
                        <p className="mt-1 text-[12px] font-semibold text-signal-blue-900">
                          e-TBPKP Sementara diaktifkan kembali agar tetap sah digunakan sambil
                          menunggu tindak lanjut petugas.
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-2">
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        fullWidth
                        loading={busy}
                        onClick={() => void handleConfirmReceived()}
                      >
                        <CheckCircle2 className="h-4 w-4 inline mr-1.5" />
                        Paket Sudah Tiba? Konfirmasi Diterima Sekarang
                      </Button>
                    </div>
                  </Card>
                ) : (
                  <Card
                    className={
                      transaction.delivery.status === "TIBA"
                        ? "border-2 border-amber-400 bg-amber-50/70 space-y-3"
                        : "space-y-3"
                    }
                  >
                    <div className="flex items-start gap-2.5">
                      {transaction.delivery.status === "TIBA" ? (
                        <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                      ) : (
                        <PackageCheck className="h-5 w-5 text-signal-blue-700 shrink-0 mt-0.5" />
                      )}
                      <div>
                        <p className="text-[14px] font-bold text-signal-ink">
                          {transaction.delivery.status === "TIBA"
                            ? "Verifikasi Penerimaan: Apakah TBPKP Sudah Tiba?"
                            : "Konfirmasi Penerimaan TBPKP oleh Pengguna"}
                        </p>
                        <p className="mt-0.5 text-[12px] text-signal-inkSoft leading-relaxed">
                          {transaction.delivery.status === "TIBA"
                            ? "Status di sistem tercatat sudah Tiba di Rumah. Mohon konfirmasi jika paket fisik sudah di tangan Anda, atau beritahu petugas bila paket belum sampai."
                            : "Jika TBPKP fisik sudah tiba di tangan Anda, klik konfirmasi diterima. Jika status tiba namun paket belum sampai, laporkan ke petugas."}
                        </p>
                        {(() => {
                          const reminder = getDeliveryVerificationReminderState(transaction);
                          if (!reminder.overdue) return null;
                          return (
                            <p className="mt-1.5 rounded-lg bg-amber-100/90 border border-amber-300 px-2.5 py-1.5 text-[11.5px] font-bold text-amber-900">
                              Pengingat: Sudah lebih dari{" "}
                              {Math.max(12, Math.floor(reminder.hoursElapsed))} jam sejak Admin
                              memperbarui status Tiba di Rumah. Segera lakukan konfirmasi.
                            </p>
                          );
                        })()}
                      </div>
                    </div>

                    <div className="space-y-2">
                      {(transaction.delivery.status === "TIBA" ||
                        transaction.delivery.status === "DISERAHKAN_KURIR" ||
                        transaction.delivery.status === "DALAM_PERJALANAN" ||
                        transaction.delivery.option === "AMBIL_SAMSAT") && (
                        <Button
                          type="button"
                          variant="primary"
                          fullWidth
                          size="sm"
                          loading={busy}
                          onClick={() => void handleConfirmReceived()}
                        >
                          <CheckCircle2 className="h-4 w-4 inline mr-1.5" />
                          Ya, TBPKP Sudah Diterima di Rumah
                        </Button>
                      )}

                      <Button
                        type="button"
                        variant="secondary"
                        fullWidth
                        size="sm"
                        disabled={busy}
                        onClick={() => setReportOpen((v) => !v)}
                        className="border-red-300 text-signal-danger-600 hover:bg-signal-danger-100/60"
                      >
                        <AlertTriangle className="h-4 w-4 inline mr-1.5" />
                        TBPKP Belum Sampai di Tangan Saya
                      </Button>
                    </div>

                    {reportOpen && (
                      <form
                        onSubmit={(e) => void handleReportNotReceived(e)}
                        className="rounded-xl border border-red-200 bg-white p-3 space-y-2.5"
                      >
                        <label className="block text-[12px] font-bold text-signal-ink">
                          Keterangan untuk Petugas Samsat / CS:
                        </label>
                        <textarea
                          rows={2}
                          value={reportNote}
                          onChange={(e) => setReportNote(e.target.value)}
                          placeholder="Contoh: Di aplikasi status sudah Tiba di Rumah, namun dokumen TBPKP fisik belum saya terima di alamat."
                          className="w-full rounded-input border border-signal-line p-2.5 text-[12.5px] focus:border-signal-danger-600 focus:outline-none"
                        />
                        <div className="flex gap-2">
                          <Button
                            type="submit"
                            size="sm"
                            fullWidth
                            loading={busy}
                            className="bg-signal-danger-600 hover:bg-red-700 text-white"
                          >
                            <Send className="h-3.5 w-3.5 inline mr-1.5" />
                            Kirim Laporan ke Petugas
                          </Button>
                        </div>
                      </form>
                    )}
                  </Card>
                )}
              </>
            )}

            <TrackingTimeline transaction={transaction} />

            <Link href="/bantuan" className="block">
              <Button variant="secondary" fullWidth size="sm">
                <MessageSquareMore className="h-4 w-4 inline mr-1.5" />
                Tanyakan Pengiriman ke Admin CS
              </Button>
            </Link>
          </>
        )}
      </div>
    </AuthGuard>
  );
}
