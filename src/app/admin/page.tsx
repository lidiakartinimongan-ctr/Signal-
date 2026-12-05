"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bell,
  CheckCircle2,
  ClipboardCheck,
  MessageSquareMore,
  PackageCheck,
  QrCode,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Truck,
  XCircle,
} from "lucide-react";
import { AuthGuard } from "@/components/layout/AuthGuard";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { VerifyResult, type VerifyResponseData } from "@/components/etbpkp/VerifyResult";
import { WebhookLogPanel } from "@/components/payment/WebhookLogPanel";
import { useAuth } from "@/hooks/useAuth";
import { DELIVERY_STEPS } from "@/lib/constants";
import { getAuthToken } from "@/lib/firebase/auth";
import {
  notifyLocalTransactionUpdate,
  subscribeAdminLiveChats,
} from "@/lib/firebase/firestore";
import { formatRupiah, formatThousands, parseDigits } from "@/lib/utils/formatRupiah";
import { useAppStore } from "@/store/appStore";
import { cn } from "@/lib/utils/cn";
import type { LiveChatThread } from "@/types/chat";
import type { DeliveryStatus, Transaction } from "@/types/transaction";
import type { WebhookLog } from "@/types/webhook";

interface AdminOverviewData {
  totalTransactions: number;
  pendingDsCount: number;
  readyToPayCount: number;
  lunasCount: number;
  slaBreachCount: number;
  duplicateRejectedCount: number;
  openTicketsCount: number;
  avgTimeToLunasSec: number;
  transactions: Transaction[];
  webhookLogs: WebhookLog[];
}

type AdminTab = "VERIFIKASI" | "PENGIRIMAN" | "LIVE_CHAT" | "AUDIT";

