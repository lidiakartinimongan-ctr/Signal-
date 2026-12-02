"use client";

import { useEffect, useState } from "react";
import { subscribeUserLiveChat } from "@/lib/firebase/firestore";
import type { LiveChatThread, StaffPresence } from "@/types/chat";

export function useLiveChat(uid?: string) {
  const [chat, setChat] = useState<LiveChatThread | null>(null);
  const [presence, setPresence] = useState<StaffPresence>({
    online: false,
    staffName: "Petugas Samsat",
    lastSeenAt: new Date(0).toISOString(),
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!uid) {
      setChat(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    const unsub = subscribeUserLiveChat(
      uid,
      (c) => {
        setChat(c);
        setLoading(false);
      },
      (p) => {
        setPresence(p);
      }
    );
    return () => unsub();
  }, [uid]);

  return {
    chat,
    presence,
    unreadChatCount: chat?.unreadByUser ? 1 : 0,
    loading,
  };
}
