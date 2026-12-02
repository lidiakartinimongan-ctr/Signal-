import { NextRequest, NextResponse } from "next/server";
import { verifyBearerToken } from "@/lib/server/firebaseAdmin";
import { listUserTransactionsServer } from "@/lib/server/store";

export async function GET(req: NextRequest) {
  const user = await verifyBearerToken(req.headers.get("authorization"));
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const transactions = await listUserTransactionsServer(user.uid);
  return NextResponse.json({ transactions }, { status: 200 });
}
