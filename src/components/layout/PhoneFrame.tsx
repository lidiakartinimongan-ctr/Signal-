"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BellRing, ChevronRight } from "lucide-react";
import { Header } from "@/components/layout/Header";
import { BottomNav } from "@/components/layout/BottomNav";
import { FloatingCsButton } from "@/components/layout/FloatingCsButton";
import { ToastBanner } from "@/components/ui/toast";
import { useAuth } from "@/hooks/useAuth";
import { useLiveChat } from "@/hooks/useLiveChat";
import { useTransaction } from "@/hooks/useTransaction";
import { getDeliveryVerificationReminderState } from "@/lib/utils/deliveryReminder";
import { useAppStore } from "@/store/appStore";

export function PhoneFrame({
  children,
  hideChrome = false,
}: {
  children: React.ReactNode;
  hideChrome?: boolean;
}) {
  const pathname = usePathname();
  const { user } = useAuth();
  const isAdminView = pathname.startsWith("/admin");
  const isStaff = Boolean(
    user && (user.role === "admin" || user.role === "samsat" || user.role === "cs")
  );
  const hideUserNav = hideChrome || isAdminView || isStaff;

  const { transaction, transactions, setSelectedTxId } = useTransaction(
    isStaff ? undefined : user?.uid
  );
  const { unreadChatCount, presence } = useLiveChat(isStaff ? undefined : user?.uid);
  const addNotification = useAppStore((s) => s.addNotification);
  const showToast = useAppStore((s) => s.showToast);

  const [nowMs, setNowMs] = useState(() => Date.now());
  const notifiedOverdueRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (isStaff || !user?.uid) return;
    const timer = setInterval(() => setNowMs(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, [isStaff, user?.uid]);

  const overdueDeliveries = useMemo(() => {
    if (isStaff || !user?.uid) return [];
    return transactions
      .map((tx) => ({
        tx,
        reminder: getDeliveryVerificationReminderState(tx, nowMs),
      }))
      .filter((entry) => entry.reminder.overdue);
  }, [isStaff, user?.uid, transactions, nowMs]);

  useEffect(() => {
    if (isStaff || !user?.uid || overdueDeliveries.length === 0) return;
    overdueDeliveries.forEach(({ tx, reminder }) => {
      const key = `${tx.id}:${reminder.arrivedAt || ""}`;
      if (notifiedOverdueRef.current.has(key)) return;
      notifiedOverdueRef.current.add(key);
      const hoursText = Math.max(12, Math.floor(reminder.hoursElapsed));
      addNotification(
        "Pengingat Verifikasi TBPKP Fisik",
        `TBPKP ${tx.plate} tercatat Tiba di Rumah sejak ${hoursText} jam lalu dan belum Anda konfirmasi. Ketuk untuk verifikasi di halaman Lacak.`,
        "/lacak"
      );
      showToast(
        "warning",
        `Pengingat: TBPKP ${tx.plate} sudah tiba ${hoursText} jam lalu. Mohon konfirmasi di menu Lacak.`
      );
    });
  }, [isStaff, user?.uid, overdueDeliveries, addNotification, showToast]);

  const hasUnpaidReadyBill =
    !isStaff &&
    transactions.some(
      (t) => t.submissionStatus === "SIAP_BAYAR" && t.payment.status !== "LUNAS"
    );
  const primaryOverdue = overdueDeliveries[0];

  return (
    <div className="min-h-screen w-full md:py-2">
      <div className="phone-frame" data-testid="phone-frame">
        {!hideChrome && <Header transaction={isStaff ? null : transaction} />}
        <ToastBanner />
        <main
          className={
            hideUserNav
              ? "flex-1 overflow-y-auto px-4 pb-6 pt-4"
              : "flex-1 overflow-y-auto px-4 pb-24 pt-4"
          }
        >
          {!hideUserNav && !pathname.startsWith("/lacak") && primaryOverdue && (
            <Link
              href="/lacak"
              onClick={() => setSelectedTxId(primaryOverdue.tx.id)}
              data-testid="tbpkp-overdue-reminder-banner"
              className="mb-3 flex items-center justify-between gap-2.5 rounded-xl border-2 border-amber-400 bg-amber-50 px-3 py-2.5 text-left shadow-sm hover:bg-amber-100/70 transition-colors"
            >
              <div className="flex items-start gap-2 min-w-0">
                <BellRing className="h-4 w-4 shrink-0 text-amber-700 mt-0.5" aria-hidden="true" />
                <div className="min-w-0 text-[11.5px]">
                  <p className="font-extrabold text-amber-900">
                    Pengingat Verifikasi TBPKP ({primaryOverdue.tx.plate})
                  </p>
                  <p className="text-amber-800 leading-snug">
                    Status Tiba di Rumah sudah{" "}
                    {Math.max(12, Math.floor(primaryOverdue.reminder.hoursElapsed))} jam lalu —
                    mohon konfirmasi penerimaan paket Anda.
                  </p>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-amber-700" />
            </Link>
          )}
          {children}
        </main>
        {!hideUserNav && (
          <FloatingCsButton
            unreadCount={unreadChatCount}
            staffOnline={presence.online}
          />
        )}
        {!hideUserNav && (
          <BottomNav
            hasUnpaidBill={hasUnpaidReadyBill}
            hasPendingDeliveryConfirm={overdueDeliveries.length > 0}
          />
        )}
      </div>
    </div>
  );
}
