import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isStaffRole, verifyBearerToken } from "@/lib/server/firebaseAdmin";
import { getStaffPresenceServer, setStaffPresenceServer } from "@/lib/server/store";

const presenceSchema = z.object({
  online: z.boolean().default(true),
});

export async function GET(req: NextRequest) {
  const user = await verifyBearerToken(req.headers.get("authorization"));
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const presence = await getStaffPresenceServer();
  return NextResponse.json({ presence }, { status: 200 });
}

export async function POST(req: NextRequest) {
  const user = await verifyBearerToken(req.headers.get("authorization"));
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isStaffRole(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let online = true;
  try {
    const body = await req.json();
    const parsed = presenceSchema.safeParse(body);
    if (parsed.success) online = parsed.data.online;
  } catch {
    online = true;
  }

  const presence = await setStaffPresenceServer({ staff: user, online });
  return NextResponse.json({ presence }, { status: 200 });
}
