"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  FileText,
  Headset,
  Loader2,
  Paperclip,
  Send,
  X,
} from "lucide-react";
import { ToastBanner } from "@/components/ui/toast";
import { useAuth } from "@/hooks/useAuth";
import { useLiveChat } from "@/hooks/useLiveChat";
import { useTransaction } from "@/hooks/useTransaction";
import { getAuthToken } from "@/lib/firebase/auth";
import { notifyLocalChatUpdate } from "@/lib/firebase/firestore";
import { useAppStore } from "@/store/appStore";
import { cn } from "@/lib/utils/cn";
import type { LiveChatThread } from "@/types/chat";

const QUICK_PROMPTS = [
  "Halo petugas, mohon cek status pengajuan DS saya.",
  "Saya butuh bantuan terkait pembayaran Midtrans.",
  "Mohon info nomor resi pengiriman TBPKP saya.",
];

export default function BantuanPage() {
  const { user, loading: authLoading } = useAuth();
  const isStaff = Boolean(
    user && (user.role === "admin" || user.role === "samsat" || user.role === "cs")
  );
  const { chat, presence, loading: chatLoading } = useLiveChat(isStaff ? undefined : user?.uid);
  const { transactions } = useTransaction(isStaff ? undefined : user?.uid);
  const showToast = useAppStore((s) => s.showToast);

  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [sendingPrompt, setSendingPrompt] = useState<string | null>(null);
  const [localChat, setLocalChat] = useState<LiveChatThread | null>(null);
  const [attachPickerOpen, setAttachPickerOpen] = useState(false);
  const [selectedTxId, setSelectedTxId] = useState<string>("");
  const endRef = useRef<HTMLDivElement | null>(null);

  const activeChat = useMemo(() => {
    if (!chat) return localChat;
    if (!localChat) return chat;
    if (chat.messages.length !== localChat.messages.length) {
      return chat.messages.length >= localChat.messages.length ? chat : localChat;
    }
    return chat.lastMessageAt >= localChat.lastMessageAt ? chat : localChat;
  }, [chat, localChat]);

  // Mark unread messages as read when user opens chat
  useEffect(() => {
    if (!user?.uid || !activeChat?.unreadByUser) return;
    void (async () => {
      try {
        const token = await getAuthToken();
        await fetch("/api/chat", {
          method: "PATCH",
          headers: { Authorization: `Bearer ${token}` },
        });
        notifyLocalChatUpdate();
      } catch {
        // ignore
      }
    })();
  }, [user?.uid, activeChat?.unreadByUser]);

  // Auto-scroll to latest message
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeChat?.messages.length]);

  const selectedTx = transactions.find((t) => t.id === selectedTxId) || null;
  const hasStartedChat = (activeChat?.messages.length || 0) > 0;

  const sendMessage = async (textToSend?: string) => {
    const text = (textToSend ?? input).trim();
    if (!text || sending || !user) return;
    if (!hasStartedChat && !textToSend) {
      showToast("info", "Pilih salah satu dari 3 pertanyaan cepat terlebih dahulu.");
      return;
    }
    setSending(true);
    if (textToSend) setSendingPrompt(textToSend);

    try {
      const token = await getAuthToken();
      if (!token) {
        throw new Error("Sesi login belum siap. Silakan muat ulang atau masuk kembali.");
      }
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          message: text,
          ...(selectedTx
            ? {
                attachment: {
                  plate: selectedTx.plate,
                  transactionId: selectedTx.id,
                  label: `${selectedTx.plate} (${selectedTx.submissionStatus.replace(/_/g, " ")})`,
                },
              }
            : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Gagal mengirim pesan");

      if (data.chat) {
        setLocalChat(data.chat as LiveChatThread);
      }
      if (!textToSend) setInput("");
      setSelectedTxId("");
      setAttachPickerOpen(false);
      notifyLocalChatUpdate();
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Gagal mengirim pesan.");
    } finally {
      setSending(false);
      setSendingPrompt(null);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen w-full md:py-2">
        <div className="phone-frame p-4 space-y-3">
          <div className="skeleton h-14 w-full rounded-card" />
          <div className="skeleton h-64 w-full rounded-card" />
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen w-full md:py-2">
        <div className="phone-frame items-center justify-center p-6 text-center space-y-3">
          <p className="text-[15px] font-bold text-signal-ink">
            Masuk terlebih dahulu untuk menghubungi Customer Service
          </p>
          <Link
            href="/login"
            className="inline-flex h-11 items-center justify-center rounded-button bg-signal-blue-700 px-5 text-[14px] font-semibold text-white"
          >
            Ke Halaman Masuk
          </Link>
        </div>
      </div>
    );
  }

  if (isStaff) {
    return (
      <div className="min-h-screen w-full md:py-2">
        <div className="phone-frame items-center justify-center p-6 text-center space-y-3">
          <Headset className="h-10 w-10 text-signal-blue-700 mx-auto" />
          <p className="text-[16px] font-bold text-signal-ink">
            Anda Masuk Sebagai Petugas / Admin Samsat
          </p>
          <p className="text-[13px] text-signal-inkSoft max-w-[290px]">
            Halaman chat pengguna hanya untuk Wajib Pajak. Kelola dan balas seluruh pesan
            pengguna melalui tab Live Chat di Portal Admin.
          </p>
          <Link
            href="/admin"
            className="inline-flex h-11 items-center justify-center rounded-button bg-signal-blue-700 px-5 text-[14px] font-semibold text-white"
          >
            Buka Live Chat di Portal Admin
          </Link>
        </div>
      </div>
    );
  }

  const messages = activeChat?.messages || [];

  return (
    <div className="min-h-screen w-full md:py-2">
      <div className="phone-frame bg-white">
        {/* Top Bar Customer Service sesuai desain SIGNAL */}
        <header className="sticky top-0 z-30 shrink-0 bg-signal-blue-700 text-white px-3 py-3 border-b-[3px] border-signal-gold-500">
          <div className="flex items-center gap-3">
            <Link
              href="/beranda"
              aria-label="Kembali ke Beranda"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg hover:bg-white/15 transition-colors"
            >
              <ArrowLeft className="h-5 w-5" />
            </Link>

            <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-signal-blue-700 shadow-sm">
              <Headset className="h-5 w-5" aria-hidden="true" />
              <span
                className={cn(
                  "absolute bottom-0 right-0 h-3 w-3 rounded-full ring-2 ring-signal-blue-700",
                  presence.online ? "bg-signal-success-600" : "bg-slate-400"
                )}
              />
            </div>

            <div className="min-w-0 flex-1">
              <h1 className="text-[16px] font-bold leading-tight truncate">
                Layanan Customer Service
              </h1>
              <p className="text-[11px] text-blue-100 truncate mt-0.5 flex items-center gap-1.5">
                <span
                  className={cn(
                    "inline-block h-2 w-2 rounded-full shrink-0",
                    presence.online ? "bg-emerald-400 animate-pulse" : "bg-slate-300"
                  )}
                />
                {presence.online
                  ? `Online • ${presence.staffName}`
                  : `Offline • Pesan dibalas saat petugas online`}
              </p>
            </div>
          </div>
        </header>

        <ToastBanner />

        {/* Area Percakapan */}
        <div className="flex-1 overflow-y-auto bg-white px-4 py-4">
          {chatLoading ? (
            <div className="space-y-3">
              <div className="skeleton h-14 w-3/4 rounded-2xl" />
              <div className="skeleton h-14 w-2/3 ml-auto rounded-2xl" />
            </div>
          ) : messages.length === 0 ? (
            <div className="flex h-full min-h-[380px] flex-col items-center justify-center text-center px-3">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-signal-blue-50 text-signal-blue-700 mb-3">
                <Headset className="h-7 w-7" />
              </div>
              <h2 className="text-[17px] font-bold text-signal-ink">
                Belum ada percakapan...
              </h2>
              <p className="mt-1.5 text-[13px] text-signal-inkSoft max-w-[290px] leading-relaxed">
                Pilih salah satu dari 3 pertanyaan di bawah untuk memulai percakapan dengan Petugas
                Samsat, lalu lanjutkan mengetik pesan sesuai kebutuhan Anda.
              </p>

              <div className="mt-5 w-full space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-signal-inkFaint">
                  Mulai Cepat
                </p>
                {QUICK_PROMPTS.map((prompt) => {
                  const isThisSending = sending && sendingPrompt === prompt;
                  return (
                    <button
                      key={prompt}
                      type="button"
                      disabled={sending}
                      onClick={() => void sendMessage(prompt)}
                      className={cn(
                        "w-full flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left text-[12px] font-medium transition-all cursor-pointer",
                        isThisSending
                          ? "border-signal-blue-700 bg-signal-blue-50 text-signal-blue-900"
                          : "border-signal-line bg-signal-bg/60 text-signal-blue-900 hover:bg-signal-blue-50 hover:border-signal-blue-500 active:scale-[0.99]"
                      )}
                    >
                      <span>{prompt}</span>
                      {isThisSending ? (
                        <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-signal-blue-700" />
                      ) : (
                        <Send className="h-3.5 w-3.5 shrink-0 text-signal-blue-700" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {messages.map((m) => {
                const fromStaff = m.senderRole !== "warga";
                return (
                  <div
                    key={m.id}
                    className={cn(
                      "flex flex-col max-w-[84%]",
                      fromStaff ? "mr-auto items-start" : "ml-auto items-end"
                    )}
                  >
                    <span className="mb-1 px-1 text-[10px] font-semibold text-signal-inkSoft">
                      {fromStaff ? `${m.senderName} • Petugas` : "Anda"}
                    </span>
                    <div
                      className={cn(
                        "rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed shadow-sm",
                        fromStaff
                          ? "bg-signal-blue-50 text-signal-ink border border-signal-blue-100 rounded-bl-sm"
                          : "bg-signal-blue-700 text-white rounded-br-sm"
                      )}
                    >
                      {m.attachment?.plate && (
                        <div
                          className={cn(
                            "mb-1.5 inline-flex items-center gap-1 rounded-lg px-2 py-0.5 font-mono text-[10px] font-bold",
                            fromStaff
                              ? "bg-white text-signal-blue-700 border border-signal-blue-100"
                              : "bg-white/15 text-white"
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
              })}
              <div ref={endRef} />
            </div>
          )}
        </div>

        {/* Picker Lampiran Transaksi / Kendaraan */}
        {attachPickerOpen && (
          <div className="border-t border-signal-line bg-signal-bg px-3 py-2.5 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-bold text-signal-inkSoft">
              <span>Lampirkan Data Kendaraan / Transaksi:</span>
              <button
                type="button"
                onClick={() => setAttachPickerOpen(false)}
                className="text-signal-inkFaint hover:text-signal-ink"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            {transactions.length === 0 ? (
              <p className="text-[11px] text-signal-inkSoft">
                Belum ada kendaraan terdaftar.
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {transactions.map((tx) => (
                  <button
                    key={tx.id}
                    type="button"
                    onClick={() => {
                      setSelectedTxId(selectedTxId === tx.id ? "" : tx.id);
                      setAttachPickerOpen(false);
                    }}
                    className={cn(
                      "rounded-lg border px-2.5 py-1 font-mono text-[11px] font-bold",
                      selectedTxId === tx.id
                        ? "border-signal-blue-700 bg-signal-blue-700 text-white"
                        : "border-signal-line bg-white text-signal-ink"
                    )}
                  >
                    {tx.plate}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Bar Input Bawah ala Customer Service Live Chat */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage();
          }}
          className="sticky bottom-0 z-30 border-t border-signal-line bg-white px-3 py-2.5 pb-[calc(10px+env(safe-area-inset-bottom))]"
        >
          {selectedTx && (
            <div className="mb-2 flex items-center justify-between rounded-lg bg-signal-blue-50 px-2.5 py-1 text-[11px] font-semibold text-signal-blue-900">
              <span>Lampiran: {selectedTx.plate} (#{selectedTx.id.slice(-6)})</span>
              <button
                type="button"
                onClick={() => setSelectedTxId("")}
                aria-label="Hapus lampiran"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!hasStartedChat}
              onClick={() => setAttachPickerOpen((v) => !v)}
              aria-label="Lampirkan data kendaraan"
              className={cn(
                "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-colors",
                !hasStartedChat
                  ? "border-signal-line bg-signal-bg text-signal-inkFaint cursor-not-allowed"
                  : selectedTx || attachPickerOpen
                  ? "border-signal-blue-700 bg-signal-blue-50 text-signal-blue-700"
                  : "border-signal-line text-signal-blue-700 hover:bg-signal-bg"
              )}
            >
              <Paperclip className="h-4 w-4" />
            </button>

            <input
              type="text"
              value={input}
              disabled={!hasStartedChat}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                hasStartedChat
                  ? "Ketik pesan Anda..."
                  : "Pilih salah satu pertanyaan di atas dulu..."
              }
              className={cn(
                "h-10 flex-1 rounded-xl border border-signal-line px-3.5 text-[14px] placeholder:text-signal-inkFaint focus:border-signal-blue-500 focus:outline-none",
                !hasStartedChat && "bg-signal-bg text-signal-inkFaint cursor-not-allowed"
              )}
            />

            <button
              type="submit"
              disabled={!hasStartedChat || !input.trim() || sending}
              aria-label="Kirim pesan"
              className={cn(
                "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors",
                hasStartedChat && input.trim() && !sending
                  ? "bg-signal-blue-700 text-white hover:bg-signal-blue-900"
                  : "bg-signal-bg text-signal-inkFaint cursor-not-allowed"
              )}
            >
              <Send className="h-4 w-4" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
