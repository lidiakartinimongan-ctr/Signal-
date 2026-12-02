"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  MessageSquareMore,
  Pencil,
  QrCode,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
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
  notifyLocalChatUpdate,
  notifyLocalTransactionUpdate,
  subscribeAdminLiveChats,
} from "@/lib/firebase/firestore";
import { formatRupiah } from "@/lib/utils/formatRupiah";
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

const DS_STATUS_TEXT: Record<string, string> = {
  MENUNGGU_VERIFIKASI_ADMIN: "Menunggu Verifikasi Petugas",
  TERVERIFIKASI_SIAP_BAYAR: "Sudah Terverifikasi & Siap Bayar",
  PERLU_REVISI: "Perlu Revisi Data",
  DITOLAK: "Ditolak",
};

const DELIVERY_STATUS_TEXT: Record<string, string> = {
  DIPROSES: "Sedang Diproses",
  DIKIRIM: "Dalam Pengiriman",
  SIAP_DIAMBIL: "Siap Diambil di Samsat",
  SELESAI: "Selesai / Diterima",
};

function buildAdminReplyTemplates(ownerName: string, latestTx?: Transaction) {
  const name = ownerName || "Warga";

  const statusReply = latestTx
    ? latestTx.payment.status === "LUNAS"
      ? `Halo ${name}, pengajuan DS kendaraan ${latestTx.plate} sudah diverifikasi dan pembayaran telah LUNAS. Silakan unduh e-TBPKP Anda atau pantau pengesahan di menu Lacak.`
      : `Halo ${name}, status pengajuan DS kendaraan ${latestTx.plate} saat ini: ${
          DS_STATUS_TEXT[latestTx.submissionStatus] || latestTx.submissionStatus
        }.${
          latestTx.ds?.revisionReason
            ? ` Catatan revisi: ${latestTx.ds.revisionReason}.`
            : " Silakan cek detailnya di menu Transaksi atau lanjutkan pembayaran di menu Bayar."
        }`
    : `Halo ${name}, saat ini pengajuan Data DS Anda belum masuk atau sedang dalam proses pemeriksaan petugas. Pastikan formulir Data DS dan data kendaraan sudah dikirim dengan lengkap.`;

  const midtransReply = latestTx
    ? latestTx.payment.status === "LUNAS"
      ? `Halo ${name}, pembayaran pajak kendaraan ${latestTx.plate} melalui Midtrans sudah tercatat LUNAS. Dokumen e-TBPKP sudah tersedia di aplikasi.`
      : `Halo ${name}, untuk pembayaran pajak ${latestTx.plate} via Midtrans, silakan buka menu Bayar lalu pilih metode QRIS atau Virtual Account (VA) sebelum batas waktu berakhir. Jika saldo sudah terpotong, silakan tunggu 1–2 menit lalu muat ulang halaman.`
    : `Halo ${name}, untuk pembayaran melalui Midtrans silakan selesaikan pengajuan Data DS terlebih dahulu. Setelah terverifikasi, masuk ke menu Bayar dan pilih QRIS atau Virtual Account sebelum kedaluwarsa.`;

  const resiReply =
    latestTx?.delivery?.resi
      ? `Halo ${name}, nomor resi pengiriman TBPKP fisik kendaraan ${latestTx.plate} adalah ${latestTx.delivery.resi} (status: ${
          DELIVERY_STATUS_TEXT[latestTx.delivery.status] || latestTx.delivery.status
        }). Anda dapat memantaunya secara berkala di menu Lacak.`
      : latestTx?.delivery?.option === "AMBIL_SAMSAT"
      ? `Halo ${name}, untuk kendaraan ${latestTx.plate} Anda memilih opsi Ambil di Samsat sehingga tidak menggunakan nomor resi kurir. Silakan tunjukkan e-TBPKP / QR pengesahan di loket Samsat.`
      : `Halo ${name}, pengiriman TBPKP fisik Anda saat ini masih disiapkan oleh petugas dan nomor resi akan segera diperbarui. Silakan pantau secara berkala melalui menu Lacak.`;

  return [
    {
      id: "tpl-ds",
      label: "Jawaban Status DS",
      text: statusReply,
    },
    {
      id: "tpl-midtrans",
      label: "Jawaban Bantuan Midtrans",
      text: midtransReply,
    },
    {
      id: "tpl-resi",
      label: "Jawaban Nomor Resi TBPKP",
      text: resiReply,
    },
  ];
}

