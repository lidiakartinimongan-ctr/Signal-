"use client";

import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  where,
} from "firebase/firestore";
import { getAuthToken } from "@/lib/firebase/auth";
import { getFirebaseClient } from "@/lib/firebase/client";
import { normalizeTransaction } from "@/lib/utils/normalizeTransaction";
import type { LiveChatThread, StaffPresence } from "@/types/chat";
import type { SupportTicket } from "@/types/ticket";
import type { Vehicle } from "@/types/user";
import type { Transaction } from "@/types/transaction";
import type { WebhookLog } from "@/types/webhook";

export function subscribeUserTransactions(
  ownerUid: string,
  onData: (txs: Transaction[]) => void,
  onError?: (err: Error) => void
): () => void {
  const { db, configured } = getFirebaseClient();

  if (configured && db) {
    const q = query(
      collection(db, "transactions"),
      where("ownerUid", "==", ownerUid),
      limit(30)
    );
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) =>
            normalizeTransaction({ ...(d.data() as Partial<Transaction>), id: d.id })
          )
          .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
        onData(list);
      },
      (err) => {
        onError?.(err);
      }
    );
  }

  let active = true;
  const fetchList = async () => {
    try {
      const token = await getAuthToken();
      if (!token) return;
      const res = await fetch("/api/transactions", {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      if (res.ok && active) {
        const data = (await res.json()) as { transactions: Transaction[] };
        onData(data.transactions ?? []);
      }
    } catch (e) {
      if (active) onError?.(e instanceof Error ? e : new Error("Gagal memuat transaksi"));
    }
  };
  void fetchList();

  const evt = `signalplus-txs-${ownerUid}`;
  const listener = () => void fetchList();
  let bc: BroadcastChannel | null = null;
  if (typeof window !== "undefined") {
    window.addEventListener(evt, listener);
    window.addEventListener("signalplus-tx-global", listener);
    if ("BroadcastChannel" in window) {
      bc = new BroadcastChannel("signalplus-tx-channel");
      bc.onmessage = listener;
    }
  }
  return () => {
    active = false;
    if (typeof window !== "undefined") {
      window.removeEventListener(evt, listener);
      window.removeEventListener("signalplus-tx-global", listener);
    }
    bc?.close();
  };
}

export function notifyLocalTransactionUpdate(ownerUid?: string) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event("signalplus-tx-global"));
  if (ownerUid) {
    window.dispatchEvent(new Event(`signalplus-txs-${ownerUid}`));
  }
  if ("BroadcastChannel" in window) {
    const bc = new BroadcastChannel("signalplus-tx-channel");
    bc.postMessage({ updatedAt: Date.now() });
    bc.close();
  }
}

export function subscribeWebhookLogs(
  transactionId: string,
  ownerUid: string,
  onData: (logs: WebhookLog[]) => void
): () => void {
  const { db, configured } = getFirebaseClient();
  let active = true;
  let latestLogs: WebhookLog[] = [];

  const deliverLogs = (next: WebhookLog[]) => {
    if (!active) return;
    if (next.length > 0 || latestLogs.length === 0) {
      latestLogs = next;
      onData(next);
    }
  };

  const fetchLogs = async () => {
    try {
      const token = await getAuthToken();
      if (!token) return;
      const res = await fetch(`/api/transactions/${encodeURIComponent(transactionId)}`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      if (res.ok && active) {
        const data = (await res.json()) as { logs: WebhookLog[] };
        deliverLogs(data.logs ?? []);
      }
    } catch {
      // ignore
    }
  };

  void fetchLogs();

  const listener = () => void fetchLogs();
  if (typeof window !== "undefined") {
    window.addEventListener("signalplus-tx-global", listener);
  }

  let unsubSnapshot: (() => void) | null = null;
  if (configured && db) {
    const q = query(
      collection(db, "webhookLogs"),
      where("transactionId", "==", transactionId),
      where("ownerUid", "==", ownerUid),
      limit(30)
    );
    unsubSnapshot = onSnapshot(
      q,
      (snap) => {
        const logs = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }) as WebhookLog)
          .sort((a, b) => b.receivedAt.localeCompare(a.receivedAt));
        if (logs.length > 0 || latestLogs.length === 0) {
          deliverLogs(logs);
        }
      },
      () => {
        void fetchLogs();
      }
    );
  }

  return () => {
    active = false;
    unsubSnapshot?.();
    if (typeof window !== "undefined") {
      window.removeEventListener("signalplus-tx-global", listener);
    }
  };
}

