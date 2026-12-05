"use client";

import { create } from "zustand";

export interface ToastMessage {
  id: string;
  type: "success" | "error" | "warning" | "info";
  message: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  at: string;
  read: boolean;
  href?: string;
}

interface AppState {
  selectedTxId: string | null;
  toast: ToastMessage | null;
  notifications: NotificationItem[];
  setSelectedTxId: (txId: string | null) => void;
  showToast: (type: ToastMessage["type"], message: string) => void;
  clearToast: () => void;
  addNotification: (title: string, body: string, href?: string) => void;
  markAllNotificationsRead: () => void;
}

export const useAppStore = create<AppState>((set) => ({
  selectedTxId: null,
  toast: null,
  notifications: [],
  setSelectedTxId: (txId) => set({ selectedTxId: txId }),
  showToast: (type, message) =>
    set({
      toast: { id: `${Date.now()}`, type, message },
    }),
  clearToast: () => set({ toast: null }),
  addNotification: (title, body, href) =>
    set((s) => ({
      notifications: [
        {
          id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          title,
          body,
          at: new Date().toLocaleTimeString("id-ID", {
            hour: "2-digit",
            minute: "2-digit",
          }),
          read: false,
          ...(href ? { href } : {}),
        },
        ...s.notifications.slice(0, 14),
      ],
    })),
  markAllNotificationsRead: () =>
    set((s) => ({
      notifications: s.notifications.map((n) => ({ ...n, read: true })),
    })),
}));
