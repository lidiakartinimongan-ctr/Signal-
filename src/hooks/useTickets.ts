"use client";

import { useEffect, useMemo, useState } from "react";
import { subscribeUserTickets } from "@/lib/firebase/firestore";
import type { SupportTicket } from "@/types/ticket";

export function useTickets(ownerUid?: string) {
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!ownerUid) {
      setTickets([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const unsub = subscribeUserTickets(ownerUid, (list) => {
      setTickets(list);
      setLoading(false);
    });
    return () => unsub();
  }, [ownerUid]);

  const unreadTicketCount = useMemo(
    () => tickets.filter((t) => t.unreadByUser).length,
    [tickets]
  );

  return { tickets, unreadTicketCount, loading };
}
