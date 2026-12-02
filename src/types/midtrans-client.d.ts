declare module "midtrans-client" {
  export interface SnapOptions {
    isProduction: boolean;
    serverKey: string;
    clientKey: string;
  }

  export interface SnapTransactionParameter {
    transaction_details: {
      order_id: string;
      gross_amount: number;
    };
    enabled_payments?: string[];
    customer_details?: {
      first_name?: string;
      email?: string;
      phone?: string;
    };
    item_details?: Array<{
      id: string;
      price: number;
      quantity: number;
      name: string;
    }>;
  }

  export interface SnapTransactionResponse {
    token: string;
    redirect_url: string;
  }

  export interface MidtransStatusResponse {
    order_id: string;
    status_code: string;
    gross_amount: string;
    transaction_status: string;
    payment_type?: string;
    signature_key?: string;
    transaction_time?: string;
    settlement_time?: string;
    fraud_status?: string;
  }

  export class Snap {
    constructor(options: SnapOptions);
    createTransaction(
      parameter: SnapTransactionParameter
    ): Promise<SnapTransactionResponse>;
    transaction: {
      status(orderId: string): Promise<MidtransStatusResponse>;
    };
  }
}
