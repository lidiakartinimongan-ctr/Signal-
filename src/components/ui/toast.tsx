"use client";

import { useEffect } from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { useAppStore } from "@/store/appStore";
import { cn } from "@/lib/utils/cn";

export function ToastBanner() {
  const toast = useAppStore((s) => s.toast);
  const clearToast = useAppStore((s) => s.clearToast);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => clearToast(), 3800);
    return () => clearTimeout(timer);
  }, [toast, clearToast]);

  if (!toast) return null;

  const styles = {
    success: "bg-signal-success-600 text-white",
    error: "bg-signal-danger-600 text-white",
    warning: "bg-signal-warning-500 text-signal-ink",
    info: "bg-signal-blue-700 text-white",
  }[toast.type];

  const Icon =
    toast.type === "success"
      ? CheckCircle2
      : toast.type === "error" || toast.type === "warning"
      ? AlertCircle
      : Info;

  return (
    <div
      role="status"
      aria-live="polite"
      className="sticky top-[66px] z-40 mx-4 mt-2 animate-in fade-in slide-in-from-top-2"
    >
      <div
        className={cn(
          "flex items-start gap-2.5 rounded-button px-3.5 py-2.5 text-[13px] font-semibold shadow-modal",
          styles
        )}
      >
        <Icon className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
        <p className="flex-1 leading-snug">{toast.message}</p>
        <button
          type="button"
          onClick={clearToast}
          aria-label="Tutup notifikasi"
          className="opacity-80 hover:opacity-100"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
