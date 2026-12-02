export type WebhookLogStatus = "SUKSES" | "DUPLIKAT" | "GAGAL" | "RETRY";

export interface WebhookLog {
  id: string;
  transactionId: string;
  ownerUid: string;
  provider: "midtrans" | "mock" | "system";
  event: string;
  status: WebhookLogStatus;
  signatureValid: boolean;
  isDuplicate: boolean;
  idempotencyKey?: string;
  message: string;
  payload: Record<string, unknown>;
  receivedAt: string;
}