export default function AdminPage() {
  const router = useRouter();
  const { user } = useAuth();
  const showToast = useAppStore((s) => s.showToast);
  const addNotification = useAppStore((s) => s.addNotification);

  const [tab, setTab] = useState<AdminTab>("VERIFIKASI");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const t = new URLSearchParams(window.location.search).get("tab")?.toUpperCase();
    if (t === "VERIFIKASI" || t === "PENGIRIMAN" || t === "LIVE_CHAT" || t === "AUDIT") {
      setTab(t);
    }
  }, []);
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [approvedIds, setApprovedIds] = useState<Record<string, boolean>>({});
  const notifiedLunasKeysRef = useRef<Set<string>>(new Set());
  const hasLoadedOnceRef = useRef(false);

  // Verification modal state for deleting non-essential DS submissions
  const [deleteTarget, setDeleteTarget] = useState<Transaction | null>(null);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deleteReason, setDeleteReason] = useState("");
  const [deleteVerifiedCheck, setDeleteVerifiedCheck] = useState(false);
  const [deletingTx, setDeletingTx] = useState(false);

  // Staff online presence
  const [isOnline, setIsOnline] = useState(true);

  // Realtime Live Chats
  const [liveChats, setLiveChats] = useState<LiveChatThread[]>([]);

  // Per-transaction editable state for DS verification
  const [taxEdits, setTaxEdits] = useState<
    Record<string, { pkb: string; opsen: string; swdkllj: string; note: string; revision: string }>
  >({});

  // Per-transaction editable state for Delivery updates
  const [deliveryEdits, setDeliveryEdits] = useState<
    Record<string, { status: DeliveryStatus; resi: string; note: string; slaBreached: boolean }>
  >({});

  // Manual QR Verify
  const [qrInput, setQrInput] = useState("");
  const [verifyOut, setVerifyOut] = useState<VerifyResponseData | null>(null);

  const isStaff =
    user && (user.role === "admin" || user.role === "samsat" || user.role === "cs");

  const pushPresence = useCallback(
    async (onlineState: boolean) => {
      if (!isStaff) return;
      try {
        const token = await getAuthToken();
        if (!token) return;
        await fetch("/api/chat/presence", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ online: onlineState }),
        });
      } catch {
        // ignore heartbeat error
      }
    },
    [isStaff]
  );

  // Heartbeat while Admin is open
  useEffect(() => {
    if (!isStaff) return;
    void pushPresence(isOnline);
    if (!isOnline) return;
    const timer = setInterval(() => {
      void pushPresence(true);
    }, 30_000);
    return () => {
      clearInterval(timer);
    };
  }, [isStaff, isOnline, pushPresence]);

  // Mark offline when leaving Admin portal
  useEffect(() => {
    if (!isStaff) return;
    const handleUnload = () => {
      void pushPresence(false);
    };
    window.addEventListener("beforeunload", handleUnload);
    return () => {
      window.removeEventListener("beforeunload", handleUnload);
      void pushPresence(false);
    };
  }, [isStaff, pushPresence]);

  // Realtime Live Chat subscription
  useEffect(() => {
    if (!isStaff) return;
    return subscribeAdminLiveChats((chats) => {
      setLiveChats(chats);
    });
  }, [isStaff]);

  const loadOverview = useCallback(async (silent = false) => {
    if (!isStaff) return;
    if (!silent) setLoading(true);
    try {
      const token = await getAuthToken();
      const res = await fetch("/api/admin/sla", {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      if (!res.ok) throw new Error("Akses ditolak atau gagal memuat data Admin.");
      const json = (await res.json()) as AdminOverviewData;
      setData(json);
      setError(null);

      // Notifikasi otomatis ke Admin ketika ada pembayaran LUNAS yang siap diproses ke Dicetak & Dikemas
      const readyToPack = json.transactions.filter(
        (tx) => tx.payment.status === "LUNAS" && tx.delivery.status === "DIPROSES"
      );
      readyToPack.forEach((tx) => {
        const key = `${tx.id}:${tx.payment.paidAt || tx.updatedAt}`;
        if (!notifiedLunasKeysRef.current.has(key)) {
          notifiedLunasKeysRef.current.add(key);
          addNotification(
            "Pembayaran Pajak Lunas",
            `${tx.plate} (${tx.ownerName}) telah LUNAS. Lanjutkan ke Dicetak & Dikemas.`
          );
          if (hasLoadedOnceRef.current) {
            showToast(
              "info",
              `Pembayaran LUNAS baru: ${tx.plate} siap dilanjutkan ke Dicetak & Dikemas!`
            );
          }
        }
      });
      hasLoadedOnceRef.current = true;

      setTaxEdits((prev) => {
        const next = { ...prev };
        json.transactions.forEach((tx) => {
          if (!next[tx.id]) {
            next[tx.id] = {
              pkb: String(tx.bill?.pkb ?? 121000),
              opsen: String(tx.bill?.opsen ?? 80000),
              swdkllj: String(tx.bill?.swdkllj ?? 35000),
              note: tx.ds?.adminNote || "",
              revision: tx.ds?.revisionReason || "",
            };
          }
        });
        return next;
      });

      setDeliveryEdits((prev) => {
        const next = { ...prev };
        json.transactions.forEach((tx) => {
          if (!next[tx.id]) {
            next[tx.id] = {
              status: tx.delivery?.status || "DIPROSES",
              resi: tx.delivery?.resi || `RESI-${tx.id.slice(-6)}`,
              note: tx.delivery?.courierNote || "",
              slaBreached: Boolean(tx.delivery?.slaBreached),
            };
          }
        });
        return next;
      });
    } catch (e) {
      if (!silent) {
        setError(e instanceof Error ? e.message : "Gagal memuat dashboard Admin");
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, [isStaff, addNotification, showToast]);

  useEffect(() => {
    void loadOverview();
    if (!isStaff) return;
    const pollTimer = setInterval(() => {
      void loadOverview(true);
    }, 15_000);
    return () => clearInterval(pollTimer);
  }, [loadOverview, isStaff]);

  const handleOpenChat = (uid: string) => {
    router.push(`/admin/chat?uid=${encodeURIComponent(uid)}`);
  };

  const handleVerifyDs = async (txId: string, decision: "APPROVE" | "REVISION") => {
    const edit = taxEdits[txId];
    if (decision === "REVISION" && !edit?.revision.trim()) {
      showToast("warning", "Isi alasan revisi untuk wajib pajak terlebih dahulu.");
      return;
    }

    if (decision === "APPROVE") {
      setApprovedIds((prev) => ({ ...prev, [txId]: true }));
    }
    setBusyId(txId);
    try {
      const token = await getAuthToken();
      const res = await fetch("/api/admin/verify-ds", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          transactionId: txId,
          decision,
          pkb: edit ? parseDigits(edit.pkb) : undefined,
          opsen: edit ? parseDigits(edit.opsen) : undefined,
          swdkllj: edit ? parseDigits(edit.swdkllj) : undefined,
          adminNote: edit?.note,
          revisionReason: edit?.revision,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal memproses verifikasi DS");

      if (decision === "REVISION") {
        setApprovedIds((prev) => {
          const copy = { ...prev };
          delete copy[txId];
          return copy;
        });
      }
      notifyLocalTransactionUpdate();
      await loadOverview(true);
      showToast(
        "success",
        decision === "APPROVE"
          ? "DS disetujui & tagihan siap dibayar oleh wajib pajak."
          : "Permintaan revisi dikirim ke wajib pajak."
      );
    } catch (err) {
      if (decision === "APPROVE") {
        setApprovedIds((prev) => {
          const copy = { ...prev };
          delete copy[txId];
          return copy;
        });
      }
      showToast("error", err instanceof Error ? err.message : "Gagal verifikasi DS.");
    } finally {
      setBusyId(null);
    }
  };

  const handleOpenDeleteModal = (tx: Transaction) => {
    setDeleteTarget(tx);
    setDeleteConfirmText("");
    setDeleteReason("");
    setDeleteVerifiedCheck(false);
  };

  const handleConfirmDeleteTx = async () => {
    if (!deleteTarget || !deleteVerifiedCheck) return;
    setDeletingTx(true);
    try {
      const token = await getAuthToken();
      const res = await fetch("/api/admin/delete-ds", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          transactionId: deleteTarget.id,
          confirmText: deleteConfirmText.trim(),
          reason: deleteReason.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal menghapus pengajuan");

      notifyLocalTransactionUpdate();
      await loadOverview(true);
      showToast("success", `Pengajuan ${deleteTarget.plate} berhasil dihapus.`);
      setDeleteTarget(null);
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Gagal menghapus pengajuan.");
    } finally {
      setDeletingTx(false);
    }
  };

  const handleUpdateDelivery = async (txId: string, overrideStatus?: DeliveryStatus) => {
    const edit = deliveryEdits[txId];
    if (!edit) return;
    const targetStatus = overrideStatus ?? edit.status;
    setBusyId(txId);
    try {
      const token = await getAuthToken();
      const res = await fetch("/api/admin/delivery", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          transactionId: txId,
          status: targetStatus,
          resi: edit.resi,
          courierNote: edit.note,
          slaBreached: edit.slaBreached,
          handoverDelayHours: edit.slaBreached ? 24 : 0,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal memperbarui pengiriman");

      if (overrideStatus) {
        setDeliveryEdits((p) => ({
          ...p,
          [txId]: { ...edit, status: overrideStatus },
        }));
      }
      notifyLocalTransactionUpdate();
      await loadOverview(true);
      showToast("success", `Status pengiriman diperbarui ke ${targetStatus.replace(/_/g, " ")}.`);
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Gagal update pengiriman.");
    } finally {
      setBusyId(null);
    }
  };

  const handleManualVerify = async () => {
    if (!qrInput.trim()) return;
    const res = await fetch("/api/verify-tbpkp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ qrToken: qrInput.trim() }),
    });
    setVerifyOut((await res.json()) as VerifyResponseData);
  };

  const pendingDsList =
    data?.transactions.filter(
      (t) =>
        t.submissionStatus === "MENUNGGU_VERIFIKASI_ADMIN" ||
        t.submissionStatus === "PERLU_REVISI" ||
        t.submissionStatus === "SIAP_BAYAR"
    ) || [];

  const paidDeliveriesList =
    data?.transactions.filter((t) => t.payment.status === "LUNAS") || [];

  const newlyPaidToPack = paidDeliveriesList.filter(
    (t) => t.delivery.status === "DIPROSES"
  );

  const unreadChatsCount = liveChats.filter((c) => c.unreadByAdmin).length;

  return (
    <AuthGuard>
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h1 className="text-[22px] font-bold text-signal-ink">Portal Admin Samsat</h1>
            <p className="text-[13px] text-signal-inkSoft">
              Verifikasi DS, update resi, &amp; Live Chat wajib pajak secara realtime.
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            {isStaff && (
              <button
                type="button"
                onClick={() => {
                  const next = !isOnline;
                  setIsOnline(next);
                  void pushPresence(next);
                }}
                className={cn(
                  "inline-flex items-center gap-1 rounded-badge px-2.5 py-1 text-[10px] font-bold border",
                  isOnline
                    ? "bg-signal-success-100 text-signal-success-600 border-emerald-200"
                    : "bg-slate-200 text-signal-inkSoft border-signal-line"
                )}
              >
                <span
                  className={cn(
                    "h-2 w-2 rounded-full",
                    isOnline ? "bg-signal-success-600 animate-pulse" : "bg-signal-inkFaint"
                  )}
                />
                {isOnline ? "ONLINE" : "OFFLINE"}
              </button>
            )}
            {isStaff && (
              <button
                type="button"
                onClick={() => void loadOverview()}
                aria-label="Muat ulang data Admin"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-signal-line bg-white text-signal-blue-700 hover:bg-signal-blue-50"
              >
                <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
              </button>
            )}
          </div>
        </div>

        {!isStaff ? (
          <Card className="border-2 border-signal-danger-600 bg-signal-danger-100/70 space-y-3">
            <div className="flex items-start gap-2.5 text-signal-danger-600">
              <ShieldAlert className="h-5 w-5 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-[15px]">Akses Khusus Petugas (admin / samsat / cs)</p>
                <p className="text-[13px] text-signal-ink mt-1">
                  Akun Anda saat ini berperan sebagai <strong>warga</strong>. Untuk masuk sebagai
                  Petugas Samsat, gunakan akun dengan email staff (mis.{" "}
                  <span className="font-mono">petugas@samsat.signalplus.id</span>).
                </p>
              </div>
            </div>
            <Link href="/beranda" className="block">
              <Button variant="secondary" fullWidth size="sm">
                Kembali ke Beranda
              </Button>
            </Link>
          </Card>
        ) : error ? (
          <Card className="text-signal-danger-600 text-[13px]">{error}</Card>
        ) : !data ? (
          <div className="space-y-3">
            <div className="skeleton h-24 w-full rounded-card" />
            <div className="skeleton h-48 w-full rounded-card" />
          </div>
        ) : (
          <>
            {/* Ringkasan KPI */}
            <div className="grid grid-cols-2 gap-2.5">
              <Card className="p-3">
                <p className="text-[11px] font-semibold text-signal-inkSoft">Antrean Verifikasi DS</p>
                <p className="mt-1 font-mono text-[20px] font-extrabold text-amber-600">
                  {data.pendingDsCount}
                </p>
              </Card>
              <Card className="p-3">
                <p className="text-[11px] font-semibold text-signal-inkSoft">Pembayaran LUNAS</p>
                <p className="mt-1 font-mono text-[20px] font-extrabold text-signal-success-600">
                  {data.lunasCount}/{data.totalTransactions}
                </p>
              </Card>
              <Card className="p-3">
                <p className="text-[11px] font-semibold text-signal-inkSoft">Live Chat Belum Dibaca</p>
                <p className="mt-1 font-mono text-[20px] font-extrabold text-signal-blue-700">
                  {unreadChatsCount}
                </p>
              </Card>
              <Card className="p-3">
                <p className="text-[11px] font-semibold text-signal-inkSoft">Duplikat Ditolak</p>
                <p className="mt-1 font-mono text-[20px] font-extrabold text-signal-danger-600">
                  {data.duplicateRejectedCount}
                </p>
              </Card>
            </div>

            {/* Notifikasi Pembayaran Lunas Siap Dicetak & Dikemas */}
            {newlyPaidToPack.length > 0 && (
              <Card className="border-2 border-signal-success-600 bg-signal-success-100/75 p-3 space-y-2 overflow-hidden">
                <div className="flex items-start gap-2 text-signal-success-600">
                  <Bell className="h-4 w-4 shrink-0 mt-0.5 animate-bounce" />
                  <div className="min-w-0 flex-1 text-[12px]">
                    <p className="font-extrabold text-signal-ink">
                      Notifikasi Pembayaran Lunas ({newlyPaidToPack.length})
                    </p>
                    <p className="text-signal-inkSoft mt-0.5 break-words">
                      {newlyPaidToPack.map((t) => `${t.plate} (${t.ownerName})`).join(", ")} telah
                      membayar pajak hingga LUNAS dan siap dilanjutkan ke tahap{" "}
                      <strong>Dicetak &amp; Dikemas</strong>.
                    </p>
                  </div>
                </div>
                {tab !== "PENGIRIMAN" && (
                  <Button
                    type="button"
                    size="sm"
                    variant="primary"
                    fullWidth
                    onClick={() => setTab("PENGIRIMAN")}
                  >
                    <PackageCheck className="h-4 w-4 inline mr-1.5" />
                    Lanjutkan ke Dicetak &amp; Dikemas
                  </Button>
                )}
              </Card>
            )}

            {/* Navigasi Tab Admin */}
            <div className="grid grid-cols-4 gap-1.5 rounded-card bg-white p-1.5 border border-signal-line shadow-card">
              {(
                [
                  { id: "VERIFIKASI", label: "Verifikasi", icon: ClipboardCheck },
                  {
                    id: "PENGIRIMAN",
                    label: "Kirim",
                    icon: Truck,
                    badge: newlyPaidToPack.length,
                  },
                  {
                    id: "LIVE_CHAT",
                    label: "Live Chat",
                    icon: MessageSquareMore,
                    badge: unreadChatsCount,
                  },
                  { id: "AUDIT", label: "QR & Log", icon: QrCode },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                const badgeCount = "badge" in item ? item.badge : 0;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={cn(
                      "relative flex flex-col items-center justify-center gap-0.5 rounded-xl py-2 text-[11px] font-bold transition-colors",
                      active
                        ? "bg-signal-blue-700 text-white"
                        : "text-signal-inkSoft hover:bg-signal-bg"
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                    {badgeCount > 0 && (
                      <span className="absolute top-1 right-2 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-signal-danger-600 px-1 text-[9px] font-extrabold text-white">
                        {badgeCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* TAB 1: VERIFIKASI DS & TAGIHAN */}
            {tab === "VERIFIKASI" && (
              <div className="space-y-3">
                {pendingDsList.length === 0 ? (
                  <Card className="py-6 text-center text-[13px] text-signal-inkSoft">
                    Tidak ada pengajuan DS yang menunggu verifikasi saat ini.
                  </Card>
                ) : (
                  pendingDsList.map((tx) => {
                    const edit = taxEdits[tx.id] || {
                      pkb: String(tx.bill.pkb),
                      opsen: String(tx.bill.opsen),
                      swdkllj: String(tx.bill.swdkllj),
                      note: "",
                      revision: "",
                    };
                    const isAlreadyApproved =
                      tx.submissionStatus === "SIAP_BAYAR" ||
                      tx.payment.status === "LUNAS" ||
                      tx.submissionStatus === "SELESAI" ||
                      Boolean(approvedIds[tx.id]);
                    return (
                      <Card key={tx.id} className="space-y-3 overflow-hidden">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <span className="plate text-[15px]">{tx.plate}</span>
                            <p className="mt-1.5 text-[13px] font-bold text-signal-ink break-words">
                              {tx.ownerName} • {tx.vehicleBrand}
                            </p>
                            <p className="font-mono text-[11px] text-signal-inkSoft break-all">
                              NIK: {tx.ds?.nikMasked || "-"} • Rangka: ...{tx.ds?.chassisLast5 || "-"}
                            </p>
                            <p className="text-[11px] text-signal-inkSoft break-words">
                              {tx.ds?.samsatRegion || "-"} • Kurir: {tx.delivery?.option || "-"}
                            </p>
                          </div>
                          <StatusBadge
                            className="shrink-0"
                            variant={
                              tx.submissionStatus === "PERLU_REVISI"
                                ? "PERLU_REVISI"
                                : tx.submissionStatus === "SIAP_BAYAR"
                                ? "SIAP_BAYAR"
                                : "VERIFIKASI_ADMIN"
                            }
                          />
                        </div>

                        <div className="rounded-xl bg-signal-bg p-2.5 text-[11px] text-signal-inkSoft space-y-0.5 break-words">
                          <p>
                            <strong>Alamat Kirim:</strong> {tx.delivery?.address || "-"}
                          </p>
                          <p>
                            <strong>Penandatangan DS:</strong> {tx.ds?.signerName || tx.ownerName} (
                            {tx.ds?.signedAt
                              ? new Date(tx.ds.signedAt).toLocaleString("id-ID")
                              : "-"}
                            )
                          </p>
                        </div>

                        <div className="grid grid-cols-3 gap-2">
                          {(
                            [
                              { key: "pkb", label: "PKB (Rp)" },
                              { key: "opsen", label: "Opsen (Rp)" },
                              { key: "swdkllj", label: "SWDKLLJ (Rp)" },
                            ] as const
                          ).map((field) => (
                            <div key={field.key} className="min-w-0">
                              <label className="block text-[10px] font-bold text-signal-inkSoft mb-1">
                                {field.label}
                              </label>
                              <input
                                type="text"
                                inputMode="numeric"
                                value={formatThousands(edit[field.key])}
                                onChange={(e) => {
                                  const digits = e.target.value.replace(/\D/g, "");
                                  setTaxEdits((p) => ({
                                    ...p,
                                    [tx.id]: { ...edit, [field.key]: digits },
                                  }));
                                }}
                                className="h-9 w-full min-w-0 rounded-lg border border-signal-line px-2 font-mono text-[12px]"
                              />
                            </div>
                          ))}
                        </div>

                        <input
                          type="text"
                          value={edit.note}
                          onChange={(e) =>
                            setTaxEdits((p) => ({
                              ...p,
                              [tx.id]: { ...edit, note: e.target.value },
                            }))
                          }
                          placeholder="Catatan persetujuan untuk wajib pajak (opsional)..."
                          className="h-10 w-full rounded-lg border border-signal-line px-3 text-[12px]"
                        />

                        <input
                          type="text"
                          value={edit.revision}
                          disabled={isAlreadyApproved}
                          onChange={(e) =>
                            setTaxEdits((p) => ({
                              ...p,
                              [tx.id]: { ...edit, revision: e.target.value },
                            }))
                          }
                          placeholder="Alasan revisi (wajib diisi jika meminta revisi)..."
                          className="h-10 w-full rounded-lg border border-red-200 px-3 text-[12px] disabled:bg-slate-50 disabled:text-signal-inkSoft disabled:cursor-not-allowed"
                        />

                        <div className="grid grid-cols-2 gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="primary"
                            loading={busyId === tx.id}
                            disabled={isAlreadyApproved || busyId === tx.id}
                            onClick={() => void handleVerifyDs(tx.id, "APPROVE")}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5 inline mr-1" />
                            {isAlreadyApproved ? "Sudah Disetujui" : "Setujui & Tagih"}
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="danger"
                            loading={busyId === tx.id}
                            disabled={isAlreadyApproved || busyId === tx.id}
                            onClick={() => void handleVerifyDs(tx.id, "REVISION")}
                          >
                            <XCircle className="h-3.5 w-3.5 inline mr-1" />
                            Minta Revisi
                          </Button>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleOpenDeleteModal(tx)}
                          className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-white py-2 text-[11.5px] font-semibold text-signal-danger-600 hover:bg-signal-danger-100/60 transition-colors"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Hapus Pengajuan Tidak Penting
                        </button>
                      </Card>
                    );
                  })
                )}
              </div>
            )}

            {/* TAB 2: PROSES CETAK & PENGIRIMAN TBPKP */}
            {tab === "PENGIRIMAN" && (
              <div className="space-y-3">
                {paidDeliveriesList.length === 0 ? (
                  <Card className="py-6 text-center text-[13px] text-signal-inkSoft">
                    Belum ada transaksi LUNAS yang menunggu pengiriman TBPKP fisik.
                  </Card>
                ) : (
                  paidDeliveriesList.map((tx) => {
                    const edit = deliveryEdits[tx.id] || {
                      status: tx.delivery.status,
                      resi: tx.delivery.resi,
                      note: tx.delivery.courierNote || "",
                      slaBreached: Boolean(tx.delivery.slaBreached),
                    };
                    return (
                      <Card key={tx.id} className="space-y-3 overflow-hidden">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <span className="plate text-[15px]">{tx.plate}</span>
                            <p className="mt-1 text-[13px] font-bold text-signal-ink break-words">
                              {tx.ownerName} • {formatRupiah(tx.bill.total)}
                            </p>
                            <p className="text-[11px] text-signal-inkSoft break-words">
                              {tx.delivery.courier} ({tx.delivery.option}) • {tx.delivery.address}
                            </p>
                          </div>
                          <StatusBadge variant="LUNAS" className="shrink-0" />
                        </div>

                        {tx.delivery.status === "DIPROSES" && (
                          <div className="rounded-xl border border-signal-success-600/40 bg-signal-success-100/70 p-2.5 space-y-2">
                            <p className="text-[11.5px] font-bold text-signal-success-600">
                              ✓ Pembayaran pajak sudah LUNAS — siap dilanjutkan ke tahap Dicetak
                              &amp; Dikemas.
                            </p>
                            <Button
                              type="button"
                              size="sm"
                              variant="primary"
                              fullWidth
                              loading={busyId === tx.id}
                              onClick={() => void handleUpdateDelivery(tx.id, "DICETAK")}
                            >
                              <PackageCheck className="h-4 w-4 inline mr-1.5" />
                              Proses Sekarang ke Dicetak &amp; Dikemas
                            </Button>
                          </div>
                        )}

                        {tx.delivery.userReportStatus === "NOT_RECEIVED" ? (
                          <div className="rounded-xl border-2 border-signal-danger-600 bg-signal-danger-100/80 p-2.5 space-y-2">
                            <div className="flex items-start gap-2 text-signal-danger-600">
                              <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
                              <div className="text-[12px]">
                                <p className="font-extrabold">
                                  LAPORAN WAJIB PAJAK: TBPKP BELUM SAMPAI
                                </p>
                                <p className="text-signal-ink mt-0.5">
                                  {tx.delivery.userReportNote ||
                                    "Pengguna melaporkan paket TBPKP belum sampai di tangan."}
                                </p>
                                {tx.delivery.userReportedAt && (
                                  <p className="font-mono text-[10px] text-signal-inkSoft mt-0.5">
                                    Dilaporkan:{" "}
                                    {new Date(tx.delivery.userReportedAt).toLocaleString("id-ID", {
                                      day: "2-digit",
                                      month: "short",
                                      hour: "2-digit",
                                      minute: "2-digit",
                                    })}
                                  </p>
                                )}
                              </div>
                            </div>
                            <Button
                              type="button"
                              size="sm"
                              variant="secondary"
                              fullWidth
                              onClick={() => handleOpenChat(tx.ownerUid)}
                            >
                              <MessageSquareMore className="h-3.5 w-3.5 inline mr-1.5" />
                              Balas Wajib Pajak di Live Chat
                            </Button>
                          </div>
                        ) : tx.delivery.confirmedByUserAt ? (
                          <div className="flex items-center gap-1.5 rounded-lg bg-signal-success-100/80 border border-signal-success-600/40 px-2.5 py-1.5 text-[11px] font-bold text-signal-success-600">
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                            <span>
                              Dikonfirmasi Diterima Pengguna (
                              {new Date(tx.delivery.confirmedByUserAt).toLocaleString("id-ID", {
                                day: "2-digit",
                                month: "short",
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                              )
                            </span>
                          </div>
                        ) : tx.delivery.status === "TIBA" ? (
                          <div className="rounded-lg bg-amber-50 border border-amber-300 px-2.5 py-1.5 text-[11px] font-semibold text-amber-800">
                            ⏳ Ditandai Tiba • Menunggu konfirmasi penerimaan dari pengguna.
                          </div>
                        ) : null}

                        <div className="grid grid-cols-2 gap-2">
                          <div className="min-w-0">
                            <label className="block text-[11px] font-semibold text-signal-inkSoft mb-1">
                              Tahap Pengiriman
                            </label>
                            <select
                              value={edit.status}
                              onChange={(e) =>
                                setDeliveryEdits((p) => ({
                                  ...p,
                                  [tx.id]: {
                                    ...edit,
                                    status: e.target.value as DeliveryStatus,
                                  },
                                }))
                              }
                              className="h-10 w-full min-w-0 rounded-lg border border-signal-line bg-white px-2 text-[12px]"
                            >
                              {DELIVERY_STEPS.map((s) => (
                                <option key={s.status} value={s.status}>
                                  {s.title}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="min-w-0">
                            <label className="block text-[11px] font-semibold text-signal-inkSoft mb-1">
                              Nomor Resi Resmi
                            </label>
                            <input
                              type="text"
                              value={edit.resi}
                              onChange={(e) =>
                                setDeliveryEdits((p) => ({
                                  ...p,
                                  [tx.id]: { ...edit, resi: e.target.value },
                                }))
                              }
                              placeholder="RESI-POS-12345"
                              className="h-10 w-full min-w-0 rounded-lg border border-signal-line px-2.5 font-mono text-[12px]"
                            />
                          </div>
                        </div>

                        <input
                          type="text"
                          value={edit.note}
                          onChange={(e) =>
                            setDeliveryEdits((p) => ({
                              ...p,
                              [tx.id]: { ...edit, note: e.target.value },
                            }))
                          }
                          placeholder="Catatan pengiriman untuk wajib pajak..."
                          className="h-10 w-full rounded-lg border border-signal-line px-3 text-[12px]"
                        />

                        <label className="flex items-start gap-2 text-[12px] text-signal-inkSoft cursor-pointer">
                          <input
                            type="checkbox"
                            checked={edit.slaBreached}
                            onChange={(e) =>
                              setDeliveryEdits((p) => ({
                                ...p,
                                [tx.id]: { ...edit, slaBreached: e.target.checked },
                              }))
                            }
                            className="mt-0.5 shrink-0"
                          />
                          <span className="min-w-0 flex-1 break-words">
                            Tandai keterlambatan handover &gt;24 jam (e-TBPKP tetap aktif)
                          </span>
                        </label>

                        <Button
                          type="button"
                          size="sm"
                          fullWidth
                          loading={busyId === tx.id}
                          onClick={() => void handleUpdateDelivery(tx.id)}
                        >
                          <Truck className="h-4 w-4 inline mr-1.5" />
                          Simpan &amp; Kirim Update ke User
                        </Button>
                      </Card>
                    );
                  })
                )}
              </div>
            )}

            {/* TAB 3: LIVE CHAT CS REALTIME (MEMBUKA HALAMAN CHAT PENUH SEPERTI PANEL PENGGUNA) */}
            {tab === "LIVE_CHAT" && (
              <div className="space-y-3">
                <div className="flex items-center justify-between px-0.5">
                  <p className="text-[12px] font-semibold text-signal-inkSoft">
                    Pilih percakapan untuk membuka tampilan chat layar penuh:
                  </p>
                  <Link
                    href="/admin/chat"
                    className="text-[11.5px] font-bold text-signal-blue-700 hover:underline shrink-0"
                  >
                    Buka Halaman Chat
                  </Link>
                </div>
                {liveChats.length === 0 ? (
                  <Card className="py-6 text-center text-[13px] text-signal-inkSoft">
                    Belum ada percakapan Customer Service dari wajib pajak.
                  </Card>
                ) : (
                  liveChats.map((chat) => (
                    <Card
                      key={chat.uid}
                      className={cn(
                        "cursor-pointer transition-all hover:border-signal-blue-500 overflow-hidden",
                        chat.unreadByAdmin && "border-2 border-signal-blue-700 bg-signal-blue-50/40"
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => handleOpenChat(chat.uid)}
                        className="w-full text-left flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="text-[14px] font-bold text-signal-ink truncate">
                              {chat.ownerName}
                            </span>
                            {chat.unreadByAdmin && (
                              <span className="rounded-badge bg-signal-danger-600 px-2 py-0.5 text-[9px] font-extrabold text-white shrink-0">
                                PESAN BARU
                              </span>
                            )}
                          </div>
                          <p className="text-[12px] text-signal-inkSoft truncate mt-0.5">
                            {chat.lastMessageText}
                          </p>
                          <p className="font-mono text-[10px] text-signal-inkFaint mt-0.5">
                            {chat.messages.length} pesan •{" "}
                            {new Date(chat.lastMessageAt).toLocaleString("id-ID", {
                              day: "2-digit",
                              month: "short",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </p>
                        </div>
                        <span className="rounded-lg bg-signal-blue-700 px-3 py-1.5 text-[11px] font-bold text-white shrink-0">
                          Buka Chat
                        </span>
                      </button>
                    </Card>
                  ))
                )}
              </div>
            )}

            {/* TAB 4: VERIFIKASI QR JWT & WEBHOOK LOG */}
            {tab === "AUDIT" && (
              <div className="space-y-3">
                <Card className="space-y-3">
                  <div className="flex items-center gap-2">
                    <QrCode className="h-4 w-4 text-signal-blue-700" />
                    <h2 className="text-[16px] font-bold text-signal-ink">
                      Verifikasi Token QR e-TBPKP
                    </h2>
                  </div>
                  <input
                    type="text"
                    value={qrInput}
                    onChange={(e) => setQrInput(e.target.value)}
                    placeholder="Tempel token JWT e-TBPKP di sini..."
                    className="h-12 w-full rounded-input border border-signal-line px-3 font-mono text-[12px] focus:border-signal-blue-500 focus:outline-none"
                  />
                  <Button type="button" fullWidth size="sm" onClick={() => void handleManualVerify()}>
                    <ShieldCheck className="h-4 w-4 inline mr-1.5" />
                    Verifikasi JWT
                  </Button>
                  {verifyOut && <VerifyResult result={verifyOut} />}
                </Card>

                <WebhookLogPanel logs={data.webhookLogs} />
              </div>
            )}
          </>
        )}

        {/* MODAL VERIFIKASI HAPUS PENGAJUAN ADMIN */}
        {deleteTarget && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <Card className="w-full max-w-[360px] space-y-3 border-2 border-signal-danger-600 bg-white shadow-modal">
              <div className="flex items-start gap-2 text-signal-danger-600">
                <ShieldAlert className="h-5 w-5 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-[15px] font-extrabold">Verifikasi Hapus Pengajuan</h3>
                  <p className="text-[12px] text-signal-inkSoft mt-0.5">
                    Anda akan menghapus pengajuan{" "}
                    <strong className="font-mono text-signal-ink">{deleteTarget.plate}</strong> atas
                    nama <strong>{deleteTarget.ownerName}</strong> secara permanen.
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-signal-inkSoft mb-1">
                  Alasan Penghapusan (Opsional)
                </label>
                <input
                  type="text"
                  value={deleteReason}
                  onChange={(e) => setDeleteReason(e.target.value)}
                  placeholder="Mis. data uji coba / duplikat tidak valid"
                  className="h-10 w-full rounded-lg border border-signal-line px-3 text-[12px]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-signal-inkSoft mb-1">
                  Ketik <span className="font-mono font-bold text-signal-danger-600">HAPUS</span>{" "}
                  atau plat{" "}
                  <span className="font-mono font-bold text-signal-ink">{deleteTarget.plate}</span>{" "}
                  untuk verifikasi:
                </label>
                <input
                  type="text"
                  value={deleteConfirmText}
                  onChange={(e) => setDeleteConfirmText(e.target.value)}
                  placeholder="Ketik HAPUS"
                  className="h-10 w-full rounded-lg border border-red-200 px-3 font-mono text-[13px] uppercase focus:border-signal-danger-600 focus:outline-none"
                />
              </div>

              <label className="flex items-start gap-2 text-[11.5px] text-signal-ink cursor-pointer">
                <input
                  type="checkbox"
                  checked={deleteVerifiedCheck}
                  onChange={(e) => setDeleteVerifiedCheck(e.target.checked)}
                  className="mt-0.5 shrink-0"
                />
                <span>
                  Saya telah memverifikasi bahwa pengajuan ini tidak penting dan tidak memengaruhi
                  transaksi lunas.
                </span>
              </label>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={deletingTx}
                  onClick={() => setDeleteTarget(null)}
                >
                  Batal
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="danger"
                  loading={deletingTx}
                  disabled={
                    deletingTx ||
                    !deleteVerifiedCheck ||
                    (deleteConfirmText.trim().toUpperCase().replace(/\s+/g, "") !== "HAPUS" &&
                      deleteConfirmText.trim().toUpperCase().replace(/\s+/g, "") !==
                        deleteTarget.plate.trim().toUpperCase().replace(/\s+/g, ""))
                  }
                  onClick={() => void handleConfirmDeleteTx()}
                >
                  <Trash2 className="h-3.5 w-3.5 inline mr-1" />
                  Hapus Permanen
                </Button>
              </div>
            </Card>
          </div>
        )}
      </div>
    </AuthGuard>
  );
}
