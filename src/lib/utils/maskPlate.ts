export function maskPlate(plate: string): string {
  const parts = plate.trim().split(/\s+/);
  if (parts.length < 3) return plate;
  const [prefix, num, suffix] = parts;
  const maskedNum = num.length > 2 ? `${num.slice(0, 2)}**` : "**";
  return `${prefix} ${maskedNum} ${suffix}`;
}

export function maskNik(nik: string): string {
  const clean = nik.replace(/\s+/g, "");
  if (clean.length < 8) return "****";
  return `${clean.slice(0, 4)}****${clean.slice(-4)}`;
}
