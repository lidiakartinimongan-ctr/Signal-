import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifyBearerToken } from "@/lib/server/firebaseAdmin";
import { updateUserProfileServer } from "@/lib/server/store";

const updateProfileSchema = z.object({
  name: z.string().min(3, "Nama lengkap minimal 3 karakter").optional(),
  nik: z
    .string()
    .regex(/^\d{16}$/, "NIK wajib 16 digit angka")
    .optional(),
  kkNumber: z
    .string()
    .regex(/^\d{16}$/, "Nomor Kartu Keluarga (KK) wajib 16 digit angka")
    .optional(),
  email: z.string().email("Format email tidak valid").optional(),
  phone: z
    .string()
    .min(9, "Nomor telepon minimal 9 digit")
    .max(16, "Nomor telepon maksimal 16 digit")
    .optional(),
  address: z
    .object({
      street: z.string().min(5, "Alamat jalan minimal 5 karakter"),
      rtRw: z.string().min(2, "RT/RW wajib diisi"),
      kelurahan: z.string().min(2, "Kelurahan wajib diisi"),
      kecamatan: z.string().min(2, "Kecamatan wajib diisi"),
      city: z.string().min(2, "Kota/Kabupaten wajib diisi"),
      postalCode: z.string().regex(/^\d{5}$/, "Kode pos wajib 5 digit"),
    })
    .optional(),
});

export async function PATCH(req: NextRequest) {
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

  const parsed = updateProfileSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message || "Validasi profil gagal";
    return NextResponse.json({ error: firstIssue }, { status: 400 });
  }

  try {
    const profile = await updateUserProfileServer({
      requester: user,
      ...parsed.data,
    });
    return NextResponse.json({ profile }, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal memperbarui profil" },
      { status: 400 }
    );
  }
}
