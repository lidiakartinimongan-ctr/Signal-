"use client";

import { useEffect, useRef, useState } from "react";
import { Card } from "@/components/ui/card";
import { getDeliveryOptionMeta } from "@/lib/constants";
import { formatRupiah } from "@/lib/utils/formatRupiah";
import { cn } from "@/lib/utils/cn";
import type { BillBreakdown, DeliveryOption } from "@/types/transaction";

export function BillSummary({
  bill,
  deliveryOption,
}: {
  bill: BillBreakdown;
  deliveryOption: DeliveryOption;
}) {
  const [flash, setFlash] = useState(false);
  const prevTotal = useRef(bill.total);
  const deliveryMeta = getDeliveryOptionMeta(deliveryOption);

  useEffect(() => {
    if (prevTotal.current !== bill.total) {
      prevTotal.current = bill.total;
      setFlash(true);
      const t = setTimeout(() => setFlash(false), 750);
      return () => clearTimeout(t);
    }
  }, [bill.total]);

  const rows = [
    { label: "PKB (Pajak Kendaraan Bermotor)", value: bill.pkb },
    { label: "Opsen PKB", value: bill.opsen },
    { label: "SWDKLLJ (Jasa Raharja)", value: bill.swdkllj },
    {
      label: `Ongkir (${deliveryMeta.shortLabel})`,
      value: bill.shippingCost,
    },
  ];

  return (
    <Card className="space-y-2.5">
      <p className="text-[12px] font-semibold uppercase tracking-[0.05em] text-signal-inkSoft">
        RINGKASAN TAGIHAN
      </p>
      <div className="space-y-1.5">
        {rows.map((r) => (
          <div key={r.label} className="flex items-center justify-between text-[14px]">
            <span className="text-signal-inkSoft">{r.label}</span>
            <span className="font-mono font-medium text-signal-ink tabular-nums">
              {r.value === 0 ? "Rp 0" : formatRupiah(r.value)}
            </span>
          </div>
        ))}
      </div>
      <div
        className={cn(
          "pt-2.5 border-t-2 border-signal-line flex items-center justify-between rounded-lg transition-colors",
          flash && "flash-total px-2 -mx-2"
        )}
      >
        <span className="text-[14px] font-bold text-signal-ink">TOTAL</span>
        <span
          data-testid="bill-total-amount"
          className="text-[24px] font-extrabold text-signal-blue-700 tabular-nums"
        >
          {formatRupiah(bill.total)}
        </span>
      </div>
    </Card>
  );
}
