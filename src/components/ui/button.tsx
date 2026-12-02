"use client";

import * as React from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils/cn";

export type ButtonVariant =
  | "primary"
  | "gold"
  | "secondary"
  | "danger"
  | "ghost";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  loading?: boolean;
  fullWidth?: boolean;
  size?: "default" | "sm";
}

const variantStyles: Record<ButtonVariant, string> = {
  primary:
    "bg-signal-blue-700 text-white shadow-button hover:bg-signal-blue-900 hover:-translate-y-[1px] hover:shadow-card-hover active:translate-y-[1px] active:shadow-none",
  gold:
    "bg-signal-gold-500 text-signal-blue-900 font-bold shadow-button hover:brightness-95 hover:-translate-y-[1px] active:translate-y-[1px]",
  secondary:
    "bg-white text-signal-ink border border-signal-line hover:bg-slate-50 hover:-translate-y-[1px] active:translate-y-[1px]",
  danger:
    "bg-signal-danger-100 text-signal-danger-600 border border-red-200 hover:bg-red-100 active:translate-y-[1px]",
  ghost:
    "bg-transparent text-signal-inkSoft hover:bg-slate-100",
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = "primary",
      loading = false,
      disabled,
      fullWidth = false,
      size = "default",
      children,
      ...props
    },
    ref
  ) => {
    const isDisabled = disabled || loading;

    return (
      <button
        ref={ref}
        disabled={isDisabled}
        className={cn(
          "inline-flex items-center justify-center gap-2 rounded-button font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-blue-500 focus-visible:ring-offset-2",
          size === "default" ? "min-h-[52px] px-4 text-[15px]" : "min-h-[40px] px-3 text-[13px]",
          fullWidth && "w-full",
          isDisabled
            ? "bg-signal-line text-signal-inkFaint border-transparent shadow-none cursor-not-allowed transform-none hover:translate-y-0"
            : variantStyles[variant],
          className
        )}
        {...props}
      >
        {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
        <span>{loading ? "Memproses..." : children}</span>
      </button>
    );
  }
);

Button.displayName = "Button";