type AdminTab = "VERIFIKASI" | "PENGIRIMAN" | "LIVE_CHAT" | "AUDIT";

export default function AdminPage() {
  const { user } = useAuth();
  const showToast = useAppStore((s) => s.showToast);

  const [tab, setTab] = useState<AdminTab>("VERIFIKASI");
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Staff online presence
  const [isOnline, setIsOnline] = useState(true);

  // Realtime Live Chats
  const [liveChats, setLiveChats] = useState<LiveChatThread[]>([]);
  const [activeChatUid, setActiveChatUid] = useState<string | null>(null);
  const [chatInput, setChatInput] = useState("");
  const [sendingChat, setSendingChat] = useState(false);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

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

  const activeChat = liveChats.find((c) => c.uid === activeChatUid) || null;

  useEffect(() => {
    if (activeChat) {
      chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [activeChat]);

  const loadOverview = useCallback(async () => {
    if (!isStaff) return;
    setLoading(true);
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
      setError(e instanceof Error ? e.message : "Gagal memuat dashboard Admin");
    } finally {
      setLoading(false);
    }
  }, [isStaff]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const handleOpenChat = async (uid: string) => {
    setActiveChatUid(uid);
    const target = liveChats.find((c) => c.uid === uid);
    if (target?.unreadByAdmin) {
      try {
        const token = await getAuthToken();
        await fetch("/api/chat", {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ targetUid: uid }),
        });
        notifyLocalChatUpdate();
      } catch {
        // ignore
      }
    }
  };

  const sendChatReplyText = async (messageText: string, clearInput = false) => {
    const trimmed = messageText.trim();
    if (!activeChat || !trimmed || sendingChat) return;
    setSendingChat(true);
    try {
      const token = await getAuthToken();
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          targetUid: activeChat.uid,
          message: trimmed,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Gagal membalas chat");
      if (json.chat) {
        const updated = json.chat as LiveChatThread;
        setLiveChats((prev) =>
          prev.map((c) => (c.uid === updated.uid ? updated : c))
        );
      }
      if (clearInput) setChatInput("");
      notifyLocalChatUpdate();
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Gagal mengirim balasan.");
    } finally {
      setSendingChat(false);
    }
  };

  const handleSendChatReply = async (e: React.FormEvent) => {
    e.preventDefault();
    await sendChatReplyText(chatInput, true);
  };

  const activeUserLatestTx = useMemo(() => {
    if (!activeChat || !data?.transactions) return undefined;
    return data.transactions.find((tx) => tx.ownerUid === activeChat.uid);
  }, [activeChat, data?.transactions]);

  const adminReplyTemplates = useMemo(() => {
    if (!activeChat) return [];
    return buildAdminReplyTemplates(activeChat.ownerName, activeUserLatestTx);
  }, [activeChat, activeUserLatestTx]);

  const handleVerifyDs = async (txId: string, decision: "APPROVE" | "REVISION") => {
    const edit = taxEdits[txId];
    if (decision === "REVISION" && !edit?.revision.trim()) {
      showToast("warning", "Isi alasan revisi untuk wajib pajak terlebih dahulu.");
      return;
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
          pkb: edit ? Number(edit.pkb) : undefined,
          opsen: edit ? Number(edit.opsen) : undefined,
          swdkllj: edit ? Number(edit.swdkllj) : undefined,
          adminNote: edit?.note,
          revisionReason: edit?.revision,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal memproses verifikasi DS");

      notifyLocalTransactionUpdate();
      await loadOverview();
      showToast(
        "success",
        decision === "APPROVE"
          ? "DS disetujui & tagihan siap dibayar oleh wajib pajak."
          : "Permintaan revisi dikirim ke wajib pajak."
      );
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Gagal verifikasi DS.");
    } finally {
      setBusyId(null);
    }
  };

  const handleUpdateDelivery = async (txId: string) => {
    const edit = deliveryEdits[txId];
    if (!edit) return;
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
          status: edit.status,
          resi: edit.resi,
          courierNote: edit.note,
          slaBreached: edit.slaBreached,
          handoverDelayHours: edit.slaBreached ? 24 : 0,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal memperbarui pengiriman");

      notifyLocalTransactionUpdate();
      await loadOverview();
      showToast("success", `Status pengiriman diperbarui ke ${edit.status}.`);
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

            {/* Navigasi Tab Admin */}
            <div className="grid grid-cols-4 gap-1.5 rounded-card bg-white p-1.5 border border-signal-line shadow-card">
              {(
                [
                  { id: "VERIFIKASI", label: "Verifikasi", icon: ClipboardCheck },
                  { id: "PENGIRIMAN", label: "Kirim", icon: Truck },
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
                    return (
                      <Card key={tx.id} className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="plate text-[15px]">{tx.plate}</span>
                            <p className="mt-1.5 text-[13px] font-bold text-signal-ink">
                              {tx.ownerName} • {tx.vehicleBrand}
                            </p>
                            <p className="font-mono text-[11px] text-signal-inkSoft">
                              NIK: {tx.ds?.nikMasked || "-"} • Rangka: ...{tx.ds?.chassisLast5 || "-"}
                            </p>
                            <p className="text-[11px] text-signal-inkSoft">
                              {tx.ds?.samsatRegion || "-"} • Kurir: {tx.delivery?.option || "-"}
                            </p>
                          </div>
                          <StatusBadge
                            variant={
                              tx.submissionStatus === "PERLU_REVISI"
                                ? "PERLU_REVISI"
                                : tx.submissionStatus === "SIAP_BAYAR"
                                ? "SIAP_BAYAR"
                                : "VERIFIKASI_ADMIN"
                            }
                          />
                        </div>

                        <div className="rounded-xl bg-signal-bg p-2.5 text-[11px] text-signal-inkSoft space-y-0.5">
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
                          <div>
                            <label className="block text-[10px] font-bold text-signal-inkSoft mb-1">
                              PKB (Rp)
                            </label>
                            <input
                              type="number"
                              value={edit.pkb}
                              onChange={(e) =>
                                setTaxEdits((p) => ({
                                  ...p,
                                  [tx.id]: { ...edit, pkb: e.target.value },
                                }))
                              }
                              className="h-9 w-full rounded-lg border border-signal-line px-2 font-mono text-[12px]"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-bold text-signal-inkSoft mb-1">
                              Opsen (Rp)
                            </label>
                            <input
                              type="number"
                              value={edit.opsen}
                              onChange={(e) =>
                                setTaxEdits((p) => ({
                                  ...p,
                                  [tx.id]: { ...edit, opsen: e.target.value },
                                }))
                              }
                              className="h-9 w-full rounded-lg border border-signal-line px-2 font-mono text-[12px]"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-bold text-signal-inkSoft mb-1">
                              SWDKLLJ (Rp)
                            </label>
                            <input
                              type="number"
                              value={edit.swdkllj}
                              onChange={(e) =>
                                setTaxEdits((p) => ({
                                  ...p,
                                  [tx.id]: { ...edit, swdkllj: e.target.value },
                                }))
                              }
                              className="h-9 w-full rounded-lg border border-signal-line px-2 font-mono text-[12px]"
                            />
                          </div>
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
                          onChange={(e) =>
                            setTaxEdits((p) => ({
                              ...p,
                              [tx.id]: { ...edit, revision: e.target.value },
                            }))
                          }
                          placeholder="Alasan revisi (wajib diisi jika meminta revisi)..."
                          className="h-10 w-full rounded-lg border border-red-200 px-3 text-[12px]"
                        />

                        <div className="grid grid-cols-2 gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="primary"
                            loading={busyId === tx.id}
                            onClick={() => void handleVerifyDs(tx.id, "APPROVE")}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5 inline mr-1" />
                            Setujui &amp; Tagih
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="danger"
                            loading={busyId === tx.id}
                            onClick={() => void handleVerifyDs(tx.id, "REVISION")}
                          >
                            <XCircle className="h-3.5 w-3.5 inline mr-1" />
                            Minta Revisi
                          </Button>
                        </div>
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
                      <Card key={tx.id} className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="plate text-[15px]">{tx.plate}</span>
                            <p className="mt-1 text-[13px] font-bold text-signal-ink">
                              {tx.ownerName} • {formatRupiah(tx.bill.total)}
                            </p>
                            <p className="text-[11px] text-signal-inkSoft">
                              {tx.delivery.courier} ({tx.delivery.option}) • {tx.delivery.address}
                            </p>
                          </div>
                          <StatusBadge variant="LUNAS" />
                        </div>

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
                              onClick={() => {
                                setTab("LIVE_CHAT");
                                void handleOpenChat(tx.ownerUid);
                              }}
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
                          <div>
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
                              className="h-10 w-full rounded-lg border border-signal-line bg-white px-2 text-[12px]"
                            >
                              {DELIVERY_STEPS.map((s) => (
                                <option key={s.status} value={s.status}>
                                  {s.title}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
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
                              className="h-10 w-full rounded-lg border border-signal-line px-2.5 font-mono text-[12px]"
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

                        <label className="flex items-center gap-2 text-[12px] text-signal-inkSoft cursor-pointer">
                          <input
                            type="checkbox"
                            checked={edit.slaBreached}
                            onChange={(e) =>
                              setDeliveryEdits((p) => ({
                                ...p,
                                [tx.id]: { ...edit, slaBreached: e.target.checked },
                              }))
                            }
                          />
                          Tandai keterlambatan handover &gt;24 jam (e-TBPKP tetap aktif)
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

            {/* TAB 3: LIVE CHAT CS REALTIME */}
            {tab === "LIVE_CHAT" && (
              <div className="space-y-3">
                {!activeChat ? (
                  liveChats.length === 0 ? (
                    <Card className="py-6 text-center text-[13px] text-signal-inkSoft">
                      Belum ada percakapan Customer Service dari wajib pajak.
                    </Card>
                  ) : (
                    liveChats.map((chat) => (
                      <Card
                        key={chat.uid}
                        className={cn(
                          "cursor-pointer transition-all hover:border-signal-blue-500",
                          chat.unreadByAdmin && "border-2 border-signal-blue-700 bg-signal-blue-50/40"
                        )}
                      >
                        <button
                          type="button"
                          onClick={() => void handleOpenChat(chat.uid)}
                          className="w-full text-left flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-[14px] font-bold text-signal-ink truncate">
                                {chat.ownerName}
                              </span>
                              {chat.unreadByAdmin && (
                                <span className="rounded-badge bg-signal-danger-600 px-2 py-0.5 text-[9px] font-extrabold text-white">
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
                          <span className="rounded-lg bg-signal-blue-700 px-2.5 py-1.5 text-[11px] font-bold text-white shrink-0">
                            Balas
                          </span>
                        </button>
                      </Card>
                    ))
                  )
                ) : (
                  <Card className="p-0 overflow-hidden">
                    <div className="flex items-center justify-between bg-signal-blue-700 px-3 py-2.5 text-white">
                      <div className="flex items-center gap-2 min-w-0">
                        <button
                          type="button"
                          onClick={() => setActiveChatUid(null)}
                          aria-label="Kembali ke daftar chat"
                          className="rounded-lg p-1 hover:bg-white/15"
                        >
                          <ArrowLeft className="h-4 w-4" />
                        </button>
                        <div className="min-w-0">
                          <p className="text-[14px] font-bold truncate">{activeChat.ownerName}</p>
                          <p className="text-[10px] text-blue-100 truncate">
                            {activeChat.ownerEmail || activeChat.uid}
                          </p>
                        </div>
                      </div>
                      <span className="rounded-badge bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-200">
                        Realtime
                      </span>
                    </div>

                    <div className="h-72 overflow-y-auto bg-white p-3 space-y-2.5">
                      {activeChat.messages.map((m) => {
                        const fromStaff = m.senderRole !== "warga";
                        return (
                          <div
                            key={m.id}
                            className={cn(
                              "flex flex-col max-w-[85%]",
                              fromStaff ? "ml-auto items-end" : "mr-auto items-start"
                            )}
                          >
                            <span className="text-[10px] font-semibold text-signal-inkSoft mb-0.5">
                              {m.senderName}
                            </span>
                            <div
                              className={cn(
                                "rounded-2xl px-3 py-2 text-[12.5px] leading-snug",
                                fromStaff
                                  ? "bg-signal-blue-700 text-white rounded-br-sm"
                                  : "bg-signal-bg text-signal-ink border border-signal-line rounded-bl-sm"
                              )}
                            >
                              {m.attachment?.plate && (
                                <div className="mb-1 inline-flex items-center gap-1 rounded bg-white/20 px-1.5 py-0.5 font-mono text-[10px] font-bold">
                                  <FileText className="h-3 w-3" />
                                  {m.attachment.label || m.attachment.plate}
                                </div>
                              )}
                              <p className="whitespace-pre-wrap">{m.message}</p>
                            </div>
                            <span className="font-mono text-[9px] text-signal-inkFaint mt-0.5">
                              {new Date(m.createdAt).toLocaleTimeString("id-ID", {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </span>
                          </div>
                        );
                      })}
                      <div ref={chatEndRef} />
                    </div>

                    {/* Template Jawaban Cepat Petugas untuk 3 Pertanyaan Utama */}
                    <div className="border-t border-signal-line bg-signal-blue-50/60 px-2.5 py-2 space-y-1.5">
                      <p className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-signal-blue-900">
                        <Sparkles className="h-3 w-3 text-signal-gold-500" />
                        Template Jawaban Cepat
                      </p>
                      <div className="space-y-1.5 max-h-36 overflow-y-auto pr-0.5">
                        {adminReplyTemplates.map((tpl) => (
                          <div
                            key={tpl.id}
                            className="rounded-xl border border-signal-blue-100 bg-white px-2.5 py-2 shadow-xs space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-bold text-signal-blue-900">
                                {tpl.label}
                              </span>
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  disabled={sendingChat}
                                  onClick={() => setChatInput(tpl.text)}
                                  className="inline-flex items-center gap-1 rounded-md border border-signal-line bg-signal-bg px-2 py-0.5 text-[10px] font-semibold text-signal-ink hover:border-signal-blue-500"
                                >
                                  <Pencil className="h-2.5 w-2.5" />
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  disabled={sendingChat}
                                  onClick={() => void sendChatReplyText(tpl.text)}
                                  className="inline-flex items-center gap-1 rounded-md bg-signal-blue-700 px-2 py-0.5 text-[10px] font-bold text-white hover:bg-signal-blue-900 disabled:opacity-60"
                                >
                                  <Send className="h-2.5 w-2.5" />
                                  Kirim
                                </button>
                              </div>
                            </div>
                            <p className="text-[11px] text-signal-inkSoft line-clamp-2 leading-snug">
                              {tpl.text}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>

                    <form
                      onSubmit={handleSendChatReply}
                      className="flex items-center gap-2 border-t border-signal-line bg-signal-bg/50 p-2.5"
                    >
                      <input
                        type="text"
                        value={chatInput}
                        onChange={(e) => setChatInput(e.target.value)}
                        placeholder="Ketik balasan langsung ke wajib pajak..."
                        className="h-10 flex-1 rounded-xl border border-signal-line bg-white px-3 text-[13px] focus:border-signal-blue-500 focus:outline-none"
                      />
                      <Button
                        type="submit"
                        size="sm"
                        loading={sendingChat}
                        disabled={!chatInput.trim()}
                      >
                        <Send className="h-3.5 w-3.5" />
                      </Button>
                    </form>
                  </Card>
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
      </div>
    </AuthGuard>
  );
}
