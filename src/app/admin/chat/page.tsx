"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ChevronDown,
  FileText,
  Headset,
  MessageSquareMore,
  Pencil,
  Send,
  ShieldAlert,
  Sparkles,
  User,
} from "lucide-react";
import { ToastBanner } from "@/components/ui/toast";
import { useAuth } from "@/hooks/useAuth";
import { getAuthToken } from "@/lib/firebase/auth";
import { notifyLocalChatUpdate, subscribeAdminLiveChats } from "@/lib/firebase/firestore";
import { cn } from "@/lib/utils/cn";
import { useAppStore } from "@/store/appStore";
import type { LiveChatThread } from "@/types/chat";
import type { Transaction } from "@/types/transaction";

const DS_STATUS_TEXT: Record<string, string> = {
  MENUNGGU_VERIFIKASI_ADMIN: "Menunggu Verifikasi Petugas",
  TERVERIFIKASI_SIAP_BAYAR: "Sudah Terverifikasi & Siap Bayar",
  PERLU_REVISI: "Perlu Revisi Data",
  DITOLAK: "Ditolak",
};

const DELIVERY_STATUS_TEXT: Record<string, string> = {
  DIPROSES: "Sedang Diproses",
  DICETAK: "Dicetak & Dikemas",
  DISERAHKAN_KURIR: "Diserahkan ke Kurir",
  DALAM_PERJALANAN: "Dalam Perjalanan",
  TIBA: "Tiba di Rumah",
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
    { id: "tpl-ds", label: "Jawaban Status DS", text: statusReply },
    { id: "tpl-midtrans", label: "Jawaban Bantuan Midtrans", text: midtransReply },
    { id: "tpl-resi", label: "Jawaban Nomor Resi TBPKP", text: resiReply },
  ];
}

function AdminLiveChatContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const targetUid = searchParams.get("uid");

  const { user, loading: authLoading } = useAuth();
  const showToast = useAppStore((s) => s.showToast);

  const isStaff = Boolean(
    user && (user.role === "admin" || user.role === "samsat" || user.role === "cs")
  );

  const [liveChats, setLiveChats] = useState<LiveChatThread[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [sending, setSending] = useState(false);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);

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
        // ignore
      }
    },
    [isStaff]
  );

  useEffect(() => {
    if (!isStaff) return;
    void pushPresence(true);
    const hb = setInterval(() => void pushPresence(true), 30_000);
    return () => clearInterval(hb);
  }, [isStaff, pushPresence]);

  useEffect(() => {
    if (!isStaff) return;
    return subscribeAdminLiveChats(setLiveChats);
  }, [isStaff]);

  useEffect(() => {
    if (!isStaff) return;
    let active = true;
    void (async () => {
      try {
        const token = await getAuthToken();
        if (!token) return;
        const res = await fetch("/api/admin/sla", {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
        });
        if (res.ok && active) {
          const json = (await res.json()) as { transactions?: Transaction[] };
          setTransactions(json.transactions || []);
        }
      } catch {
        // ignore
      }
    })();
    return () => {
      active = false;
    };
  }, [isStaff]);

  const activeChat = useMemo(
    () => (targetUid ? liveChats.find((c) => c.uid === targetUid) || null : null),
    [liveChats, targetUid]
  );

  useEffect(() => {
    if (!isStaff || !activeChat?.unreadByAdmin) return;
    void (async () => {
      try {
        const token = await getAuthToken();
        await fetch("/api/chat", {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ targetUid: activeChat.uid }),
        });
        notifyLocalChatUpdate();
      } catch {
        // ignore
      }
    })();
  }, [isStaff, activeChat?.uid, activeChat?.unreadByAdmin]);

  useEffect(() => {
    if (activeChat?.messages.length) {
      endRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [activeChat?.messages.length]);

  const activeUserLatestTx = useMemo(() => {
    if (!activeChat) return undefined;
    return transactions.find((tx) => tx.ownerUid === activeChat.uid);
  }, [activeChat, transactions]);

  const adminReplyTemplates = useMemo(() => {
    if (!activeChat) return [];
    return buildAdminReplyTemplates(activeChat.ownerName, activeUserLatestTx);
  }, [activeChat, activeUserLatestTx]);

  const sendReply = async (textOverride?: string) => {
    const trimmed = (textOverride ?? chatInput).trim();
    if (!activeChat || !trimmed || sending) return;
    setSending(true);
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
      if (!res.ok) throw new Error(json.error || "Gagal mengirim balasan");
      if (json.chat) {
        const updated = json.chat as LiveChatThread;
        setLiveChats((prev) => prev.map((c) => (c.uid === updated.uid ? updated : c)));
      }
      if (!textOverride) setChatInput("");
      setTemplatesOpen(false);
      notifyLocalChatUpdate();
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Gagal mengirim balasan.");
    } finally {
      setSending(false);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen w-full md:py-2">
        <div className="phone-frame p-4 space-y-3">
          <div className="skeleton h-14 w-full rounded-card" />
          <div className="skeleton h-80 w-full rounded-card" />
        </div>
      </div>
    );
  }

  if (!user || !isStaff) {
    return (
      <div className="min-h-screen w-full md:py-2">
        <div className="phone-frame items-center justify-center p-6 text-center space-y-3">
          <ShieldAlert className="h-10 w-10 text-signal-danger-600 mx-auto" />
          <p className="text-[15px] font-bold text-signal-ink">
            Halaman Live Chat Petugas Samsat
          </p>
          <p className="text-[12.5px] text-signal-inkSoft max-w-[290px]">
            Hanya akun petugas (admin / samsat / cs) yang dapat membuka percakapan ini.
          </p>
          <Link
            href={user ? "/beranda" : "/login"}
            className="inline-flex h-11 items-center justify-center rounded-button bg-signal-blue-700 px-5 text-[14px] font-semibold text-white"
          >
            {user ? "Kembali ke Beranda" : "Masuk sebagai Petugas"}
          </Link>
        </div>
      </div>
    );
  }

  // Jika belum memilih percakapan (?uid= kosong), tampilkan daftar chat full-height
  if (!targetUid) {
    return (
      <div className="min-h-screen w-full md:py-2">
        <div className="phone-frame bg-white">
          <header className="sticky top-0 z-30 shrink-0 bg-signal-blue-700 text-white px-3 py-3 border-b-[3px] border-signal-gold-500">
            <div className="flex items-center gap-3">
              <Link
                href="/admin?tab=LIVE_CHAT"
                aria-label="Kembali ke Portal Admin"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg hover:bg-white/15 transition-colors"
              >
                <ArrowLeft className="h-5 w-5" />
              </Link>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-signal-blue-700">
                <MessageSquareMore className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <h1 className="text-[16px] font-bold leading-tight truncate">
                  Live Chat Wajib Pajak
                </h1>
                <p className="text-[11px] text-blue-100 truncate mt-0.5">
                  {liveChats.length} percakapan aktif
                </p>
              </div>
            </div>
          </header>

          <ToastBanner />

          <div className="flex-1 overflow-y-auto bg-signal-bg/40 p-3 space-y-2.5">
            {liveChats.length === 0 ? (
              <div className="flex h-full min-h-[360px] flex-col items-center justify-center text-center p-6 space-y-2">
                <Headset className="h-10 w-10 text-signal-inkFaint" />
                <p className="text-[14px] font-bold text-signal-ink">Belum Ada Percakapan</p>
                <p className="text-[12px] text-signal-inkSoft">
                  Pesan Live Chat dari wajib pajak akan tampil otomatis di sini.
                </p>
              </div>
            ) : (
              liveChats.map((chat) => (
                <button
                  key={chat.uid}
                  type="button"
                  onClick={() => router.push(`/admin/chat?uid=${encodeURIComponent(chat.uid)}`)}
                  className={cn(
                    "w-full text-left rounded-card border bg-white p-3.5 shadow-card flex items-center justify-between gap-2.5 hover:border-signal-blue-500 transition-colors",
                    chat.unreadByAdmin
                      ? "border-2 border-signal-blue-700 bg-signal-blue-50/40"
                      : "border-signal-line"
                  )}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[14px] font-bold text-signal-ink truncate">
                        {chat.ownerName}
                      </span>
                      {chat.unreadByAdmin && (
                        <span className="rounded-badge bg-signal-danger-600 px-2 py-0.5 text-[9px] font-extrabold text-white shrink-0">
                          BARU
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
                    Buka
                  </span>
                </button>
              ))
            )}
          </div>
        </div>
      </div>
    );
  }

  const messages = activeChat?.messages || [];

  return (
    <div className="min-h-screen w-full md:py-2">
      <div className="phone-frame bg-white">
        {/* Top Bar Full-Screen Live Chat Admin (mirip halaman Bantuan pengguna) */}
        <header className="sticky top-0 z-30 shrink-0 bg-signal-blue-700 text-white px-3 py-3 border-b-[3px] border-signal-gold-500">
          <div className="flex items-center gap-2.5">
            <Link
              href="/admin?tab=LIVE_CHAT"
              aria-label="Kembali ke Portal Admin"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg hover:bg-white/15 transition-colors"
            >
              <ArrowLeft className="h-5 w-5" />
            </Link>

            <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-signal-blue-700 shadow-sm">
              <User className="h-5 w-5" aria-hidden="true" />
              <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full ring-2 ring-signal-blue-700 bg-signal-success-600" />
            </div>

            <div className="min-w-0 flex-1">
              <h1 className="text-[15px] font-bold leading-tight truncate">
                {activeChat?.ownerName || "Memuat percakapan..."}
              </h1>
              <p className="text-[11px] text-blue-100 truncate mt-0.5">
                {activeChat?.ownerEmail || targetUid}
              </p>
            </div>

            <Link
              href="/admin/chat"
              className="rounded-lg bg-white/15 px-2.5 py-1.5 text-[10.5px] font-bold text-white hover:bg-white/25 shrink-0"
            >
              Daftar Chat
            </Link>
          </div>
        </header>

        <ToastBanner />

        {/* Area Percakapan Luas Penuh Layar */}
        <div className="flex-1 overflow-y-auto bg-white px-4 py-4 space-y-3">
          {!activeChat ? (
            <div className="space-y-3">
              <div className="skeleton h-14 w-3/4 rounded-2xl" />
              <div className="skeleton h-14 w-2/3 ml-auto rounded-2xl" />
            </div>
          ) : messages.length === 0 ? (
            <div className="flex h-full min-h-[360px] flex-col items-center justify-center text-center px-3 space-y-2">
              <Headset className="h-10 w-10 text-signal-blue-700" />
              <p className="text-[15px] font-bold text-signal-ink">Belum ada pesan</p>
              <p className="text-[12.5px] text-signal-inkSoft max-w-[280px]">
                Gunakan kolom di bawah atau tombol Template untuk menyapa wajib pajak.
              </p>
            </div>
          ) : (
            messages.map((m) => {
              const fromStaff = m.senderRole !== "warga";
              return (
                <div
                  key={m.id}
                  className={cn(
                    "flex flex-col max-w-[85%]",
                    fromStaff ? "ml-auto items-end" : "mr-auto items-start"
                  )}
                >
                  <span className="mb-1 px-1 text-[10px] font-semibold text-signal-inkSoft">
                    {fromStaff ? `${m.senderName} • Petugas` : activeChat.ownerName}
                  </span>
                  <div
                    className={cn(
                      "rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed shadow-sm",
                      fromStaff
                        ? "bg-signal-blue-700 text-white rounded-br-sm"
                        : "bg-signal-bg text-signal-ink border border-signal-line rounded-bl-sm"
                    )}
                  >
                    {m.attachment?.plate && (
                      <div
                        className={cn(
                          "mb-1.5 inline-flex items-center gap-1 rounded-lg px-2 py-0.5 font-mono text-[10px] font-bold",
                          fromStaff
                            ? "bg-white/15 text-white"
                            : "bg-white text-signal-blue-700 border border-signal-blue-100"
                        )}
                      >
                        <FileText className="h-3 w-3" />
                        {m.attachment.label || m.attachment.plate}
                      </div>
                    )}
                    <p className="whitespace-pre-wrap break-words">{m.message}</p>
                  </div>
                  <span className="mt-1 px-1 font-mono text-[10px] text-signal-inkFaint">
                    {new Date(m.createdAt).toLocaleTimeString("id-ID", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
              );
            })
          )}
          <div ref={endRef} />
        </div>

        {/* Drawer Template Jawaban Cepat (bisa dibuka/tutup agar area baca tetap luas) */}
        {templatesOpen && activeChat && (
          <div className="border-t border-signal-line bg-signal-blue-50/70 px-3 py-2.5 space-y-2 max-h-60 overflow-y-auto">
            <div className="flex items-center justify-between">
              <p className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-signal-blue-900">
                <Sparkles className="h-3.5 w-3.5 text-signal-gold-500" />
                Template Jawaban Cepat
              </p>
              <button
                type="button"
                onClick={() => setTemplatesOpen(false)}
                className="inline-flex items-center gap-0.5 text-[11px] font-bold text-signal-inkSoft hover:text-signal-ink"
              >
                <ChevronDown className="h-3.5 w-3.5" />
                Tutup
              </button>
            </div>
            <div className="space-y-1.5">
              {adminReplyTemplates.map((tpl) => (
                <div
                  key={tpl.id}
                  className="rounded-xl border border-signal-blue-100 bg-white px-2.5 py-2 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11.5px] font-bold text-signal-blue-900">
                      {tpl.label}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={sending}
                        onClick={() => {
                          setChatInput(tpl.text);
                          setTemplatesOpen(false);
                        }}
                        className="inline-flex items-center gap-1 rounded-md border border-signal-line bg-signal-bg px-2 py-0.5 text-[10.5px] font-semibold text-signal-ink hover:border-signal-blue-500"
                      >
                        <Pencil className="h-2.5 w-2.5" />
                        Edit
                      </button>
                      <button
                        type="button"
                        disabled={sending}
                        onClick={() => void sendReply(tpl.text)}
                        className="inline-flex items-center gap-1 rounded-md bg-signal-blue-700 px-2 py-0.5 text-[10.5px] font-bold text-white hover:bg-signal-blue-900 disabled:opacity-60"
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
        )}

        {/* Bar Input Balasan di Bagian Bawah */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendReply();
          }}
          className="sticky bottom-0 z-30 border-t border-signal-line bg-white px-3 py-2.5 pb-[calc(10px+env(safe-area-inset-bottom))]"
        >
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!activeChat}
              onClick={() => setTemplatesOpen((v) => !v)}
              aria-label="Template Jawaban Cepat"
              title="Template Jawaban Cepat"
              className={cn(
                "flex h-10 shrink-0 items-center gap-1 rounded-xl border px-2.5 text-[11px] font-bold transition-colors",
                templatesOpen
                  ? "border-signal-blue-700 bg-signal-blue-50 text-signal-blue-700"
                  : "border-signal-line bg-signal-bg/60 text-signal-blue-700 hover:bg-signal-blue-50"
              )}
            >
              <Sparkles className="h-3.5 w-3.5 text-signal-gold-500" />
              <span>Template</span>
            </button>
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Ketik balasan ke wajib pajak..."
              className="h-10 min-w-0 flex-1 rounded-xl border border-signal-line bg-signal-bg/50 px-3 text-[13px] focus:border-signal-blue-500 focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              disabled={!activeChat || !chatInput.trim() || sending}
              aria-label="Kirim Balasan"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-signal-blue-700 text-white hover:bg-signal-blue-900 disabled:bg-signal-line disabled:text-signal-inkFaint transition-colors"
            >
              <Send className="h-4 w-4" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function AdminLiveChatPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen w-full md:py-2">
          <div className="phone-frame p-4 space-y-3">
            <div className="skeleton h-14 w-full rounded-card" />
            <div className="skeleton h-80 w-full rounded-card" />
          </div>
        </div>
      }
    >
      <AdminLiveChatContent />
    </Suspense>
  );
}
