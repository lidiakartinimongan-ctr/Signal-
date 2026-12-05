"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CarFront,
  CreditCard,
  Home,
  ReceiptText,
  Truck,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";

const NAV_ITEMS = [
  { href: "/beranda", label: "Beranda", icon: Home },
  { href: "/transaksi", label: "Transaksi", icon: ReceiptText },
  { href: "/bayar", label: "Bayar", icon: CreditCard },
  { href: "/kendaraan", label: "Kendaraan", icon: CarFront },
  { href: "/lacak", label: "Lacak", icon: Truck },
];

export function BottomNav({
  hasUnpaidBill,
  hasPendingDeliveryConfirm = false,
}: {
  hasUnpaidBill: boolean;
  hasPendingDeliveryConfirm?: boolean;
}) {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Navigasi utama SIGNAL+"
      className="sticky bottom-0 z-30 shrink-0 border-t border-signal-line bg-white pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid h-[68px] grid-cols-5">
        {NAV_ITEMS.map((item) => {
          const isActive =
            pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = item.icon;
          const isBayar = item.href === "/bayar";
          const isLacak = item.href === "/lacak";

          return (
            <Link
              key={item.href}
              href={item.href}
              aria-label={item.label}
              className={cn(
                "relative flex flex-col items-center justify-center gap-1 text-[11px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-signal-blue-500",
                isActive
                  ? "text-signal-blue-700 font-bold"
                  : "text-signal-inkFaint font-medium hover:text-signal-inkSoft"
              )}
            >
              {isActive && (
                <span
                  className="absolute top-0 left-3 right-3 h-[3px] rounded-b-full bg-signal-blue-700"
                  aria-hidden="true"
                />
              )}
              <div className="relative">
                <Icon className="h-5 w-5" aria-hidden="true" />
                {isBayar && hasUnpaidBill && (
                  <span
                    className="absolute -top-0.5 -right-1 h-2 w-2 rounded-full bg-signal-danger-600 ring-2 ring-white"
                    aria-label="Ada tagihan siap dibayar"
                  />
                )}
                {isLacak && hasPendingDeliveryConfirm && (
                  <span
                    className="absolute -top-0.5 -right-1 h-2 w-2 rounded-full bg-amber-500 ring-2 ring-white"
                    aria-label="Ada TBPKP menunggu konfirmasi penerimaan"
                  />
                )}
              </div>
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
