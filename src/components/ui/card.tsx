import * as React from "react";
import { cn } from "@/lib/utils/cn";

export function Card({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "bg-signal-card border border-signal-line rounded-card p-4 shadow-card",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}
