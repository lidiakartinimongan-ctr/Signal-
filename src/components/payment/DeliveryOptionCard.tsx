"use client";

import { Clock } from "lucide-react";
import { DELIVERY_OPTIONS } from "@/lib/constants";
import { formatRupiah } from "@/lib/utils/formatRupiah";
import { cn } from "@/lib/utils/cn";
import type { DeliveryOption } from "@/types/transaction";

export function DeliveryOptionCard({
  selected,
  onSelect,
  disabled,
  outOfRegion = false,
}: {
  selected: DeliveryOption;
  onSelect: (option: DeliveryOption) => void;
  disabled?: boolean;
  outOfRegion?: boolean;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <h2 className="text-[16px] font-bold text-signal-ink">Pilih Pengiriman TBPKP Fisik</h2>
        <span className="text-[11px] text-signal-inkSoft">4 opsi</span>
      </div>
      <div className="space-y-2" role="radiogroup" aria-label="Opsi pengiriman TBPKP">
        {DELIVERY_OPTIONS.map((opt) => {
          const isActive = selected === opt.id;
          const localOnly = opt.id === "AMBIL_SAMSAT" || opt.id === "SAME_DAY";
          const isOptionDisabled = Boolean(disabled || (outOfRegion && localOnly));
          return (
            <button
              key={opt.id}
              type="button"
              role="radio"
              aria-checked={isActive}
              disabled={isOptionDisabled}
              onClick={() => onSelect(opt.id)}
              data-testid={`delivery-option-${opt.id}`}
              className={cn(
                "w-full flex items-center justify-between gap-3 rounded-card p-3.5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-blue-500",
                isActive
                  ? "border-2 border-signal-blue-700 bg-signal-blue-50 shadow-card"
                  : "border border-signal-line bg-white hover:border-signal-blue-500/40",
                isOptionDisabled && "opacity-60 cursor-not-allowed bg-slate-50/70"
              )}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={cn(
                    "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2",
                    isActive ? "border-signal-blue-700" : "border-signal-inkFaint"
                  )}
                >
                  {isActive && <span className="h-2.5 w-2.5 rounded-full bg-signal-blue-700" />}
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[14px] font-bold text-signal-ink truncate">
                      {opt.label}
                    </span>
                    {opt.badge && (
                      <span className="rounded-badge bg-signal-gold-500 px-2 py-0.5 text-[10px] font-extrabold text-signal-blue-900">
                        {opt.badge}
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 flex items-center gap-1 text-[12px] text-signal-inkSoft">
                    <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {opt.courier} • Estimasi {opt.etaText}
                      {outOfRegion && localOnly && (
                        <span className="ml-1 text-signal-amber-700 font-medium">
                          (Hanya dalam wilayah)
                        </span>
                      )}
                    </span>
                  </div>
                </div>
              </div>
              <span className="font-mono text-[14px] font-bold text-signal-ink shrink-0">
                {opt.cost === 0 ? "GRATIS" : formatRupiah(opt.cost)}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
