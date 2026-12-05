"use client";

import { Building2, Check, CreditCard, QrCode, Wallet } from "lucide-react";
import {
  getPaymentCategory,
  PAYMENT_CATEGORIES,
  type PaymentCategory,
} from "@/lib/constants";
import { cn } from "@/lib/utils/cn";
import type { PaymentMethod } from "@/types/transaction";

function getCategoryIcon(category: PaymentCategory) {
  switch (category) {
    case "QR":
      return QrCode;
    case "VA":
      return Building2;
    case "EWALLET":
      return Wallet;
    case "KANAL":
      return CreditCard;
  }
}

export function PaymentMethodGrid({
  selected,
  onSelect,
  disabled,
}: {
  selected: PaymentMethod;
  onSelect: (method: PaymentMethod) => void;
  disabled?: boolean;
}) {
  const activeCategory = getPaymentCategory(selected);

  const handleSelectCategory = (category: PaymentCategory) => {
    if (disabled) return;
    if (category === "QR") {
      onSelect("QRIS");
    } else if (category === "VA") {
      if (activeCategory !== "VA") {
        onSelect("BRIVA");
      }
    } else if (category === "EWALLET") {
      if (activeCategory !== "EWALLET") {
        onSelect("DANA");
      }
    } else if (category === "KANAL") {
      onSelect("KANAL_PEMBAYARAN");
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <h2 className="text-[16px] font-bold text-signal-ink">Pilih Metode Pembayaran</h2>
        <span className="text-[11px] font-semibold text-signal-inkSoft">Midtrans Sandbox</span>
      </div>
      <div className="grid grid-cols-2 gap-2.5 pt-2">
        {PAYMENT_CATEGORIES.map((cat) => {
          const isActive = activeCategory === cat.id;
          const Icon = getCategoryIcon(cat.id);
          const testId =
            cat.id === "QR"
              ? "payment-method-QRIS"
              : cat.id === "KANAL"
              ? "payment-method-KANAL_PEMBAYARAN"
              : `payment-category-${cat.id}`;
          return (
            <button
              key={cat.id}
              type="button"
              disabled={disabled}
              onClick={() => handleSelectCategory(cat.id)}
              data-testid={testId}
              aria-label={`Pilih metode ${cat.label}`}
              aria-pressed={isActive}
              className={cn(
                "relative flex min-h-[82px] flex-col items-center justify-center gap-1 rounded-[12px] px-2.5 py-2.5 text-center transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-blue-500",
                isActive
                  ? "border-2 border-signal-blue-700 bg-signal-blue-50 text-signal-blue-900 shadow-card"
                  : "border border-signal-line bg-white text-signal-inkSoft hover:border-signal-blue-500/50",
                disabled && "opacity-70 cursor-not-allowed"
              )}
            >
              {cat.badge && (
                <span className="absolute -top-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-badge bg-signal-gold-500 px-2 py-0.5 text-[8.5px] font-extrabold text-signal-blue-900 shadow-sm">
                  {cat.badge}
                </span>
              )}
              {isActive && (
                <span className="absolute top-1.5 right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-signal-blue-700 text-white">
                  <Check className="h-2.5 w-2.5" aria-hidden="true" />
                </span>
              )}
              <Icon
                className={cn(
                  "h-6 w-6",
                  isActive ? "text-signal-blue-700" : "text-signal-inkSoft"
                )}
                aria-hidden="true"
              />
              <span className="text-[12.5px] font-bold text-signal-ink">{cat.label}</span>
              <span className="text-[10px] leading-tight text-signal-inkSoft">
                {cat.subtitle}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