export function subscribeUserTickets(
  ownerUid: string,
  onData: (tickets: SupportTicket[]) => void
): () => void {
  const { db, configured } = getFirebaseClient();

  if (configured && db) {
    const q = query(
      collection(db, "tickets"),
      where("ownerUid", "==", ownerUid),
      limit(30)
    );
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }) as SupportTicket)
          .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
        onData(list);
      },
      () => onData([])
    );
  }

  let active = true;
  const fetchTickets = async () => {
    try {
      const token = await getAuthToken();
      if (!token) return;
      const res = await fetch("/api/tickets", {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      if (res.ok && active) {
        const data = (await res.json()) as { tickets: SupportTicket[] };
        onData(data.tickets ?? []);
      }
    } catch {
      // ignore
    }
  };
  void fetchTickets();

  const listener = () => void fetchTickets();
  if (typeof window !== "undefined") {
    window.addEventListener("signalplus-tickets-change", listener);
  }
  return () => {
    active = false;
    if (typeof window !== "undefined") {
      window.removeEventListener("signalplus-tickets-change", listener);
    }
  };
}

export function notifyLocalTicketsUpdate() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event("signalplus-tickets-change"));
}

function isPresenceOnline(raw?: Partial<StaffPresence> | null): StaffPresence {
  const lastSeenAt = raw?.lastSeenAt || new Date(0).toISOString();
  const ageMs = Date.now() - Date.parse(lastSeenAt);
  const online = Boolean(raw?.online) && Number.isFinite(ageMs) && ageMs < 90_000;
  return {
    online,
    staffName: raw?.staffName || "Petugas Samsat",
    lastSeenAt,
  };
}

function attachChatSyncListeners(onTrigger: () => void, pollIntervalMs: number): () => void {
  const timer = setInterval(onTrigger, pollIntervalMs);
  let bc: BroadcastChannel | null = null;
  if (typeof window !== "undefined") {
    window.addEventListener("signalplus-chat-change", onTrigger);
    if ("BroadcastChannel" in window) {
      bc = new BroadcastChannel("signalplus-chat-channel");
      bc.onmessage = onTrigger;
    }
  }
  return () => {
    clearInterval(timer);
    if (typeof window !== "undefined") {
      window.removeEventListener("signalplus-chat-change", onTrigger);
    }
    bc?.close();
  };
}

