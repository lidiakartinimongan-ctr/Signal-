import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifyBearerToken } from "@/lib/server/firebaseAdmin";
import {
  deleteVehicleServer,
  listUserVehiclesServer,
  saveVehicleServer,
} from "@/lib/server/store";

const saveVehicleSchema = z.object({
  plate: z
    .string()
    .min(4, "Plat nomor tidak valid")
    .max(15, "Plat nomor maksimal 15 karakter"),
  chassisLast5: z
    .string()
    .regex(/^[A-Za-z0-9]{5}$/, "5 digit terakhir nomor rangka wajib 5 karakter"),
  ownerName: z.string().optional(),
  ownershipType: z.enum(["SENDIRI", "KELUARGA_KK"]).optional(),
  bpkbNumber: z.string().optional(),
  brand: z.string().min(2, "Merk & tipe kendaraan wajib diisi"),
  vehicleType: z.enum([
    "MOTOR",
    "MOBIL",
    "SEPEDA_MOTOR",
    "MOBIL_PENUMPANG",
    "MOBIL_BUS",
    "MOBIL_BARANG",
    "KENDARAAN_KHUSUS",
  ]),
  year: z.coerce
    .number()
    .int()
    .min(1980, "Tahun minimal 1980")
    .max(new Date().getFullYear() + 1, "Tahun kendaraan tidak valid"),
  stnkExpiry: z.string().min(8, "Tanggal masa berlaku STNK wajib diisi"),
  samsatRegion: z.string().min(3, "Wilayah Samsat wajib dipilih"),
});

export async function GET(req: NextRequest) {
  const user = await verifyBearerToken(req.headers.get("authorization"));
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const vehicles = await listUserVehiclesServer(user.uid);
  return NextResponse.json({ vehicles }, { status: 200 });
}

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

  const parsed = saveVehicleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Validasi data kendaraan gagal" },
      { status: 400 }
    );
  }

  const vehicle = await saveVehicleServer({
    ...parsed.data,
    ownerUid: user.uid,
    ownerName: parsed.data.ownerName || user.name,
  });
  return NextResponse.json({ vehicle }, { status: 200 });
}

export async function DELETE(req: NextRequest) {
  const user = await verifyBearerToken(req.headers.get("authorization"));
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const vehicleId = req.nextUrl.searchParams.get("id");
  if (!vehicleId) {
    return NextResponse.json({ error: "ID kendaraan wajib disertakan" }, { status: 400 });
  }

  try {
    await deleteVehicleServer({ vehicleId, ownerUid: user.uid });
    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (err) {
    if (err instanceof Error && err.message === "FORBIDDEN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    return NextResponse.json({ error: "Gagal menghapus kendaraan" }, { status: 400 });
  }
}
