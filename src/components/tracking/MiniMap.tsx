"use client";

import { MapPin } from "lucide-react";
import { DELIVERY_STEPS } from "@/lib/constants";
import { Card } from "@/components/ui/card";
import type { Transaction } from "@/types/transaction";

export function MiniMap({
  transaction,
}: {
  transaction: Transaction;
}) {
  const order = DELIVERY_STEPS.map((s) => s.status);
  const stepIdx = Math.max(0, order.indexOf(transaction.delivery.status));
  const progressRatio = stepIdx / (order.length - 1);
  const courierX = 36 + progressRatio * 248;
  const courierY = 72 - Math.sin(progressRatio * Math.PI) * 28;

  return (
    <Card className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-[12px] font-bold uppercase tracking-wider text-signal-inkSoft">
          PETA RUTE PENGIRIMAN REALTIME
        </span>
        <span className="font-mono text-[11px] font-semibold text-signal-info-600">
          {transaction.delivery.courier}
        </span>
      </div>

      <div className="relative aspect-video w-full overflow-hidden rounded-card border border-signal-line bg-gradient-to-br from-signal-blue-50 via-white to-emerald-50">
        <svg
          viewBox="0 0 320 140"
          className="h-full w-full"
          role="img"
          aria-label="Peta rute pengiriman dari Samsat menuju alamat wajib pajak"
        >
          <path d="M0 40 H320 M0 95 H320 M80 0 V140 M170 0 V140 M250 0 V140" stroke="#E2E8F0" strokeWidth="1.5" />
          <path
            d="M 36 72 Q 160 20 284 72"
            fill="none"
            stroke="#2563EB"
            strokeWidth="3"
            strokeDasharray="6 5"
          />
          <circle cx="36" cy="72" r="10" fill="#0B3D91" />
          <text x="36" y="75" textAnchor="middle" fill="#FFFFFF" fontSize="9" fontWeight="bold">
            S
          </text>
          <text x="36" y="96" textAnchor="middle" fill="#0F172A" fontSize="10" fontWeight="bold">
            Samsat
          </text>

          <circle cx="284" cy="72" r="10" fill="#16A34A" />
          <text x="284" y="75" textAnchor="middle" fill="#FFFFFF" fontSize="9" fontWeight="bold">
            R
          </text>
          <text x="284" y="96" textAnchor="middle" fill="#0F172A" fontSize="10" fontWeight="bold">
            Rumah
          </text>

          <g style={{ transition: "all 0.5s ease" }}>
            <circle cx={courierX} cy={courierY} r="12" fill="#FEF9C3" stroke="#C9A227" strokeWidth="2.5" />
            <circle cx={courierX} cy={courierY} r="5" fill="#C9A227" />
          </g>
        </svg>

        <div className="absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between text-[11px] bg-white/90 backdrop-blur rounded-lg px-2.5 py-1 border border-signal-line">
          <span className="inline-flex items-center gap-1 font-medium text-signal-ink truncate">
            <MapPin className="h-3.5 w-3.5 text-signal-success-600 shrink-0" />
            {transaction.delivery.address}
          </span>
        </div>
      </div>

      <p className="text-[12px] text-signal-inkSoft" data-testid="realtime-tracking-label">
        Status diperbarui langsung oleh Petugas Samsat secara realtime via Firestore.
      </p>
    </Card>
  );
}
