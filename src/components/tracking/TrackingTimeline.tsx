"use client";

import { AlertTriangle, Check } from "lucide-react";
import { DELIVERY_STEPS } from "@/lib/constants";
import { cn } from "@/lib/utils/cn";
import type { Transaction } from "@/types/transaction";

export function TrackingTimeline({ transaction }: { transaction: Transaction }) {
  const order = DELIVERY_STEPS.map((s) => s.status);
  const currentIdx = order.indexOf(transaction.delivery.status);

  return (
    <div className="space-y-3">
      {transaction.delivery.slaBreached && (
        <div
          className="flex items-start gap-2.5 rounded-card border border-red-300 bg-signal-danger-100 p-3.5 text-[13px] text-signal-danger-600"
          data-testid="sla-breach-alert"
        >
          <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="font-extrabold">
              Handover Samsat &gt;24 jam — SLA dilanggar ({transaction.delivery.handoverDelayHours || 48} jam)
            </p>
            <p className="mt-0.5 text-[12px] text-signal-ink">
              Status tertahan di Samsat, namun <strong>e-TBPKP Sementara Anda tetap AKTIF</strong>{" "}
              dan sah digunakan.
            </p>
          </div>
        </div>
      )}

      <div className="rounded-card border border-signal-line bg-white p-4 shadow-card">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-[16px] font-bold text-signal-ink">Timeline Pengiriman</h3>
          <span className="font-mono text-[11px] font-semibold text-signal-inkSoft">
            {currentIdx + 1}/5 Tahap
          </span>
        </div>

        <div className="space-y-0">
          {DELIVERY_STEPS.map((step, idx) => {
            const isDone = idx < currentIdx || transaction.delivery.status === "TIBA";
            const isActive = idx === currentIdx && transaction.delivery.status !== "TIBA";
            const matchingEvent = [...transaction.statusHistory]
              .reverse()
              .find((h) => h.status === step.status);

            return (
              <div key={step.status} className="relative flex gap-3 pb-5 last:pb-0">
                {idx < DELIVERY_STEPS.length - 1 && (
                  <span
                    className={cn(
                      "absolute left-[7px] top-5 bottom-0 w-[2px]",
                      isDone
                        ? "bg-signal-success-600"
                        : isActive
                        ? "bg-signal-blue-500"
                        : "bg-signal-line"
                    )}
                    aria-hidden="true"
                  />
                )}

                <div
                  className={cn(
                    "relative z-10 mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full",
                    isDone && "bg-signal-success-600 text-white",
                    isActive && "bg-signal-blue-500 text-white pulse-dot",
                    !isDone && !isActive && "bg-white border-2 border-signal-line"
                  )}
                >
                  {isDone && <Check className="h-2.5 w-2.5" aria-hidden="true" />}
                  {isActive && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p
                      className={cn(
                        "text-[14px] font-bold",
                        isDone || isActive ? "text-signal-ink" : "text-signal-inkFaint"
                      )}
                    >
                      {step.title}
                    </p>
                    {isActive && (
                      <span className="rounded-badge bg-signal-blue-100 px-2 py-0.5 text-[10px] font-bold text-signal-blue-700">
                        TERBARU
                      </span>
                    )}
                  </div>
                  <p className="text-[12px] text-signal-inkSoft mt-0.5">{step.description}</p>
                  <p className="font-mono text-[11px] text-signal-inkFaint mt-0.5">
                    {matchingEvent
                      ? new Date(matchingEvent.at).toLocaleString("id-ID", {
                          day: "2-digit",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        })
                      : isDone
                      ? "Selesai"
                      : isActive
                      ? "Sedang diproses"
                      : "Menunggu"}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
