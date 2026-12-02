import { db } from "./firebaseAdmin";

export async function isIdempotencyKeyProcessed(
  idempotencyKey: string
): Promise<boolean> {
  const snap = await db.collection("idempotencyKeys").doc(idempotencyKey).get();
  return snap.exists;
}
