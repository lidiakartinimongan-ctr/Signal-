import { NextRequest, NextResponse } from "next/server";
import { isStaffRole, verifyBearerToken } from "@/lib/server/firebaseAdmin";
import { getAdminOverviewServer } from "@/lib/server/store";

export async function GET(req: NextRequest) {
  const user = await verifyBearerToken(req.headers.get("authorization"));
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isStaffRole(user.role)) {
    return NextResponse.json(
      { error: "Forbidden: Role petugas (admin / samsat / cs) diperlukan" },
      { status: 403 }
    );
  }

  const summary = await getAdminOverviewServer();
  return NextResponse.json(summary, { status: 200 });
}
