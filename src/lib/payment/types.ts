import type { DeliveryOption, PaymentMethod, Transaction } from "@/types/transaction";

export interface CreateGatewayTransactionInput {
  orderId: string;
  grossAmount: number;
  paymentMethod: PaymentMethod;
  deliveryOption: DeliveryOption;
  customerName: string;
  customerEmail?: string;
  customerPhone?: string;
  plate: string;
  finishUrl?: string;
}

export interface CreateGatewayTransactionOutput {
  provider: "midtrans" | "mock";
  snapToken: string;
  redirectUrl?: string;
  paymentCode: string;
}

export interface MidtransWebhookPayload {
  order_id: string;
  status_code: string;
  gross_amount: string;
  transaction_status: string;
  payment_type: string;
  signature_key: string;
  idempotency_key?: string;
  transaction_time?: string;
}
