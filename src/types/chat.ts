import type { UserRole } from "@/types/user";

export interface ChatMessage {
  id: string;
  senderUid: string;
  senderName: string;
  senderRole: UserRole;
  message: string;
  attachment?: {
    plate?: string;
    transactionId?: string;
    label?: string;
  };
  createdAt: string;
}

export interface LiveChatThread {
  uid: string;
  ownerName: string;
  ownerEmail?: string;
  unreadByUser: boolean;
  unreadByAdmin: boolean;
  lastMessageAt: string;
  lastMessageText: string;
  messages: ChatMessage[];
}

export interface StaffPresence {
  online: boolean;
  staffName: string;
  lastSeenAt: string;
}
