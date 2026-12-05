"use client";

import { useMemo, useState } from "react";
import { cn } from "@/lib/utils/cn";
import type { WebhookLog, WebhookLogStatus } from "@/types/webhook";

type FilterOption = "SEMUA" | "SUKSES" | "DUPLIKAT" | "GAGAL";

function getLogIcon(status: WebhookLogStatus): string {
  switch (status) {
    case "SUKSES":
      return "✅";
    case "DUPLIKAT":
      return "⛔";
    case "RETRY":
      return "🔁";
    default:
      return "❌";
  }
}

export function WebhookLogPanel({
  logs,
  title = "LOG TRANSAKSI & WEBHOOK",
  expanded = false,
}: {
  logs: WebhookLog[];
  title?: string;
  expanded?: boolean;
}) {
  const [filter, setFilter] = useState<FilterOption>("SEMUA");

  const filtered = useMemo(() => {
    if (filter === "SEMUA") return logs;
    if (filter === "GAGAL") {
      return logs.filter((l) => l.status === "GAGAL" || l.status === "RETRY");
    }
    return logs.filter((l) => l.status === filter);
  }, [logs, filter]);

  return (
    <div
      className="rounded-card bg-signal-ink p-3.5 text-white shadow-card border border-slate-800"
      data-testid="webhook-log-panel"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-800">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" aria-hidden="true" />
          <span className="font-mono text-[12px] font-bold tracking-wide text-emerald-300">
            {title}
          </span>
        </div>
        <div className="flex items-center gap-1">
          {(["SEMUA", "SUKSES", "DUPLIKAT", "GAGAL"] as FilterOption[]).map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => setFilter(opt)}
              className={cn(
                "rounded px-2 py-0.5 font-mono text-[10px] font-semibold transition-colors",
                filter === opt
                  ? "bg-signal-blue-500 text-white"
                  : "bg-slate-800 text-slate-400 hover:text-white"
              )}
            >
              {opt}
            </button>
          ))}
        </div>
      </div>

      <div
        className={cn(
          "mt-2.5 space-y-1.5 overflow-y-auto font-mono text-[12px]",
          expanded ? "max-h-[460px]" : "max-h-48"
        )}
      >
        {filtered.length === 0 ? (
          <p className="py-3 text-center text-slate-400">
            Belum ada riwayat aktivitas/sinkronisasi pembayaran untuk transaksi ini.
          </p>
        ) : (
          filtered.map((log) => {
            const time = new Date(log.receivedAt).toLocaleString("id-ID", {
              ...(expanded ? { day: "2-digit", month: "short" } : {}),
              hour: "2-digit",
              minute: "2-digit",
              second: "2-digit",
            });
            const shortOrder = log.transactionId.slice(-8);
            const rowColor =
              log.status === "DUPLIKAT" || log.status === "GAGAL"
                ? "text-red-300"
                : log.status === "RETRY"
                ? "text-amber-300"
                : "text-emerald-200";

            return (
              <div
                key={log.id}
                className={cn(
                  "rounded bg-slate-900/80 px-2.5 py-1.5 leading-relaxed border border-slate-800/80",
                  rowColor
                )}
              >
                <div className="flex items-center justify-between gap-2 text-[11px] opacity-85">
                  <span>
                    {getLogIcon(log.status)} {time} • order #{shortOrder}
                  </span>
                  {log.idempotencyKey && (
                    <span className="truncate max-w-[130px] text-slate-400">
                      {log.idempotencyKey}
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-[11.5px] font-medium">{log.message}</p>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
