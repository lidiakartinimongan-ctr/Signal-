"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Script from "next/script";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardEdit,
  Clock,
  Copy,
  ExternalLink,
  FileBadge2,
  QrCode,
  RefreshCw,
  ShieldAlert,
  Wallet,
} from "lucide-react";
import { AuthGuard } from "@/components/layout/AuthGuard";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TransactionSwitcher } from "@/components/vehicle/TransactionSwitcher";
import { PaymentMethodGrid } from "@/components/payment/PaymentMethodGrid";
import { DeliveryOptionCard } from "@/components/payment/DeliveryOptionCard";
import { BillSummary } from "@/components/payment/BillSummary";
import { PayButton } from "@/components/payment/PayButton";
import { WebhookLogPanel } from "@/components/payment/WebhookLogPanel";
import { useAuth } from "@/hooks/useAuth";
import { useTransaction } from "@/hooks/useTransaction";
import { calculateBillServer, PAYMENT_METHODS } from "@/lib/constants";
import { getAuthToken } from "@/lib/firebase/auth";
import { notifyLocalTransactionUpdate } from "@/lib/firebase/firestore";
import { formatRupiah } from "@/lib/utils/formatRupiah";
import { useAppStore } from "@/store/appStore";
import type { DeliveryOption, PaymentMethod } from "@/types/transaction";

declare global {
  interface Window {
    snap?: {
      pay: (
        token: string,
        callbacks?: {
          onSuccess?: () => void;
          onPending?: () => void;
          onError?: () => void;
          onClose?: () => void;
        }
      ) => void;
    };
  }
}

