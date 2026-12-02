import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifyBearerToken } from "@/lib/server/firebaseAdmin";
import { markTicketReadServer, replyTicketServer } from "@/lib/server/store";

const replySchema = z.object({
  message: z.string().min(2, "Pesan balasan minimal 2 karakter"),
  status: z.enum(["TERBUKA", "DIPROSES", "SELESAI"]).optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: { id: string } }
) {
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

  const parsed = replySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Validasi pesan gagal" },
      { status: 400 }
    );
  }

  try {
    const ticket = await replyTicketServer({
      ticketId: context.params.id,
      requester: user,
      message: parsed.data.message,
      status: parsed.data.status,
    });
    return NextResponse.json({ ticket }, { status: 200 });
  } catch (err) {
    if (err instanceof Error && err.message === "FORBIDDEN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    if (err instanceof Error && err.message === "NOT_FOUND") {
      return NextResponse.json({ error: "Tiket tidak ditemukan" }, { status: 404 });
    }
    return NextResponse.json({ error: "Gagal mengirim balasan" }, { status: 400 });
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: { id: string } }
) {
  const user = await verifyBearerToken(req.headers.get("authorization"));
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    await markTicketReadServer({ ticketId: context.params.id, requester: user });
    return NextResponse.json({ ok: true }, { status: 200 });
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
}
