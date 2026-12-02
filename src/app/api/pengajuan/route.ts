import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifyBearerToken } from "@/lib/server/firebaseAdmin";
import { submitDsApplicationServer } from "@/lib/server/store";

const dsSchema = z.object({
  transactionId: z.string().optional(),
  ownerName: z.string().min(3, "Nama lengkap minimal 3 karakter"),
  nik: z
    .string()
    .refine((v) => v === "" || /^\d{16}$/.test(v), "NIK wajib 16 digit angka sesuai e-KTP")
    .optional(),
  phone: z
    .string()
    .min(9, "Nomor HP minimal 9 digit")
    .max(16, "Nomor HP maksimal 16 digit"),
  address: z.object({
    street: z.string().min(5, "Alamat jalan minimal 5 karakter"),
    rtRw: z.string().min(2, "RT/RW wajib diisi"),
    kelurahan: z.string().min(2, "Kelurahan/Desa wajib diisi"),
    kecamatan: z.string().min(2, "Kecamatan wajib diisi"),
    city: z.string().min(2, "Kota/Kabupaten wajib diisi"),
    postalCode: z.string().regex(/^\d{5}$/, "Kode pos wajib 5 digit"),
  }),
  plate: z
    .string()
    .min(4, "Plat nomor tidak valid")
    .max(15, "Plat nomor maksimal 15 karakter"),
  chassisLast5: z
    .string()
    .regex(/^[A-Za-z0-9]{5}$/, "5 digit terakhir nomor rangka wajib 5 karakter alfanumerik"),
  bpkbNumber: z.string().optional(),
  brand: z.string().min(2, "Merk/Tipe kendaraan wajib diisi"),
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
    .min(1980, "Tahun kendaraan tidak valid")
    .max(new Date().getFullYear() + 1, "Tahun kendaraan melebihi batas"),
  stnkExpiry: z.string().min(8, "Tanggal masa berlaku STNK wajib diisi"),
  samsatRegion: z.string().min(3, "Wilayah Samsat wajib dipilih"),
  deliveryOption: z.enum(["AMBIL_SAMSAT", "SKH", "EXPRESS", "SAME_DAY"]),
  shippingAddress: z.string().min(8, "Alamat pengiriman TBPKP minimal 8 karakter"),
  courierNote: z.string().optional(),
  agreedStatement: z.literal(true, {
    errorMap: () => ({ message: "Wajib menyetujui pernyataan kebenaran data DS" }),
  }),
  signerName: z.string().min(3, "Nama penandatangan pernyataan DS wajib diisi"),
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

  const parsed = dsSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message || "Validasi data DS gagal";
    return NextResponse.json(
      { error: firstIssue, details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const result = await submitDsApplicationServer({
      ...parsed.data,
      ownerUid: user.uid,
      ownerEmail: user.email,
    });
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    if (err instanceof Error && err.message === "FORBIDDEN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal menyimpan pengajuan DS" },
      { status: 400 }
    );
  }
}
