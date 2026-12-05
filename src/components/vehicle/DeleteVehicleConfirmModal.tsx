"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Trash2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export interface DeleteVehicleTarget {
  id: string;
  plate: string;
  brand?: string;
}

export function DeleteVehicleConfirmModal({
  target,
  loading = false,
  onCancel,
  onConfirm,
}: {
  target: DeleteVehicleTarget | null;
  loading?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    setChecked(false);
  }, [target?.id]);

  if (!target) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <Card className="w-full max-w-[360px] space-y-3 border-2 border-signal-danger-600 bg-white shadow-modal">
        <div className="flex items-start gap-2.5 text-signal-danger-600">
          <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" />
          <div className="min-w-0 flex-1">
            <h3 className="text-[15px] font-extrabold text-signal-ink">
              Hapus Kendaraan {target.plate}?
            </h3>
            {target.brand && (
              <p className="text-[11.5px] font-semibold text-signal-inkSoft mt-0.5">
                {target.brand}
              </p>
            )}
          </div>
        </div>

        <p className="rounded-xl bg-signal-danger-100/70 p-2.5 text-[12px] text-signal-ink leading-relaxed">
          Semua proses atas nama kendaraan ini — termasuk pengajuan DS, tagihan, transaksi,
          e-TBPKP, dan status pelacakan — akan ikut dihapus permanen.
        </p>

        <label className="flex items-start gap-2 text-[12px] text-signal-ink cursor-pointer">
          <input
            type="checkbox"
            checked={checked}
            onChange={(e) => setChecked(e.target.checked)}
            className="mt-0.5 shrink-0"
          />
          <span>
            Saya yakin ingin menghapus kendaraan{" "}
            <strong className="font-mono">{target.plate}</strong> beserta seluruh proses terkaitnya.
          </span>
        </label>

        <div className="grid grid-cols-2 gap-2 pt-1">
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={loading}
            onClick={onCancel}
          >
            Batal
          </Button>
          <Button
            type="button"
            size="sm"
            variant="danger"
            loading={loading}
            disabled={!checked || loading}
            onClick={onConfirm}
          >
            <Trash2 className="h-3.5 w-3.5 inline mr-1" />
            Ya, Hapus
          </Button>
        </div>
      </Card>
    </div>
  );
}
