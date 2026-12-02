export interface IdempotencyCheckResult {
  isDuplicate: boolean;
  reason?: string;
}

export function checkIdempotencyState(params: {
  processedKeys: Set<string> | string[];
  incomingKey: string;
  currentPaymentStatus: string;
}): IdempotencyCheckResult {
  const key = params.incomingKey.trim();
  if (!key) {
    return { isDuplicate: false };
  }

  const keySet =
    params.processedKeys instanceof Set
      ? params.processedKeys
      : new Set(params.processedKeys);

  if (keySet.has(key) || params.currentPaymentStatus === "LUNAS") {
    return {
      isDuplicate: true,
      reason:
        "DUPLIKAT DITOLAK — Idempotency Key sudah diproses, tidak ada double charge.",
    };
  }

  return { isDuplicate: false };
}
