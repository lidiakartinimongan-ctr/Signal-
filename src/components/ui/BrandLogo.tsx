import Image from "next/image";
import { cn } from "@/lib/utils/cn";

type BrandLogoSize = "xs" | "sm" | "md" | "lg";

const SIZE_CLASSES: Record<BrandLogoSize, string> = {
  xs: "w-11 h-auto",
  sm: "w-14 h-auto",
  md: "w-24 h-auto",
  lg: "w-36 h-auto",
};

export function BrandLogo({
  size = "sm",
  variant = "png",
  className,
}: {
  size?: BrandLogoSize;
  variant?: "png" | "svg";
  className?: string;
}) {
  const src =
    variant === "svg"
      ? "/images/logo-signal-plus.svg"
      : "/images/logo-signal-plus.png";

  return (
    <Image
      src={src}
      alt="Logo SAMSAT SIGNAL+ Digital Nasional"
      width={994}
      height={516}
      priority
      className={cn(
        "shrink-0 select-none object-contain drop-shadow-[0_1px_2px_rgba(0,0,0,0.28)]",
        SIZE_CLASSES[size],
        className
      )}
    />
  );
}
