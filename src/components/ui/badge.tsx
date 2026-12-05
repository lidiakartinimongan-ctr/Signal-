import * as React from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FileWarning,
  ShieldAlert,
  Truck,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";

export type StatusBadgeVariant =
  | "LUNAS"
  | "MENUNGGU"
  | "VERIFIKASI_ADMIN"
  | "PERLU_REVISI"
  | "SIAP_BAYAR"
  | "SELESAI"
  | "DIPROSES"
  | "DALAM_PERJALANAN"
  | "GAGAL"
  | "DUPLIKAT"
  | "VERIFIKASI_BERHASIL"
  | "SAH"
  | "GOLD"
  | "NONAKTIF";

const badgeMap: Record<
  StatusBadgeVariant,
  { bg: string; text: string; dot: string; label: string; icon?: React.ReactNode }
> = {
  LUNAS: {
    bg: "bg-signal-success-100",
    text: "text-signal-success-600",
    dot: "bg-signal-success-600",
    label: "LUNAS",
    icon: <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />,
  },
  SELESAI: {
    bg: "bg-signal-success-100",
    text: "text-signal-success-600",
    dot: "bg-signal-success-600",
    label: "SELESAI",
    icon: <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />,
  },
  MENUNGGU: {
    bg: "bg-signal-warning-100",
    text: "text-[#92400E]",
    dot: "bg-signal-warning-500",
    label: "MENUNGGU PEMBAYARAN",
    icon: <Clock className="h-3.5 w-3.5" aria-hidden="true" />,
  },
  SIAP_BAYAR: {
    bg: "bg-signal-blue-100",
    text: "text-signal-blue-700",
    dot: "bg-signal-blue-700",
    label: "SIAP DIBAYAR",
    icon: <Clock className="h-3.5 w-3.5" aria-hidden="true" />,
  },
  VERIFIKASI_ADMIN: {
    bg: "bg-signal-warning-100",
    text: "text-[#92400E]",
    dot: "bg-signal-warning-500",
    label: "VERIFIKASI ADMIN",
    icon: <Clock className="h-3.5 w-3.5" aria-hidden="true" />,
  },
  PERLU_REVISI: {
    bg: "bg-signal-danger-100",
    text: "text-signal-danger-600",
    dot: "bg-signal-danger-600",
    label: "PERLU REVISI",
    icon: <FileWarning className="h-3.5 w-3.5" aria-hidden="true" />,
  },
  DIPROSES: {
    bg: "bg-signal-info-100",
    text: "text-signal-info-600",
    dot: "bg-signal-info-600",
    label: "DIPROSES",
  },
  DALAM_PERJALANAN: {
    bg: "bg-signal-info-100",
    text: "text-signal-info-600",
    dot: "bg-signal-info-600",
    label: "DALAM PERJALANAN",
    icon: <Truck className="h-3.5 w-3.5" aria-hidden="true" />,
  },
  GAGAL: {
    bg: "bg-signal-danger-100",
    text: "text-signal-danger-600",
    dot: "bg-signal-danger-600",
    label: "GAGAL / KADALUARSA",
    icon: <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />,
  },
  DUPLIKAT: {
    bg: "bg-signal-danger-100",
    text: "text-signal-danger-600",
    dot: "bg-signal-danger-600",
    label: "DUPLIKAT DITOLAK",
    icon: <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />,
  },
  VERIFIKASI_BERHASIL: {
    bg: "bg-signal-success-100",
    text: "text-signal-success-600",
    dot: "bg-signal-success-600",
    label: "VERIFIKASI BERHASIL",
    icon: <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />,
  },
  SAH: {
    bg: "bg-signal-success-100",
    text: "text-signal-success-600",
    dot: "bg-signal-success-600",
    label: "SAH",
    icon: <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />,
  },
  GOLD: {
    bg: "bg-signal-gold-100",
    text: "text-signal-blue-900",
    dot: "bg-signal-gold-500",
    label: "BARU",
  },
  NONAKTIF: {
    bg: "bg-slate-200",
    text: "text-signal-inkSoft",
    dot: "bg-signal-inkFaint",
    label: "NONAKTIF (FISIK TIBA)",
  },
};

export function StatusBadge({
  variant,
  customLabel,
  className,
}: {
  variant: StatusBadgeVariant;
  customLabel?: string;
  className?: string;
}) {
  const cfg = badgeMap[variant];
  return (
    <span
      className={cn(
        "inline-flex min-w-0 max-w-full items-center gap-1 rounded-badge px-2 py-0.5 sm:px-2.5 sm:py-1 text-[10px] sm:text-[11px] font-bold uppercase tracking-wide leading-tight",
        cfg.bg,
        cfg.text,
        className
      )}
    >
      {cfg.icon ? (
        <span className="shrink-0">{cfg.icon}</span>
      ) : (
        <span className={cn("h-2 w-2 shrink-0 rounded-full", cfg.dot)} aria-hidden="true" />
      )}
      <span className="break-words">{customLabel ?? cfg.label}</span>
    </span>
  );
}
