import type { UserRole } from "@/types/user";

export type TicketCategory =
  | "VERIFIKASI_DS"
  | "PEMBAYARAN"
  | "PENGIRIMAN"
  | "LAINNYA";

export type TicketStatus = "TERBUKA" | "DIPROSES" | "SELESAI";

export interface TicketMessage {
  id: string;
  senderUid: string;
  senderName: string;
  senderRole: UserRole;
  message: string;
  createdAt: string;
}

export interface SupportTicket {
  id: string;
  ownerUid: string;
  ownerName: string;
  transactionId?: string;
  plate?: string;
  category: TicketCategory;
  subject: string;
  status: TicketStatus;
  unreadByUser: boolean;
  unreadByAdmin: boolean;
  messages: TicketMessage[];
  createdAt: string;
  updatedAt: string;
}
