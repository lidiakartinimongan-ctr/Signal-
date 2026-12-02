"use client";

import React from "react";
import { usePathname } from "next/navigation";
import { Header } from "@/components/layout/Header";
import { BottomNav } from "@/components/layout/BottomNav";
import { FloatingCsButton } from "@/components/layout/FloatingCsButton";
import { ToastBanner } from "@/components/ui/toast";
import { useAuth } from "@/hooks/useAuth";
import { useLiveChat } from "@/hooks/useLiveChat";
import { useTransaction } from "@/hooks/useTransaction";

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

  const { transaction, transactions } = useTransaction(isStaff ? undefined : user?.uid);
  const { unreadChatCount, presence } = useLiveChat(isStaff ? undefined : user?.uid);

  const hasUnpaidReadyBill =
    !isStaff &&
    transactions.some(
      (t) => t.submissionStatus === "SIAP_BAYAR" && t.payment.status !== "LUNAS"
    );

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
          {children}
        </main>
        {!hideUserNav && (
          <FloatingCsButton
            unreadCount={unreadChatCount}
            staffOnline={presence.online}
          />
        )}
        {!hideUserNav && <BottomNav hasUnpaidBill={hasUnpaidReadyBill} />}
      </div>
    </div>
  );
}
