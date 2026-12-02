import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifyBearerToken } from "@/lib/server/firebaseAdmin";
import { lookupVehicleAndTaxServer } from "@/lib/server/store";

const lookupSchema = z.object({
  plate: z.string().min(3, "NRKB / Plat nomor wajib diisi"),
  chassisLast5: z
    .string()
    .regex(/^[A-Za-z0-9]{5}$/, "5 digit terakhir nomor rangka harus 5 karakter"),
});

export async function POST(req: NextRequest) {
  const user = await verifyBearerToken(req.headers.get("authorization"));
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = lookupSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Input cek kendaraan tidak valid" },
      { status: 400 }
    );
  }

  const result = await lookupVehicleAndTaxServer({
    requester: user,
    plate: parsed.data.plate,
    chassisLast5: parsed.data.chassisLast5,
  });

  if (!result.found) {
    return NextResponse.json(
      {
        found: false,
        error:
          "Data kendaraan tidak ditemukan atau 5 digit terakhir nomor rangka tidak cocok dengan data yang terdaftar.",
      },
      { status: 404 }
    );
  }

  return NextResponse.json(result, { status: 200 });
}
