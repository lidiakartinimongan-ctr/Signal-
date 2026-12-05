"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, ShieldCheck, User, X } from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { useAuth } from "@/hooks/useAuth";
import { useAppStore } from "@/store/appStore";
import type { Transaction } from "@/types/transaction";

export function Header({ transaction }: { transaction: Transaction | null }) {
  const pathname = usePathname();
  const { user } = useAuth();
  const notifications = useAppStore((s) => s.notifications);
  const markAllNotificationsRead = useAppStore((s) => s.markAllNotificationsRead);
  const [notifOpen, setNotifOpen] = useState(false);

  const unreadNotifCount = notifications.filter((n) => !n.read).length;
  const isStaff =
    user && (user.role === "admin" || user.role === "samsat" || user.role === "cs");
  const isAdminView = pathname.startsWith("/admin");

  const handleToggleNotif = () => {
    const next = !notifOpen;
    setNotifOpen(next);
    if (next && unreadNotifCount > 0) {
      markAllNotificationsRead();
    }
  };

  return (
    <header className="sticky top-0 z-30 shrink-0 bg-signal-blue-700 text-white border-b-[3px] border-signal-gold-500">
      <div className="flex h-[60px] items-center justify-between px-3.5 gap-2">
        <Link
          href={isStaff ? "/admin" : "/beranda"}
          className="flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-gold-500 rounded-lg min-w-0"
          aria-label={isStaff ? "Portal Admin SIGNAL+" : "Beranda SIGNAL+"}
        >
          <BrandLogo size="sm" />
          <div className="leading-tight truncate">
            <div className="flex items-center gap-1.5">
              <span className="text-[15px] font-extrabold tracking-tight">SIGNAL+</span>
              {isStaff && (
                <span className="rounded bg-signal-gold-500 px-1.5 py-0.5 text-[9px] font-bold text-signal-blue-900">
                  PETUGAS
                </span>
              )}
            </div>
            <p className="text-[10px] text-blue-100/90 leading-none mt-0.5 truncate">
              Samsat Digital Nasional Plus
            </p>
          </div>
        </Link>

        <div className="flex items-center gap-1.5 shrink-0">
          {isStaff && !isAdminView && (
            <Link
              href="/admin"
              className="inline-flex h-9 items-center gap-1 rounded-lg bg-signal-gold-500 px-2.5 text-[11px] font-bold text-signal-blue-900 shadow-sm hover:opacity-95"
              aria-label="Portal Admin Samsat"
            >
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>ADMIN</span>
            </Link>
          )}

          <button
            type="button"
            onClick={handleToggleNotif}
            aria-label="Notifikasi"
            aria-expanded={notifOpen}
            className="relative flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 hover:bg-white/20 transition-colors"
          >
            <Bell className="h-4 w-4" aria-hidden="true" />
            {unreadNotifCount > 0 && (
              <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-signal-danger-600 ring-2 ring-signal-blue-700" />
            )}
          </button>

          <Link
            href="/profil"
            aria-label="Profil, Pengaturan, dan Keluar"
            data-testid="header-profile-link"
            className="flex h-9 items-center gap-1 rounded-lg bg-white text-signal-blue-700 px-2.5 text-[11px] font-extrabold shadow-sm hover:bg-blue-50 transition-colors"
          >
            <User className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Profil</span>
          </Link>
        </div>
      </div>

      {notifOpen && (
        <div
          role="dialog"
          aria-label="Panel Notifikasi"
          className="absolute left-3 right-3 top-[66px] z-50 rounded-card border border-signal-line bg-white p-3.5 text-signal-ink shadow-modal"
        >
          <div className="flex items-center justify-between pb-2 border-b border-signal-line">
            <span className="text-[13px] font-bold">Notifikasi Realtime</span>
            <div className="flex items-center gap-2">
              {transaction && (
                <span className="font-mono text-[11px] text-signal-inkSoft">
                  {transaction.plate}
                </span>
              )}
              <button
                type="button"
                onClick={() => setNotifOpen(false)}
                aria-label="Tutup panel notifikasi"
                className="rounded-md p-0.5 text-signal-inkSoft hover:bg-slate-100 hover:text-signal-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="mt-2 max-h-56 space-y-2 overflow-y-auto">
            {notifications.length === 0 ? (
              <p className="py-3 text-center text-[12px] text-signal-inkSoft">
                Belum ada notifikasi baru. Status pengajuan &amp; pembayaran tampil realtime.
              </p>
            ) : (
              notifications.map((n) => {
                const content = (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-signal-blue-900">{n.title}</span>
                      <span className="text-[10px] text-signal-inkFaint shrink-0">{n.at}</span>
                    </div>
                    <p className="mt-0.5 text-signal-inkSoft leading-snug">{n.body}</p>
                  </>
                );
                return n.href ? (
                  <Link
                    key={n.id}
                    href={n.href}
                    onClick={() => setNotifOpen(false)}
                    className="block rounded-lg bg-signal-blue-50/70 p-2.5 text-[12px] hover:bg-signal-blue-100/70 transition-colors"
                  >
                    {content}
                  </Link>
                ) : (
                  <div
                    key={n.id}
                    className="rounded-lg bg-signal-blue-50/70 p-2.5 text-[12px]"
                  >
                    {content}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </header>
  );
}
