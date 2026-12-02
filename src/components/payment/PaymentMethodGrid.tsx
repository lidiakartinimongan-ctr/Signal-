"use client";

import { Building2, Check, QrCode, Smartphone, Wallet } from "lucide-react";
import { PAYMENT_METHODS } from "@/lib/constants";
import { cn } from "@/lib/utils/cn";
import type { PaymentMethod } from "@/types/transaction";

function getMethodIcon(method: PaymentMethod) {
  switch (method) {
    case "QRIS":
      return QrCode;
    case "BRIVA":
      return Building2;
    case "DANA":
      return Wallet;
    default:
      return Smartphone;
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
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <h2 className="text-[16px] font-bold text-signal-ink">Pilih Metode Pembayaran</h2>
        <span className="text-[11px] font-semibold text-signal-inkSoft">Midtrans Sandbox</span>
      </div>
      <div className="grid grid-cols-3 gap-2.5 pt-1">
        {PAYMENT_METHODS.map((item) => {
          const isActive = selected === item.id;
          const Icon = getMethodIcon(item.id);
          return (
            <button
              key={item.id}
              type="button"
              disabled={disabled}
              onClick={() => onSelect(item.id)}
              data-testid={`payment-method-${item.id}`}
              aria-label={`Pilih metode ${item.label}`}
              aria-pressed={isActive}
              className={cn(
                "relative flex h-[76px] flex-col items-center justify-center gap-1 rounded-[12px] px-2 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-blue-500",
                isActive
                  ? "border-2 border-signal-blue-700 bg-signal-blue-50 text-signal-blue-900 shadow-card"
                  : "border border-signal-line bg-white text-signal-inkSoft hover:border-signal-blue-500/50",
                disabled && "opacity-70 cursor-not-allowed"
              )}
            >
              {item.badge && (
                <span className="absolute -top-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-badge bg-signal-gold-500 px-1.5 py-0.5 text-[8px] font-extrabold text-signal-blue-900 shadow-sm">
                  {item.badge}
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
              <span className="text-[12px] font-bold">{item.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
