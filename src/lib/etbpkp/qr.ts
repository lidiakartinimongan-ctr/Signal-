export function buildVerifyUrl(qrToken: string): string {
  const vercelUrl = process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "";
  const base =
    typeof window !== "undefined"
      ? window.location.origin
      : process.env.NEXT_PUBLIC_APP_BASE_URL || vercelUrl || "http://localhost:3000";
  return `${base.replace(/\/+$/, "")}/verify/${encodeURIComponent(qrToken)}`;
}

export function getDaysRemaining(expiresAtIso: string): {
  daysLeft: number;
  percentLeft: number;
  formattedDate: string;
} {
  const expMs = Date.parse(expiresAtIso);
  const diffMs = Math.max(0, expMs - Date.now());
  const daysLeft = Math.ceil(diffMs / 86400000);
  const percentLeft = Math.min(100, Math.max(0, Math.round((daysLeft / 14) * 100)));
  const formattedDate = new Date(expiresAtIso).toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  return { daysLeft, percentLeft, formattedDate };
}
