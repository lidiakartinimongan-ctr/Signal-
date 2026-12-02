import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifyTbpkpServer } from "@/lib/server/store";

const verifySchema = z.object({
  qrToken: z.string().min(10),
});

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ valid: false, reason: "Invalid JSON" }, { status: 400 });
  }

  const parsed = verifySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { valid: false, reason: "GAGAL: QR tidak valid / format token salah" },
      { status: 400 }
    );
  }

  const result = await verifyTbpkpServer(parsed.data.qrToken);
  return NextResponse.json(result, { status: 200 });
}