export default function BayarPage() {
  const { user } = useAuth();
  const isStaff = Boolean(
    user && (user.role === "admin" || user.role === "samsat" || user.role === "cs")
  );
  const {
    transactions,
    transaction,
    selectedTxId,
    setSelectedTxId,
    logs,
    loading,
  } = useTransaction(isStaff ? undefined : user?.uid);
  const showToast = useAppStore((s) => s.showToast);
  const addNotification = useAppStore((s) => s.addNotification);

  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod>("DANA");
  const [selectedDelivery, setSelectedDelivery] = useState<DeliveryOption>("SKH");
  const [paying, setPaying] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [duplicateAlert, setDuplicateAlert] = useState<string | null>(null);
  const autoSyncedFinishRef = useRef(false);

  useEffect(() => {
    if (transaction) {
      setSelectedMethod(transaction.payment.method);
      setSelectedDelivery(transaction.delivery.option);
    }
  }, [transaction?.id, transaction?.payment.method, transaction?.delivery.option, transaction]);

  const syncMidtransStatus = useCallback(
    async (txId: string, silent = false) => {
      setSyncing(true);
      try {
        const token = await getAuthToken();
        const res = await fetch("/api/payment/sync-status", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ transactionId: txId }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Gagal sinkronisasi status Midtrans");

        notifyLocalTransactionUpdate(user?.uid);
        if (data.synced) {
          addNotification(
            "Pembayaran LUNAS",
            `Pembayaran ${transaction?.plate || ""} terkonfirmasi Midtrans & e-TBPKP terbit.`
          );
          showToast(
            "success",
            "Pembayaran LUNAS terkonfirmasi Midtrans! e-TBPKP Sementara sudah terbit."
          );
        } else if (!silent) {
          showToast(
            data.midtransStatus === "NOT_STARTED" ? "warning" : "info",
            data.message || `Status di Midtrans saat ini: ${data.midtransStatus || "PENDING"}.`
          );
        }
      } catch (err) {
        if (!silent) {
          showToast("error", err instanceof Error ? err.message : "Gagal memeriksa status.");
        }
      } finally {
        setSyncing(false);
      }
    },
    [user?.uid, transaction?.plate, addNotification, showToast]
  );

  // Sinkronkan otomatis saat kembali dari redirect Midtrans Finish URL
  useEffect(() => {
    if (typeof window === "undefined" || isStaff || !user?.uid || autoSyncedFinishRef.current) {
      return;
    }
    const params = new URLSearchParams(window.location.search);
    if (params.get("midtrans_finish") === "1") {
      const returnedTxId = params.get("txId") || transaction?.id;
      if (!returnedTxId) return;
      autoSyncedFinishRef.current = true;
      setSelectedTxId(returnedTxId);
      void syncMidtransStatus(returnedTxId, false);
      window.history.replaceState({}, "", "/bayar");
    }
  }, [isStaff, user?.uid, transaction?.id, setSelectedTxId, syncMidtransStatus]);

  const handleSelectDelivery = async (option: DeliveryOption) => {
    setSelectedDelivery(option);
    if (!transaction || transaction.payment.status === "LUNAS") return;
    try {
      const token = await getAuthToken();
      await fetch(`/api/transactions/${encodeURIComponent(transaction.id)}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ deliveryOption: option }),
      });
      notifyLocalTransactionUpdate(user?.uid);
    } catch {
      // keep UI optimistic
    }
  };

  const handlePay = async () => {
    if (!transaction || paying) return;
    setPaying(true);
    setDuplicateAlert(null);
    setStatusMessage("Membuat token pembayaran Midtrans Snap...");

    try {
      const token = await getAuthToken();
      const res = await fetch("/api/createTransaction", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          transactionId: transaction.id,
          paymentMethod: selectedMethod,
          deliveryOption: selectedDelivery,
          idempotencyKey: transaction.payment.idempotencyKey,
        }),
      });

      const data = await res.json();

      if (res.status === 409) {
        const msg =
          data.message ||
          "DUPLIKAT DITOLAK — Idempotency Key sudah diproses, tidak ada double charge.";
        setDuplicateAlert(msg);
        setStatusMessage(null);
        showToast("error", msg);
        notifyLocalTransactionUpdate(user?.uid);
        return;
      }

      if (!res.ok) {
        throw new Error(data.error || "Gagal memproses pembayaran");
      }

      if (data.provider === "midtrans" && data.snapToken) {
        if (window.snap) {
          setStatusMessage("Selesaikan pembayaran pada jendela Midtrans Snap...");
          window.snap.pay(data.snapToken, {
            onSuccess: () => {
              setStatusMessage("Menyinkronkan status settlement Midtrans...");
              void syncMidtransStatus(transaction.id);
              setStatusMessage(null);
            },
            onPending: () => {
              showToast(
                "info",
                "Pembayaran dibuat (Pending). Setelah selesai bayar, klik Cek Status Midtrans."
              );
              void syncMidtransStatus(transaction.id, true);
              setStatusMessage(null);
            },
            onError: () => {
              showToast("error", "Pembayaran gagal atau dibatalkan di Midtrans.");
              setStatusMessage(null);
            },
            onClose: () => {
              void syncMidtransStatus(transaction.id, true);
              setStatusMessage(null);
            },
          });
        } else if (data.redirectUrl) {
          window.open(data.redirectUrl, "_blank", "noopener,noreferrer");
          showToast(
            "info",
            "Jendela Midtrans dibuka di tab baru. Setelah bayar, klik Cek Status Midtrans."
          );
          setStatusMessage(null);
        } else {
          throw new Error("Midtrans Snap.js belum siap. Coba muat ulang halaman.");
        }
      } else if (data.signedMockWebhook) {
        setStatusMessage("Memverifikasi transaksi...");
        const whRes = await fetch("/api/webhook/midtrans", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data.signedMockWebhook),
        });
        if (whRes.ok) {
          notifyLocalTransactionUpdate(user?.uid);
          addNotification("Pembayaran LUNAS", `Metode ${selectedMethod} terkonfirmasi.`);
          showToast("success", "Pembayaran Berhasil! e-TBPKP Sementara sudah terbit.");
        }
        setStatusMessage(null);
      }
    } catch (err) {
      setStatusMessage(null);
      showToast("error", err instanceof Error ? err.message : "Gagal memproses pembayaran.");
    } finally {
      setPaying(false);
    }
  };

  const clientKey = process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY;
  const activeMethodMeta = PAYMENT_METHODS.find((m) => m.id === selectedMethod);
  const isLunas = transaction?.payment.status === "LUNAS";
  const isReadyToPay = transaction?.submissionStatus === "SIAP_BAYAR";
  const needsRevision = transaction?.submissionStatus === "PERLU_REVISI";
  const waitingAdmin = transaction?.submissionStatus === "MENUNGGU_VERIFIKASI_ADMIN";

  const liveBill = transaction
    ? calculateBillServer(selectedDelivery, {
        pkb: transaction.bill.pkb,
        opsen: transaction.bill.opsen,
        swdkllj: transaction.bill.swdkllj,
      })
    : calculateBillServer(selectedDelivery);

  if (isStaff) {
    return (
      <AuthGuard>
        <Card className="py-8 text-center space-y-3">
          <Wallet className="h-10 w-10 text-signal-blue-700 mx-auto" />
          <div>
            <h1 className="text-[17px] font-bold text-signal-ink">
              Menu Bayar Khusus Wajib Pajak
            </h1>
            <p className="text-[13px] text-signal-inkSoft mt-1">
              Akun Petugas / Admin Samsat memverifikasi data dan memantau pembayaran melalui
              Portal Admin, bukan melalui menu pembayaran pengguna.
            </p>
          </div>
          <Link href="/admin" className="inline-block">
            <Button variant="primary">Buka Portal Admin</Button>
          </Link>
        </Card>
      </AuthGuard>
    );
  }

  return (
    <AuthGuard>
      {clientKey && (
        <Script
          src="https://app.sandbox.midtrans.com/snap/snap.js"
          data-client-key={clientKey}
          strategy="afterInteractive"
        />
      )}

      <div className="space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h1 className="text-[22px] font-bold text-signal-ink">Bayar Pajak Kendaraan</h1>
            <p className="text-[13px] text-signal-inkSoft">
              Pembayaran resmi terhubung Midtrans Sandbox &amp; verifikasi Admin Samsat.
            </p>
          </div>
          {transaction && (
            <StatusBadge
              variant={
                isLunas
                  ? "LUNAS"
                  : waitingAdmin
                  ? "VERIFIKASI_ADMIN"
                  : needsRevision
                  ? "PERLU_REVISI"
                  : "SIAP_BAYAR"
              }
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
            <div className="skeleton h-32 w-full rounded-card" />
            <div className="skeleton h-40 w-full rounded-card" />
          </div>
        ) : !transaction ? (
          <Card className="py-8 text-center space-y-3">
            <ClipboardEdit className="h-11 w-11 mx-auto text-signal-blue-700" />
            <div>
              <h2 className="text-[16px] font-bold text-signal-ink">Belum Ada Tagihan</h2>
              <p className="mt-1 text-[13px] text-signal-inkSoft">
                Silakan isi formulir Pengajuan Data Diri &amp; Kendaraan (DS) terlebih dahulu.
              </p>
            </div>
            <Link href="/pengajuan" className="block">
              <Button fullWidth variant="primary">
                Isi Data &amp; DS Sekarang
              </Button>
            </Link>
          </Card>
        ) : waitingAdmin ? (
          <Card className="border-2 border-signal-warning-500 bg-signal-warning-100/60 space-y-3">
            <div className="flex items-start gap-2.5 text-[#92400E]">
              <Clock className="h-5 w-5 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-[15px]">Menunggu Verifikasi Admin Samsat</p>
                <p className="mt-1 text-[13px] text-signal-ink">
                  Pengajuan DS kendaraan <strong>{transaction.plate}</strong> sedang diperiksa oleh
                  Petugas Samsat. Pembayaran akan terbuka otomatis setelah Admin menetapkan tagihan
                  PKB/Opsen/SWDKLLJ.
                </p>
              </div>
            </div>
            <Link href="/bantuan" className="block">
              <Button variant="secondary" fullWidth size="sm">
                Tanya Status ke Petugas Samsat
              </Button>
            </Link>
          </Card>
        ) : needsRevision ? (
          <Card className="border-2 border-signal-danger-600 bg-signal-danger-100/80 space-y-3">
            <div className="flex items-start gap-2.5 text-signal-danger-600">
              <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-[15px]">Data DS Perlu Revisi</p>
                <p className="mt-1 text-[13px] text-signal-ink">
                  {transaction.ds.revisionReason ||
                    "Petugas meminta perbaikan data sebelum melanjutkan pembayaran."}
                </p>
              </div>
            </div>
            <Link href={`/pengajuan?edit=${transaction.id}`} className="block">
              <Button variant="primary" fullWidth size="sm">
                Perbaiki Data DS Sekarang
              </Button>
            </Link>
          </Card>
        ) : (
          <>
            {isLunas && (
              <Card
                className="border-2 border-signal-success-600 bg-signal-success-100/70 space-y-2.5"
                data-testid="payment-lunas-banner"
              >
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-signal-success-600 mt-0.5" />
                  <div>
                    <p className="text-[14px] font-extrabold text-signal-success-600">
                      Pembayaran Berhasil! Status LUNAS &amp; e-TBPKP Sementara Terbit.
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-signal-inkSoft">
                      ID: {transaction.id} • Metode: {transaction.payment.method}
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Link href="/etbpkp" className="block">
                    <Button variant="primary" size="sm" fullWidth>
                      <FileBadge2 className="h-4 w-4 inline mr-1.5" />
                      e-TBPKP
                    </Button>
                  </Link>
                  <Link href="/lacak" className="block">
                    <Button variant="secondary" size="sm" fullWidth>
                      Lacak TBPKP
                    </Button>
                  </Link>
                </div>
              </Card>
            )}

            {duplicateAlert && (
              <Card
                className="border-2 border-signal-danger-600 bg-signal-danger-100/90"
                data-testid="duplicate-rejected-alert"
              >
                <div className="flex items-start gap-2.5 text-signal-danger-600">
                  <ShieldAlert className="h-5 w-5 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-[13px] font-extrabold">{duplicateAlert}</p>
                    <p className="text-[11px] text-signal-ink mt-0.5">
                      Idempotency Key:{" "}
                      <span className="font-mono">{transaction.payment.idempotencyKey}</span>
                    </p>
                  </div>
                </div>
              </Card>
            )}

            <PaymentMethodGrid
              selected={selectedMethod}
              onSelect={setSelectedMethod}
              disabled={paying || isLunas}
            />

            <Card className="bg-signal-blue-50/60 border-signal-blue-100 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-bold text-signal-blue-900">
                  Metode Terpilih: {activeMethodMeta?.label}
                </span>
                <span className="font-mono text-[11px] font-bold text-signal-blue-700">
                  {transaction.plate}
                </span>
              </div>

              {selectedMethod === "QRIS" && (
                <div className="space-y-2">
                  <div className="flex items-center gap-3">
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-white border border-signal-line">
                      <QrCode className="h-8 w-8 text-signal-ink" />
                    </div>
                    <div className="text-[12px] text-signal-inkSoft">
                      <p className="font-semibold text-signal-ink">
                        QRIS Sandbox Simulator — {formatRupiah(liveBill.total)}
                      </p>
                      <p>
                        Bukan uang asli. Saat QR muncul di Snap, klik kanan gambar QR →{" "}
                        <strong>Copy image address</strong> → bayar lewat{" "}
                        <strong>Midtrans QRIS Simulator</strong>.
                      </p>
                    </div>
                  </div>
                  <a
                    href="https://simulator.sandbox.midtrans.com/qris/index"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-signal-blue-100 bg-white px-2.5 py-1.5 text-[11px] font-bold text-signal-blue-700 hover:bg-signal-blue-50"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Buka Midtrans QRIS Simulator (Tanpa Uang Asli)
                  </a>
                </div>
              )}

              {selectedMethod === "BRIVA" && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between rounded-xl bg-white p-2.5 border border-signal-line">
                    <div>
                      <p className="text-[11px] text-signal-inkSoft">Virtual Account Bank BRI (Sandbox)</p>
                      <p className="font-mono text-[14px] font-extrabold text-signal-blue-900">
                        {transaction.payment.paymentCode || "Dibuat otomatis saat Snap dibuka"}
                      </p>
                    </div>
                    {transaction.payment.paymentCode && (
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard?.writeText(transaction.payment.paymentCode || "");
                          showToast("success", "Kode bayar disalin.");
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-signal-blue-50 px-2.5 py-1.5 text-[11px] font-bold text-signal-blue-700"
                      >
                        <Copy className="h-3.5 w-3.5" /> Salin
                      </button>
                    )}
                  </div>
                  <a
                    href="https://simulator.sandbox.midtrans.com/bri/va/index"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-signal-blue-100 bg-white px-2.5 py-1.5 text-[11px] font-bold text-signal-blue-700 hover:bg-signal-blue-50"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Buka Simulator BRI VA (Tanpa Uang Asli)
                  </a>
                </div>
              )}

              {activeMethodMeta?.category === "EWALLET" && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between rounded-xl bg-white p-2.5 border border-signal-line">
                    <div className="flex items-center gap-2.5">
                      <Wallet className="h-5 w-5 text-signal-blue-700" />
                      <div>
                        <p className="text-[12px] font-bold text-signal-ink">
                          Pembayaran {activeMethodMeta.label} via Midtrans Sandbox
                        </p>
                        <p className="text-[11px] text-signal-inkSoft">
                          Simulasi tanpa uang asli melalui halaman Snap / Simulator Midtrans.
                        </p>
                      </div>
                    </div>
                  </div>
                  <a
                    href="https://simulator.sandbox.midtrans.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-signal-blue-100 bg-white px-2.5 py-1.5 text-[11px] font-bold text-signal-blue-700 hover:bg-signal-blue-50"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Buka Midtrans Payment Simulator
                  </a>
                </div>
              )}
            </Card>

            <DeliveryOptionCard
              selected={selectedDelivery}
              onSelect={(opt) => void handleSelectDelivery(opt)}
              disabled={paying || isLunas}
            />

            <BillSummary bill={liveBill} deliveryOption={selectedDelivery} />

            {!isLunas && transaction.payment.snapOrderId && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                fullWidth
                loading={syncing}
                onClick={() => void syncMidtransStatus(transaction.id, false)}
              >
                <RefreshCw className="h-4 w-4 inline mr-1.5" />
                Cek &amp; Sinkronkan Status Midtrans
              </Button>
            )}

            {statusMessage && (
              <p className="text-center text-[13px] font-semibold text-signal-blue-700">
                {statusMessage}
              </p>
            )}

            <div className="sticky bottom-[76px] z-20 bg-signal-bg/90 pt-1 pb-1 backdrop-blur-sm">
              <PayButton
                total={liveBill.total}
                loading={paying}
                disabled={!isReadyToPay && !isLunas}
                isLunas={isLunas}
                onClick={() => void handlePay()}
              />
            </div>

            <WebhookLogPanel logs={logs} />
          </>
        )}
      </div>
    </AuthGuard>
  );
}
