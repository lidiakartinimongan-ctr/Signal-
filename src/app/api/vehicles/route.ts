import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifyBearerToken } from "@/lib/server/firebaseAdmin";
import {
  deleteVehicleServer,
  listUserVehiclesServer,
  saveVehicleServer,
} from "@/lib/server/store";

const saveVehicleSchema = z.object({
  vehicleId: z.string().optional(),
  plate: z
    .string()
    .min(4, "Plat nomor tidak valid")
    .max(15, "Plat nomor maksimal 15 karakter"),
  chassisLast5: z
    .string()
    .regex(/^[A-Za-z0-9]{5}$/, "5 digit terakhir nomor rangka wajib 5 karakter"),
  ownerName: z.string().optional(),
  ownershipType: z.enum(["SENDIRI", "KELUARGA_KK"]).optional(),
  ownerNik: z
    .string()
    .refine((v) => v === "" || /^\d{16}$/.test(v), "NIK pemilik wajib 16 digit angka")
    .optional(),
  kkNumber: z
    .string()
    .refine((v) => v === "" || /^\d{16}$/.test(v), "Nomor KK wajib 16 digit angka")
    .optional(),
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
  stnkExpiry: z.string().optional(),
  samsatRegion: z.string().min(3, "Wilayah Samsat wajib dipilih"),
}).superRefine((data, ctx) => {
  if (data.ownershipType === "KELUARGA_KK") {
    if (!data.ownerName || data.ownerName.trim().length < 3) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["ownerName"],
        message: "Nama pemilik di STNK wajib diisi minimal 3 karakter",
      });
    }
    if (!data.vehicleId && (!data.ownerNik || !/^\d{16}$/.test(data.ownerNik.trim()))) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["ownerNik"],
        message: "NIK pemilik kendaraan wajib 16 digit angka",
      });
    }
  }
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

  try {
    const vehicle = await saveVehicleServer({
      ...parsed.data,
      ownerUid: user.uid,
      ownerName: parsed.data.ownerName || user.name,
      ownerNik: parsed.data.ownerNik?.trim() || undefined,
      kkNumber: parsed.data.kkNumber?.trim() || undefined,
    });
    return NextResponse.json({ vehicle }, { status: 200 });
  } catch (err) {
    if (err instanceof Error && err.message === "FORBIDDEN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal menyimpan kendaraan" },
      { status: 400 }
    );
  }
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
    const result = await deleteVehicleServer({ vehicleId, ownerUid: user.uid });
    return NextResponse.json({ ok: true, ...result }, { status: 200 });
  } catch (err) {
    if (err instanceof Error && err.message === "FORBIDDEN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    return NextResponse.json({ error: "Gagal menghapus kendaraan" }, { status: 400 });
  }
}
