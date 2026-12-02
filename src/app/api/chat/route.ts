import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifyBearerToken } from "@/lib/server/firebaseAdmin";
import {
  getLiveChatsServer,
  markLiveChatReadServer,
  sendLiveChatMessageServer,
} from "@/lib/server/store";

const sendChatSchema = z.object({
  targetUid: z.string().optional(),
  message: z.string().min(1, "Pesan tidak boleh kosong").max(1000),
  attachment: z
    .object({
      plate: z.string().optional(),
      transactionId: z.string().optional(),
      label: z.string().optional(),
    })
    .optional(),
});

export async function GET(req: NextRequest) {
  const user = await verifyBearerToken(req.headers.get("authorization"));
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const data = await getLiveChatsServer(user);
  return NextResponse.json(data, { status: 200 });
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

  const parsed = sendChatSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Pesan tidak valid" },
      { status: 400 }
    );
  }

  const chat = await sendLiveChatMessageServer({
    requester: user,
    targetUid: parsed.data.targetUid,
    message: parsed.data.message,
    attachment: parsed.data.attachment,
  });
  return NextResponse.json({ chat }, { status: 200 });
}

export async function PATCH(req: NextRequest) {
  const user = await verifyBearerToken(req.headers.get("authorization"));
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let targetUid: string | undefined;
  try {
    const body = (await req.json()) as { targetUid?: string };
    targetUid = body?.targetUid;
  } catch {
    targetUid = undefined;
  }

  await markLiveChatReadServer({ requester: user, targetUid });
  return NextResponse.json({ ok: true }, { status: 200 });
}
