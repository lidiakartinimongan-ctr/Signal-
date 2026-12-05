"use client";

import { CarFront } from "lucide-react";
import type { Transaction } from "@/types/transaction";

export function TransactionSwitcher({
  transactions,
  selectedId,
  onSelect,
}: {
  transactions: Transaction[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  if (transactions.length === 0) return null;

  return (
    <div className="rounded-card border border-signal-line bg-white p-3 shadow-card">
      <label
        htmlFor="tx-switcher"
        className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-signal-inkSoft mb-1.5"
      >
        <CarFront className="h-3.5 w-3.5 text-signal-blue-700" aria-hidden="true" />
        Pilih Kendaraan / Pengajuan DS ({transactions.length})
      </label>
      <select
        id="tx-switcher"
        value={selectedId || transactions[0]?.id || ""}
        onChange={(e) => onSelect(e.target.value)}
        className="h-11 w-full rounded-input border border-signal-line bg-signal-bg px-3 text-[13px] font-semibold text-signal-ink focus:border-signal-blue-500 focus:outline-none"
      >
        {transactions.map((tx) => (
          <option key={tx.id} value={tx.id}>
            {tx.plate} — {tx.vehicleBrand} ({(tx.submissionStatus || "SIAP_BAYAR").replace(/_/g, " ")})
          </option>
        ))}
      </select>
    </div>
  );
}