export function subscribeUserLiveChat(
  uid: string,
  onChat: (chat: LiveChatThread | null) => void,
  onPresence: (presence: StaffPresence) => void
): () => void {
  const { db, configured } = getFirebaseClient();
  let active = true;
  let latestChat: LiveChatThread | null = null;

  const deliverChat = (next: LiveChatThread | null) => {
    if (!active) return;
    if (next) {
      if (
        !latestChat ||
        next.messages.length >= latestChat.messages.length ||
        next.lastMessageAt >= latestChat.lastMessageAt
      ) {
        latestChat = next;
      }
      onChat(latestChat);
    } else if (!latestChat) {
      onChat(null);
    }
  };

  const loadFromApi = async () => {
    try {
      const token = await getAuthToken();
      if (!token) {
        if (active && !latestChat) onChat(null);
        return;
      }
      const res = await fetch("/api/chat", {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      if (res.ok && active) {
        const data = (await res.json()) as {
          chats: LiveChatThread[];
          presence: StaffPresence;
        };
        deliverChat(data.chats?.[0] ?? null);
        if (data.presence) {
          onPresence(data.presence);
        }
      } else if (active && !latestChat) {
        onChat(null);
      }
    } catch {
      if (active && !latestChat) onChat(null);
    }
  };

  void loadFromApi();
  const cleanupSync = attachChatSyncListeners(() => void loadFromApi(), 6_000);

  if (configured && db) {
    let latestPresenceRaw: Partial<StaffPresence> | null = null;

    const unsubChat = onSnapshot(
      doc(db, "chats", uid),
      (snap) => {
        deliverChat(snap.exists() ? (snap.data() as LiveChatThread) : null);
      },
      () => {
        // Fallback ke API jika Firestore rules belum dipublikasikan atau snapshot gagal
        void loadFromApi();
      }
    );

    const unsubPresence = onSnapshot(
      doc(db, "presence", "staff"),
      (snap) => {
        latestPresenceRaw = snap.exists() ? (snap.data() as Partial<StaffPresence>) : null;
        onPresence(isPresenceOnline(latestPresenceRaw));
      },
      () => {
        void loadFromApi();
      }
    );

    const freshnessTimer = setInterval(() => {
      if (latestPresenceRaw) {
        onPresence(isPresenceOnline(latestPresenceRaw));
      }
    }, 15_000);

    return () => {
      active = false;
      cleanupSync();
      unsubChat();
      unsubPresence();
      clearInterval(freshnessTimer);
    };
  }

  return () => {
    active = false;
    cleanupSync();
  };
}

export function subscribeAdminLiveChats(
  onChats: (chats: LiveChatThread[]) => void
): () => void {
  const { db, configured } = getFirebaseClient();
  let active = true;
  let hasApiChats = false;

  const loadFromApi = async () => {
    try {
      const token = await getAuthToken();
      if (!token) return;
      const res = await fetch("/api/chat", {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      if (res.ok && active) {
        const data = (await res.json()) as { chats: LiveChatThread[] };
        const list = data.chats ?? [];
        if (list.length > 0) hasApiChats = true;
        onChats(list);
      }
    } catch {
      // ignore
    }
  };

  void loadFromApi();
  const cleanupSync = attachChatSyncListeners(() => void loadFromApi(), 6_000);

  if (configured && db) {
    const q = query(collection(db, "chats"), limit(50));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as LiveChatThread)
          .sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt));
        if (list.length > 0 || !hasApiChats) {
          onChats(list);
        }
      },
      () => {
        // Fallback ke API jika Firestore rules belum dipublikasikan
        void loadFromApi();
      }
    );

    return () => {
      active = false;
      cleanupSync();
      unsub();
    };
  }

  return () => {
    active = false;
    cleanupSync();
  };
}

export function notifyLocalChatUpdate() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event("signalplus-chat-change"));
  if ("BroadcastChannel" in window) {
    const bc = new BroadcastChannel("signalplus-chat-channel");
    bc.postMessage({ updatedAt: Date.now() });
    bc.close();
  }
}

export function subscribeUserVehicles(
  ownerUid: string,
  onData: (vehicles: Vehicle[]) => void
): () => void {
  const { db, configured } = getFirebaseClient();

  if (configured && db) {
    const q = query(
      collection(db, "vehicles"),
      where("ownerUid", "==", ownerUid),
      limit(30)
    );
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }) as Vehicle)
          .sort((a, b) =>
            (b.updatedAt || b.createdAt).localeCompare(a.updatedAt || a.createdAt)
          );
        onData(list);
      },
      () => onData([])
    );
  }

  let active = true;
  const load = async () => {
    try {
      const token = await getAuthToken();
      if (!token) return;
      const res = await fetch("/api/vehicles", {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      if (res.ok && active) {
        const data = (await res.json()) as { vehicles: Vehicle[] };
        onData(data.vehicles ?? []);
      }
    } catch {
      // ignore
    }
  };
  void load();

  const listener = () => void load();
  if (typeof window !== "undefined") {
    window.addEventListener("signalplus-vehicles-change", listener);
  }
  return () => {
    active = false;
    if (typeof window !== "undefined") {
      window.removeEventListener("signalplus-vehicles-change", listener);
    }
  };
}

export function notifyLocalVehiclesUpdate() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event("signalplus-vehicles-change"));
}
