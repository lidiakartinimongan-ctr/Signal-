"use client";

import { CheckCircle2, CreditCard } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatRupiah } from "@/lib/utils/formatRupiah";

export function PayButton({
  total,
  loading,
  disabled,
  isLunas,
  onClick,
}: {
  total: number;
  loading: boolean;
  disabled?: boolean;
  isLunas: boolean;
  onClick: () => void;
}) {
  return (
    <Button
      type="button"
      fullWidth
      variant={isLunas ? "secondary" : "primary"}
      loading={loading}
      disabled={disabled || isLunas}
      onClick={onClick}
      data-testid="pay-button"
      aria-label={isLunas ? "Pembayaran telah lunas" : `Bayar ${formatRupiah(total)}`}
    >
      {isLunas ? (
        <>
          <CheckCircle2 className="h-4 w-4 inline mr-2 text-signal-success-600" aria-hidden="true" />
          PEMBAYARAN LUNAS
        </>
      ) : (
        <>
          <CreditCard className="h-4 w-4 inline mr-2" aria-hidden="true" />
          BAYAR {formatRupiah(total)}
        </>
      )}
    </Button>
  );
}
