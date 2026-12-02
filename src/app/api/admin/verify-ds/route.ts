import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isStaffRole, verifyBearerToken } from "@/lib/server/firebaseAdmin";
import { verifyDsByAdminServer } from "@/lib/server/store";

const verifyDsSchema = z.object({
  transactionId: z.string().min(4),
  decision: z.enum(["APPROVE", "REVISION"]),
  pkb: z.coerce.number().int().min(0).optional(),
  opsen: z.coerce.number().int().min(0).optional(),
  swdkllj: z.coerce.number().int().min(0).optional(),
  adminNote: z.string().optional(),
  revisionReason: z.string().optional(),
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

  const parsed = verifyDsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validasi gagal" }, { status: 400 });
  }

  try {
    const transaction = await verifyDsByAdminServer({
      ...parsed.data,
      staff: user,
    });
    return NextResponse.json({ transaction }, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal memverifikasi DS" },
      { status: 400 }
    );
  }
}
