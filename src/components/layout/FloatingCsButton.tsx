"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";

export function FloatingCsButton({
  unreadCount = 0,
  staffOnline = false,
}: {
  unreadCount?: number;
  staffOnline?: boolean;
}) {
  const pathname = usePathname();
  const { user } = useAuth();
  const isStaff = Boolean(
    user && (user.role === "admin" || user.role === "samsat" || user.role === "cs")
  );

  if (
    isStaff ||
    pathname === "/bantuan" ||
    pathname.startsWith("/admin") ||
    pathname.startsWith("/login") ||
    pathname.startsWith("/register")
  ) {
    return null;
  }

  return (
    <Link
      href="/bantuan"
      aria-label="Buka Layanan Customer Service"
      data-testid="floating-cs-btn"
      className="absolute bottom-[82px] right-4 z-30 flex h-14 w-14 items-center justify-center rounded-[18px] bg-signal-blue-900 text-white shadow-modal border-2 border-white/90 transition-transform hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-gold-500"
    >
      {/* Ikon gelembung chat tersenyum sesuai tampilan beranda SIGNAL */}
      <svg
        viewBox="0 0 24 24"
        className="h-7 w-7"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M12 3C6.9 3 3 6.5 3 11C3 13.3 4 15.4 5.7 16.9L4.7 20.4C4.5 21 5.1 21.5 5.7 21.2L9.4 19.3C10.2 19.5 11.1 19.6 12 19.6C17.1 19.6 21 16.1 21 11.6C21 6.5 17.1 3 12 3Z"
          fill="#FFFFFF"
        />
        <path
          d="M8.5 11.5C9.5 13.2 11 13.8 12 13.8C13 13.8 14.5 13.2 15.5 11.5"
          stroke="#0A2A5E"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>

      {staffOnline && (
        <span
          title="Petugas Online"
          className="absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full bg-signal-success-600 ring-2 ring-white"
        />
      )}

      {unreadCount > 0 && (
        <span className="absolute -top-1.5 -right-1.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-signal-danger-600 px-1 text-[10px] font-extrabold text-white ring-2 ring-white">
          {unreadCount}
        </span>
      )}
    </Link>
  );
}
