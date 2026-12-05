import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isStaffRole, verifyBearerToken } from "@/lib/server/firebaseAdmin";
import { deleteTransactionByAdminServer } from "@/lib/server/store";

const deleteSchema = z.object({
  transactionId: z.string().min(4),
  confirmText: z.string().min(1, "Ketik kata verifikasi penghapusan terlebih dahulu"),
  reason: z.string().optional(),
});

export async function POST(req: NextRequest) {
  const user = await verifyBearerToken(req.headers.get("authorization"));
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isStaffRole(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = deleteSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message || "Validasi gagal";
    return NextResponse.json({ error: firstIssue }, { status: 400 });
  }

  try {
    const result = await deleteTransactionByAdminServer({
      ...parsed.data,
      staff: user,
    });
    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    if (err instanceof Error && err.message === "NOT_FOUND") {
      return NextResponse.json({ error: "Pengajuan tidak ditemukan" }, { status: 404 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal menghapus pengajuan" },
      { status: 400 }
    );
  }
}
