import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifyBearerToken } from "@/lib/server/firebaseAdmin";
import { createTicketServer, listTicketsServer } from "@/lib/server/store";

const createTicketSchema = z.object({
  category: z.enum(["VERIFIKASI_DS", "PEMBAYARAN", "PENGIRIMAN", "LAINNYA"]),
  subject: z.string().min(4, "Subjek minimal 4 karakter"),
  message: z.string().min(5, "Pesan minimal 5 karakter"),
  transactionId: z.string().optional(),
  plate: z.string().optional(),
});

export async function GET(req: NextRequest) {
  const user = await verifyBearerToken(req.headers.get("authorization"));
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const tickets = await listTicketsServer(user);
  return NextResponse.json({ tickets }, { status: 200 });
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

  const parsed = createTicketSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Validasi tiket gagal" },
      { status: 400 }
    );
  }

  const ticket = await createTicketServer({
    requester: user,
    ...parsed.data,
  });
  return NextResponse.json({ ticket }, { status: 201 });
}
