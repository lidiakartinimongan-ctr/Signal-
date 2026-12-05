"use client";

import { useEffect, useMemo, useState } from "react";
import {
  subscribeUserTransactions,
  subscribeWebhookLogs,
} from "@/lib/firebase/firestore";
import { deduplicateTransactionsPerVehicle } from "@/lib/utils/vehicleEligibility";
import { useAppStore } from "@/store/appStore";
import type { Transaction } from "@/types/transaction";
import type { WebhookLog } from "@/types/webhook";

export function useTransaction(ownerUid?: string) {
  const selectedTxId = useAppStore((s) => s.selectedTxId);
  const setSelectedTxId = useAppStore((s) => s.setSelectedTxId);

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [logs, setLogs] = useState<WebhookLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!ownerUid) {
      setTransactions([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const unsub = subscribeUserTransactions(
      ownerUid,
      (list) => {
        setTransactions(deduplicateTransactionsPerVehicle(list));
        setLoading(false);
        setError(null);
      },
      (err) => {
        setError(err.message);
        setLoading(false);
      }
    );
    return () => unsub();
  }, [ownerUid]);

  const activeTransaction = useMemo(() => {
    if (transactions.length === 0) return null;
    if (selectedTxId) {
      const found = transactions.find((t) => t.id === selectedTxId);
      if (found) return found;
    }
    return transactions[0];
  }, [transactions, selectedTxId]);

  useEffect(() => {
    if (!ownerUid || !activeTransaction?.id) {
      setLogs([]);
      return;
    }
    return subscribeWebhookLogs(activeTransaction.id, ownerUid, setLogs);
  }, [ownerUid, activeTransaction?.id]);

  return {
    transactions,
    transaction: activeTransaction,
    selectedTxId: activeTransaction?.id ?? null,
    setSelectedTxId,
    logs,
    loading,
    error,
  };
}
