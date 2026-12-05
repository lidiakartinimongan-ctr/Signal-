import admin from "firebase-admin";
import {
  calculateBillServer,
  DELIVERY_STEPS,
  getDefaultTaxByVehicleType,
  getDeliveryOptionMeta,
} from "@/lib/constants";
import {
  createMidtransSnapTransaction,
  fetchMidtransTransactionStatus,
  getMidtransServerKey,
  isMidtransEnabled,
} from "@/lib/payment/midtrans";
import { buildSignedMockWebhookPayload, createMockSnapTransaction } from "@/lib/payment/mock";
import type { MidtransWebhookPayload } from "@/lib/payment/types";
import {
  getAdminApp,
  getAdminDb,
  isStaffRole,
  type VerifiedRequestUser,
} from "@/lib/server/firebaseAdmin";
import { checkIdempotencyState } from "@/lib/server/idempotency";
import { getEtbpkpExpiryDays, signEtbpkpToken, verifyEtbpkpToken } from "@/lib/server/jwt";
import { isTimestampWithinTolerance, verifyMidtransSignature } from "@/lib/server/verifySignature";
import { maskNik } from "@/lib/utils/maskNik";
import {
  computePaidTaxExpiryIso,
  normalizeTransaction,
} from "@/lib/utils/normalizeTransaction";
import {
  deduplicateTransactionsPerVehicle,
  getVehicleSubmissionEligibility,
} from "@/lib/utils/vehicleEligibility";
import type {
  DeliveryOption,
  DeliveryStatus,
  PaymentMethod,
  Transaction,
} from "@/types/transaction";
import type {
  SupportTicket,
  TicketCategory,
  TicketMessage,
  TicketStatus,
} from "@/types/ticket";
import type { SignalUser, UserAddress, Vehicle, VehicleType } from "@/types/user";
import type { ChatMessage, LiveChatThread, StaffPresence } from "@/types/chat";
import type { WebhookLog } from "@/types/webhook";

interface MemoryStore {
  users: Map<string, SignalUser>;
  vehicles: Map<string, Vehicle>;
  transactions: Map<string, Transaction>;
  orderAliases: Map<string, string>;
  processedKeys: Map<string, Set<string>>;
  webhookLogs: WebhookLog[];
  tickets: Map<string, SupportTicket>;
  chats: Map<string, LiveChatThread>;
  staffPresence: StaffPresence;
  rateLimits: Map<string, number[]>;
}

const globalWithStore = globalThis as typeof globalThis & {
  __signalPlusStoreV2?: MemoryStore;
};

function getMemoryStore(): MemoryStore {
  if (!globalWithStore.__signalPlusStoreV2) {
    globalWithStore.__signalPlusStoreV2 = {
      users: new Map(),
      vehicles: new Map(),
      transactions: new Map(),
      orderAliases: new Map(),
      processedKeys: new Map(),
      webhookLogs: [],
      tickets: new Map(),
      chats: new Map(),
      staffPresence: {
        online: false,
        staffName: "Petugas Samsat",
        lastSeenAt: new Date(0).toISOString(),
      },
      rateLimits: new Map(),
    };
  }
  return globalWithStore.__signalPlusStoreV2;
}

function cleanObj<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj)) as T;
}

function generateTransactionId(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const hh = String(now.getHours()).padStart(2, "0");
  const mm = String(now.getMinutes()).padStart(2, "0");
  const ss = String(now.getSeconds()).padStart(2, "0");
  const rand = String(Math.floor(1000 + Math.random() * 9000));
  return `${y}${m}${d}${hh}${mm}${ss}${rand}`;
}

export function checkRateLimit(uid: string, maxPerMinute = 30): boolean {
  const store = getMemoryStore();
  const now = Date.now();
  const recent = (store.rateLimits.get(uid) || []).filter((ts) => now - ts < 60_000);
  if (recent.length >= maxPerMinute) {
    store.rateLimits.set(uid, recent);
    return false;
  }
  recent.push(now);
  store.rateLimits.set(uid, recent);
  return true;
}

async function writeWebhookLog(entry: Omit<WebhookLog, "id">): Promise<WebhookLog> {
  const log = cleanObj<WebhookLog>({
    ...entry,
    id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  });
  const db = getAdminDb();
  if (db) {
    await db.collection("webhookLogs").doc(log.id).set(log);
  } else {
    const store = getMemoryStore();
    store.webhookLogs.unshift(log);
    if (store.webhookLogs.length > 100) {
      store.webhookLogs = store.webhookLogs.slice(0, 100);
    }
  }
  return log;
}

async function getTxRaw(txId: string): Promise<Transaction | null> {
  const db = getAdminDb();
  if (db) {
    const snap = await db.collection("transactions").doc(txId).get();
    return snap.exists
      ? normalizeTransaction({ ...(snap.data() as Partial<Transaction>), id: snap.id })
      : null;
  }
  const mem = getMemoryStore().transactions.get(txId);
  return mem ? normalizeTransaction(mem) : null;
}

async function saveTxRaw(tx: Transaction): Promise<Transaction> {
  const sanitized = cleanObj(tx);
  const db = getAdminDb();
  if (db) {
    await db.collection("transactions").doc(sanitized.id).set(sanitized);
  } else {
    getMemoryStore().transactions.set(sanitized.id, sanitized);
  }
  return sanitized;
}

async function resolveTransactionIdByOrderId(orderId: string): Promise<string> {
  const db = getAdminDb();
  if (db) {
    const aliasSnap = await db.collection("orderAliases").doc(orderId).get();
    if (aliasSnap.exists) {
      return String(aliasSnap.data()?.transactionId || orderId);
    }
    return orderId;
  }
  return getMemoryStore().orderAliases.get(orderId) || orderId;
}

export interface SubmitDsInput {
  transactionId?: string;
  ownerUid: string;
  ownerName: string;
  ownerEmail?: string;
  nik?: string;
  phone: string;
  address: UserAddress;
  plate: string;
  chassisLast5: string;
  bpkbNumber?: string;
  brand: string;
  vehicleType: VehicleType;
  year: number;
  stnkExpiry?: string;
  samsatRegion: string;
  deliveryOption: DeliveryOption;
  shippingAddress: string;
  courierNote?: string;
  agreedStatement: boolean;
  signerName: string;
}

export async function submitDsApplicationServer(input: SubmitDsInput): Promise<{
  transaction: Transaction;
  vehicle: Vehicle;
}> {
  const now = new Date().toISOString();
  const normalizedPlate = input.plate.trim().toUpperCase().replace(/\s+/g, " ");
  const db = getAdminDb();
  const store = getMemoryStore();

  let existingTx: Transaction | null = null;
  if (input.transactionId) {
    existingTx = await getTxRaw(input.transactionId);
    if (existingTx && existingTx.ownerUid !== input.ownerUid) {
      throw new Error("FORBIDDEN");
    }
    if (
      existingTx &&
      existingTx.payment.status === "LUNAS"
    ) {
      throw new Error("Transaksi sudah LUNAS dan tidak dapat diubah lagi.");
    }
  }

  const userTransactions = await listUserTransactionsServer(input.ownerUid);
  const eligibility = getVehicleSubmissionEligibility(
    normalizedPlate,
    userTransactions,
    input.transactionId
  );
  if (!eligibility.eligible) {
    throw new Error(
      eligibility.reason ||
        `Kendaraan ${normalizedPlate} belum memenuhi syarat untuk pengajuan DS ulang.`
    );
  }
  if (!existingTx && eligibility.status === "PERLU_REVISI" && eligibility.transaction) {
    existingTx = eligibility.transaction;
  }

  const vehicleId =
    existingTx?.vehicleId ||
    `veh-${input.ownerUid.slice(0, 6)}-${normalizedPlate.replace(/\s+/g, "").toLowerCase()}`;

  let existingVehicle: Vehicle | undefined;
  if (db) {
    const vehSnap = await db.collection("vehicles").doc(vehicleId).get();
    if (vehSnap.exists) {
      existingVehicle = vehSnap.data() as Vehicle;
    }
  } else {
    existingVehicle = store.vehicles.get(vehicleId);
  }

  let fallbackNikMasked = "Belum diisi";
  if (db) {
    const existingUserSnap = await db.collection("users").doc(input.ownerUid).get();
    if (existingUserSnap.exists) {
      fallbackNikMasked = (existingUserSnap.data()?.nikMasked as string) || "Belum diisi";
    }
  } else {
    fallbackNikMasked = store.users.get(input.ownerUid)?.nikMasked || "Belum diisi";
  }

  const providedValidNik = Boolean(input.nik && /^\d{16}$/.test(input.nik.trim()));
  const nikMasked = providedValidNik
    ? maskNik(input.nik!)
    : existingVehicle?.ownershipType === "KELUARGA_KK" && existingVehicle?.ownerNikMasked
    ? existingVehicle.ownerNikMasked
    : fallbackNikMasked !== "Belum diisi"
    ? fallbackNikMasked
    : existingVehicle?.ownerNikMasked || "Belum diisi";

  if (!nikMasked || nikMasked === "Belum diisi") {
    throw new Error("NIK wajib 16 digit angka sesuai e-KTP.");
  }

  const resolvedStnkExpiry =
    input.stnkExpiry?.trim() || existingTx?.stnkExpiry || existingVehicle?.stnkExpiry || now;

  const profileNikMasked =
    existingVehicle?.ownershipType === "KELUARGA_KK" && fallbackNikMasked !== "Belum diisi"
      ? fallbackNikMasked
      : nikMasked;

  // Update user profile (preserving existing role)
  if (db) {
    const userRef = db.collection("users").doc(input.ownerUid);
    const userSnap = await userRef.get();
    const existingRole = userSnap.exists ? (userSnap.data()?.role as SignalUser["role"]) : "warga";
    const profileUpdate: Partial<SignalUser> = {
      uid: input.ownerUid,
      name: input.ownerName.trim(),
      email: input.ownerEmail || (userSnap.data()?.email as string) || "",
      phone: input.phone.trim(),
      nikMasked: profileNikMasked,
      address: cleanObj(input.address),
      role: existingRole || "warga",
      profileCompleted: true,
      updatedAt: now,
      ...(userSnap.exists ? {} : { createdAt: now }),
    };
    await userRef.set(profileUpdate, { merge: true });
  } else {
    const prevUser = store.users.get(input.ownerUid);
    store.users.set(input.ownerUid, {
      uid: input.ownerUid,
      name: input.ownerName.trim(),
      email: input.ownerEmail || prevUser?.email || "",
      phone: input.phone.trim(),
      nikMasked: profileNikMasked,
      address: cleanObj(input.address),
      role: prevUser?.role || "warga",
      profileCompleted: true,
      createdAt: prevUser?.createdAt || now,
      updatedAt: now,
    });
  }

  const vehicle: Vehicle = cleanObj({
    id: vehicleId,
    ownerUid: input.ownerUid,
    ownerName: existingVehicle?.ownerName || input.ownerName.trim(),
    ownershipType: existingVehicle?.ownershipType || "SENDIRI",
    ownerNikMasked:
      existingVehicle?.ownershipType === "KELUARGA_KK" && providedValidNik
        ? maskNik(input.nik!)
        : existingVehicle?.ownerNikMasked,
    plate: normalizedPlate,
    chassisLast5: input.chassisLast5.trim().toUpperCase(),
    bpkbNumber: input.bpkbNumber?.trim().toUpperCase() || undefined,
    brand: input.brand.trim(),
    vehicleType: input.vehicleType,
    year: input.year,
    stnkExpiry: resolvedStnkExpiry,
    samsatRegion: input.samsatRegion,
    verificationStatus: "MENUNGGU_VERIFIKASI",
    createdAt: existingVehicle?.createdAt || existingTx?.createdAt || now,
    updatedAt: now,
  });

  if (db) {
    await db.collection("vehicles").doc(vehicle.id).set(vehicle, { merge: true });
  } else {
    store.vehicles.set(vehicle.id, vehicle);
  }

  const txId = existingTx?.id || generateTransactionId();
  const deliveryMeta = getDeliveryOptionMeta(input.deliveryOption);
  const baseTax = getDefaultTaxByVehicleType(input.vehicleType);
  const bill = calculateBillServer(input.deliveryOption, baseTax);
  const etaDate = new Date(Date.now() + Math.max(1, deliveryMeta.etaDays) * 86400000).toISOString();

  const transaction: Transaction = {
    id: txId,
    ownerUid: input.ownerUid,
    ownerName: input.ownerName.trim(),
    vehicleId: vehicle.id,
    plate: normalizedPlate,
    vehicleBrand: `${input.brand.trim()} (${input.year})`,
    stnkExpiry: resolvedStnkExpiry,
    submissionStatus: "MENUNGGU_VERIFIKASI_ADMIN",
    ds: {
      nikMasked,
      phone: input.phone.trim(),
      chassisLast5: input.chassisLast5.trim().toUpperCase(),
      bpkbNumber: input.bpkbNumber?.trim().toUpperCase() || undefined,
      vehicleType: input.vehicleType,
      year: input.year,
      samsatRegion: input.samsatRegion,
      shippingAddress: input.shippingAddress.trim(),
      courierNote: input.courierNote?.trim() || undefined,
      agreedStatement: input.agreedStatement,
      signerName: input.signerName.trim(),
      signedAt: now,
    },
    bill,
    payment: existingTx?.payment || {
      method: "QRIS",
      provider: isMidtransEnabled() ? "midtrans" : "mock",
      orderId: txId,
      idempotencyKey: `PAY-${txId}-001`,
      status: "PENDING",
    },
    delivery: {
      option: input.deliveryOption,
      courier: deliveryMeta.courier,
      resi: existingTx?.delivery.resi || "",
      address: input.shippingAddress.trim(),
      status: "DIPROSES",
      estimatedArrival: etaDate,
      courierNote: input.courierNote?.trim() || undefined,
    },
    eTbpkp: null,
    statusHistory: [
      ...(existingTx?.statusHistory || []),
      {
        status: existingTx ? "REVISI_DS_DIKIRIM" : "PENGAJUAN_DS_DIKIRIM",
        label: existingTx
          ? "Perbaikan data DS & kendaraan dikirim ulang ke Admin Samsat"
          : "Pengajuan DS & data kendaraan dikirim ke Admin Samsat untuk verifikasi",
        at: now,
        source: "warga",
        actorName: input.ownerName.trim(),
      },
    ],
    createdAt: existingTx?.createdAt || now,
    updatedAt: now,
  };

  const savedTx = await saveTxRaw(transaction);
  return { transaction: savedTx, vehicle };
}

export async function listUserTransactionsServer(ownerUid: string): Promise<Transaction[]> {
  const db = getAdminDb();
  if (db) {
    const snap = await db
      .collection("transactions")
      .where("ownerUid", "==", ownerUid)
      .limit(30)
      .get();
    const list = snap.docs.map((d) =>
      normalizeTransaction({ ...(d.data() as Partial<Transaction>), id: d.id })
    );
    return deduplicateTransactionsPerVehicle(list);
  }

  const list = Array.from(getMemoryStore().transactions.values())
    .filter((t) => t.ownerUid === ownerUid)
    .map((t) => normalizeTransaction(t));
  return deduplicateTransactionsPerVehicle(list);
}

export async function getTransactionForRequester(
  txId: string,
  requester: VerifiedRequestUser
): Promise<{ transaction: Transaction; logs: WebhookLog[] } | null> {
  const tx = await getTxRaw(txId);
  if (!tx) return null;
  if (tx.ownerUid !== requester.uid && !isStaffRole(requester.role)) {
    throw new Error("FORBIDDEN");
  }
  const logs = await listWebhookLogsServer(tx.id, tx.ownerUid);
  return { transaction: tx, logs };
}

export async function listWebhookLogsServer(
  transactionId: string,
  ownerUid: string
): Promise<WebhookLog[]> {
  const db = getAdminDb();
  if (db) {
    const snap = await db
      .collection("webhookLogs")
      .where("transactionId", "==", transactionId)
      .limit(30)
      .get();
    return snap.docs
      .map((d) => d.data() as WebhookLog)
      .filter((l) => l.ownerUid === ownerUid)
      .sort((a, b) => b.receivedAt.localeCompare(a.receivedAt));
  }

  return getMemoryStore()
    .webhookLogs.filter((l) => l.transactionId === transactionId && l.ownerUid === ownerUid)
    .slice(0, 30);
}

export async function updateDeliveryOptionServer(params: {
  transactionId: string;
  ownerUid: string;
  deliveryOption: DeliveryOption;
  shippingAddress?: string;
}): Promise<Transaction> {
  const tx = await getTxRaw(params.transactionId);
  if (!tx) throw new Error("NOT_FOUND");
  if (tx.ownerUid !== params.ownerUid) throw new Error("FORBIDDEN");
  if (tx.payment.status === "LUNAS") {
    throw new Error("Kurir tidak dapat diubah setelah pembayaran LUNAS.");
  }

  const meta = getDeliveryOptionMeta(params.deliveryOption);
  const newBill = calculateBillServer(params.deliveryOption, {
    pkb: tx.bill.pkb,
    opsen: tx.bill.opsen,
    swdkllj: tx.bill.swdkllj,
  });
  const now = new Date().toISOString();
  const eta = new Date(Date.now() + Math.max(1, meta.etaDays) * 86400000).toISOString();
  const nextAddress = params.shippingAddress?.trim() || tx.delivery.address;

  return saveTxRaw({
    ...tx,
    bill: newBill,
    ds: {
      ...tx.ds,
      shippingAddress: nextAddress,
    },
    delivery: {
      ...tx.delivery,
      option: params.deliveryOption,
      courier: meta.courier,
      address: nextAddress,
      estimatedArrival: eta,
    },
    updatedAt: now,
  });
}

export async function createTransactionServer(params: {
  transactionId: string;
  ownerUid: string;
  ownerName?: string;
  ownerEmail?: string;
  paymentMethod: PaymentMethod;
  deliveryOption: DeliveryOption;
  idempotencyKey?: string;
  appOrigin?: string;
}): Promise<
  | {
      duplicate: true;
      message: string;
      transaction: Transaction;
    }
  | {
      duplicate: false;
      snapToken: string;
      redirectUrl?: string;
      paymentCode: string;
      orderId: string;
      snapOrderId: string;
      idempotencyKey: string;
      provider: "midtrans" | "mock";
      transaction: Transaction;
      signedMockWebhook?: MidtransWebhookPayload;
    }
> {
  const tx = await getTxRaw(params.transactionId);
  if (!tx) throw new Error("NOT_FOUND");
  if (tx.ownerUid !== params.ownerUid) throw new Error("FORBIDDEN");

  let incomingKey = params.idempotencyKey || tx.payment.idempotencyKey;
  const db = getAdminDb();
  const store = getMemoryStore();

  const processedKeys = new Set<string>(store.processedKeys.get(tx.id) || []);
  if (tx.payment.status !== "LUNAS" && processedKeys.has(incomingKey)) {
    processedKeys.delete(incomingKey);
    incomingKey = `PAY-${tx.id.slice(-8)}-${Date.now().toString(36).toUpperCase()}`;
  }
  if (db) {
    const keyRef = db.collection("idempotencyKeys").doc(incomingKey);
    const keyDoc = await keyRef.get();
    if (keyDoc.exists) {
      const mappedTxId = (keyDoc.data() as { transactionId?: string } | undefined)?.transactionId;
      // Jika transaksi ini sendiri belum LUNAS, jangan biarkan kunci idempotency lama/bentrok
      // memblokir tagihan yang berstatus SIAP_BAYAR — bersihkan lock lama jika milik tx ini & rotasi key baru.
      if (tx.payment.status !== "LUNAS") {
        if (!mappedTxId || mappedTxId === tx.id) {
          await keyRef.delete().catch(() => undefined);
        }
        incomingKey = `PAY-${tx.id.slice(-8)}-${Date.now().toString(36).toUpperCase()}`;
      } else {
        processedKeys.add(incomingKey);
      }
    }
  }

  const idemCheck = checkIdempotencyState({
    processedKeys,
    incomingKey,
    currentPaymentStatus: tx.payment.status,
  });

  if (idemCheck.isDuplicate) {
    await writeWebhookLog({
      transactionId: tx.id,
      ownerUid: tx.ownerUid,
      provider: tx.payment.provider,
      event: "createTransaction.duplicate",
      status: "DUPLIKAT",
      signatureValid: true,
      isDuplicate: true,
      idempotencyKey: incomingKey,
      message:
        idemCheck.reason ||
        "DUPLIKAT DITOLAK — Idempotency Key sudah diproses, tidak ada double charge.",
      payload: {
        order_id: tx.id,
        idempotencyKey: incomingKey,
        paymentMethod: params.paymentMethod,
      },
      receivedAt: new Date().toISOString(),
    });

    return {
      duplicate: true,
      message:
        idemCheck.reason ||
        "DUPLIKAT DITOLAK — Idempotency Key sudah diproses, tidak ada double charge.",
      transaction: tx,
    };
  }

  if (tx.submissionStatus !== "SIAP_BAYAR") {
    throw new Error(
      "Pengajuan data DS belum diverifikasi Admin Samsat. Tunggu persetujuan Admin sebelum membayar."
    );
  }

  const serverBill = calculateBillServer(params.deliveryOption, {
    pkb: tx.bill.pkb,
    opsen: tx.bill.opsen,
    swdkllj: tx.bill.swdkllj,
  });
  const deliveryMeta = getDeliveryOptionMeta(params.deliveryOption);
  const now = new Date().toISOString();
  const snapOrderId = `${tx.id}-${Date.now().toString(36).toUpperCase()}`;

  const envOrigin = (
    process.env.NEXT_PUBLIC_APP_BASE_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "")
  ).replace(/\/+$/, "");

  const baseOrigin =
    params.appOrigin && /^https?:\/\//i.test(params.appOrigin)
      ? params.appOrigin.replace(/\/+$/, "")
      : envOrigin;

  const gatewayInput = {
    orderId: snapOrderId,
    grossAmount: serverBill.total,
    paymentMethod: params.paymentMethod,
    deliveryOption: params.deliveryOption,
    customerName: params.ownerName || tx.ownerName,
    customerEmail: params.ownerEmail,
    customerPhone: tx.ds.phone,
    plate: tx.plate,
    finishUrl: baseOrigin
      ? `${baseOrigin}/bayar?midtrans_finish=1&txId=${encodeURIComponent(tx.id)}`
      : undefined,
  };

  const gatewayOutput = isMidtransEnabled()
    ? await createMidtransSnapTransaction(gatewayInput)
    : await createMockSnapTransaction(gatewayInput);

  if (db) {
    await db.collection("orderAliases").doc(snapOrderId).set({
      transactionId: tx.id,
      ownerUid: tx.ownerUid,
      createdAt: now,
    });
  } else {
    store.orderAliases.set(snapOrderId, tx.id);
  }

  const snapOrderIds = Array.from(
    new Set([
      ...(tx.payment.snapOrderIds || []),
      ...(tx.payment.snapOrderId ? [tx.payment.snapOrderId] : []),
      snapOrderId,
    ])
  );

  const updated = await saveTxRaw({
    ...tx,
    bill: serverBill,
    payment: {
      ...tx.payment,
      method: params.paymentMethod,
      provider: gatewayOutput.provider,
      orderId: tx.id,
      snapOrderId,
      snapOrderIds,
      paymentCode: gatewayOutput.paymentCode,
      snapToken: gatewayOutput.snapToken,
      snapRedirectUrl: gatewayOutput.redirectUrl,
      idempotencyKey: incomingKey,
      status: "PENDING",
    },
    delivery: {
      ...tx.delivery,
      option: params.deliveryOption,
      courier: deliveryMeta.courier,
    },
    updatedAt: now,
  });

  const signedMockWebhook =
    gatewayOutput.provider === "mock"
      ? buildSignedMockWebhookPayload({
          orderId: snapOrderId,
          grossAmount: serverBill.total,
          paymentMethod: params.paymentMethod,
          transactionStatus: "settlement",
          idempotencyKey: incomingKey,
          serverKey: getMidtransServerKey(),
        })
      : undefined;

  return {
    duplicate: false,
    snapToken: gatewayOutput.snapToken,
    redirectUrl: gatewayOutput.redirectUrl,
    paymentCode: gatewayOutput.paymentCode,
    orderId: tx.id,
    snapOrderId,
    idempotencyKey: incomingKey,
    provider: gatewayOutput.provider,
    transaction: updated,
    signedMockWebhook,
  };
}

function computeRenewedStnkExpiry(paidAtIso?: string): string {
  return computePaidTaxExpiryIso(paidAtIso);
}

function buildSettledTransaction(
  tx: Transaction,
  payload: { transaction_status: string; payment_type?: string }
): Transaction {
  const now = new Date().toISOString();
  const isSettled =
    payload.transaction_status === "settlement" || payload.transaction_status === "capture";

  if (!isSettled) {
    return {
      ...tx,
      payment: {
        ...tx.payment,
        status: payload.transaction_status === "expire" ? "EXPIRED" : "FAILED",
        webhookReceivedAt: now,
      },
      statusHistory: [
        ...tx.statusHistory,
        {
          status: "PEMBAYARAN_GAGAL",
          label: `Status pembayaran Midtrans: ${payload.transaction_status}`,
          at: now,
          source: "webhook",
        },
      ],
      updatedAt: now,
    };
  }

  const expiresDays = getEtbpkpExpiryDays();
  const expiresAt = new Date(Date.now() + expiresDays * 86400000).toISOString();
  const etbpkpNumber = `ETB-${new Date().getFullYear()}-${tx.id.slice(-6)}`;
  const qrToken = signEtbpkpToken({
    txId: tx.id,
    plate: tx.plate,
    ownerName: tx.ownerName,
    etbpkpNumber,
    status: "LUNAS",
    issuedAt: now,
    expiresAt,
  });

  return {
    ...tx,
    stnkExpiry: computeRenewedStnkExpiry(now),
    submissionStatus: "LUNAS",
    payment: {
      ...tx.payment,
      status: "LUNAS",
      paidAt: now,
      webhookReceivedAt: now,
    },
    eTbpkp: {
      number: etbpkpNumber,
      qrToken,
      issuedAt: now,
      expiresAt,
      isActive: true,
    },
    statusHistory: [
      ...tx.statusHistory,
      {
        status: "LUNAS",
        label: "Pembayaran LUNAS terkonfirmasi Midtrans & e-TBPKP Sementara terbit (14 hari)",
        at: now,
        source: "webhook",
      },
    ],
    updatedAt: now,
  };
}

async function applySettlementAtomic(params: {
  tx: Transaction;
  incomingKey: string;
  transactionStatus: string;
  paymentType?: string;
  grossAmount?: string;
  eventSource: string;
}): Promise<{ duplicate: boolean; transaction: Transaction }> {
  const db = getAdminDb();
  const store = getMemoryStore();

  if (db) {
    const result = await db.runTransaction(async (t) => {
      const txRef = db.collection("transactions").doc(params.tx.id);
      const idemRef = db.collection("idempotencyKeys").doc(params.incomingKey);
      const vehRef = db.collection("vehicles").doc(params.tx.vehicleId);
      const [freshSnap, idemSnap, vehSnap] = await Promise.all([
        t.get(txRef),
        t.get(idemRef),
        t.get(vehRef),
      ]);
      const freshTx = normalizeTransaction({
        ...(freshSnap.data() as Partial<Transaction>),
        id: freshSnap.id,
      });

      if (idemSnap.exists || freshTx.payment.status === "LUNAS") {
        return { duplicate: true as const, tx: freshTx };
      }

      const updatedTx = cleanObj(
        buildSettledTransaction(freshTx, {
          transaction_status: params.transactionStatus,
          payment_type: params.paymentType,
        })
      );
      t.set(txRef, updatedTx);
      if (updatedTx.payment.status === "LUNAS") {
        t.set(idemRef, {
          transactionId: freshTx.id,
          ownerUid: freshTx.ownerUid,
          processedAt: new Date().toISOString(),
        });
        if (vehSnap.exists) {
          t.set(
            vehRef,
            {
              stnkExpiry: updatedTx.stnkExpiry,
              updatedAt: updatedTx.updatedAt,
            },
            { merge: true }
          );
        }
      }
      return { duplicate: false as const, tx: updatedTx };
    });

    await writeWebhookLog({
      transactionId: result.tx.id,
      ownerUid: result.tx.ownerUid,
      provider: result.tx.payment.provider,
      event: result.duplicate ? `${params.eventSource}.duplicate` : `${params.eventSource}.${params.transactionStatus}`,
      status: result.duplicate
        ? "DUPLIKAT"
        : result.tx.payment.status === "LUNAS"
        ? "SUKSES"
        : "GAGAL",
      signatureValid: true,
      isDuplicate: result.duplicate,
      idempotencyKey: params.incomingKey,
      message: result.duplicate
        ? "DUPLIKAT DITOLAK — Idempotency Key sudah diproses, tidak ada double charge."
        : result.tx.payment.status === "LUNAS"
        ? `SUKSES — ${result.tx.payment.method} settlement, status LUNAS & e-TBPKP terbit`
        : `GAGAL — Status pembayaran: ${params.transactionStatus}`,
      payload: {
        order_id: result.tx.payment.snapOrderId || result.tx.id,
        transaction_status: params.transactionStatus,
        gross_amount: params.grossAmount || String(result.tx.bill.total),
      },
      receivedAt: new Date().toISOString(),
    });

    return { duplicate: result.duplicate, transaction: result.tx };
  }

  const processedSet = store.processedKeys.get(params.tx.id) || new Set<string>();
  const idemCheck = checkIdempotencyState({
    processedKeys: processedSet,
    incomingKey: params.incomingKey,
    currentPaymentStatus: params.tx.payment.status,
  });

  if (idemCheck.isDuplicate) {
    await writeWebhookLog({
      transactionId: params.tx.id,
      ownerUid: params.tx.ownerUid,
      provider: params.tx.payment.provider,
      event: `${params.eventSource}.duplicate`,
      status: "DUPLIKAT",
      signatureValid: true,
      isDuplicate: true,
      idempotencyKey: params.incomingKey,
      message: "DUPLIKAT DITOLAK — Idempotency Key sudah diproses, tidak ada double charge.",
      payload: { order_id: params.tx.id, idempotencyKey: params.incomingKey },
      receivedAt: new Date().toISOString(),
    });
    return { duplicate: true, transaction: params.tx };
  }

  const settledTx = await saveTxRaw(
    buildSettledTransaction(params.tx, {
      transaction_status: params.transactionStatus,
      payment_type: params.paymentType,
    })
  );
  if (settledTx.payment.status === "LUNAS") {
    processedSet.add(params.incomingKey);
    store.processedKeys.set(params.tx.id, processedSet);
    const veh = store.vehicles.get(settledTx.vehicleId);
    if (veh) {
      store.vehicles.set(veh.id, {
        ...veh,
        stnkExpiry: settledTx.stnkExpiry,
        updatedAt: settledTx.updatedAt,
      });
    }
  }

  await writeWebhookLog({
    transactionId: settledTx.id,
    ownerUid: settledTx.ownerUid,
    provider: settledTx.payment.provider,
    event: `${params.eventSource}.${params.transactionStatus}`,
    status: settledTx.payment.status === "LUNAS" ? "SUKSES" : "GAGAL",
    signatureValid: true,
    isDuplicate: false,
    idempotencyKey: params.incomingKey,
    message:
      settledTx.payment.status === "LUNAS"
        ? `SUKSES — ${settledTx.payment.method} settlement, status LUNAS & e-TBPKP terbit`
        : `GAGAL — Status pembayaran: ${params.transactionStatus}`,
    payload: {
      order_id: settledTx.id,
      transaction_status: params.transactionStatus,
      gross_amount: params.grossAmount || String(settledTx.bill.total),
    },
    receivedAt: new Date().toISOString(),
  });

  return { duplicate: false, transaction: settledTx };
}

export async function processWebhookMidtransServer(payload: MidtransWebhookPayload): Promise<{
  httpStatus: number;
  body: Record<string, unknown>;
  transaction?: Transaction;
}> {
  const serverKey = getMidtransServerKey();
  const signatureValid = verifyMidtransSignature({
    orderId: payload.order_id,
    statusCode: payload.status_code,
    grossAmount: payload.gross_amount,
    signatureKey: payload.signature_key,
    serverKey,
  });

  const resolvedTxId = await resolveTransactionIdByOrderId(payload.order_id);
  const tx = await getTxRaw(resolvedTxId);

  if (!signatureValid) {
    await writeWebhookLog({
      transactionId: tx?.id || payload.order_id || "UNKNOWN",
      ownerUid: tx?.ownerUid || "system",
      provider: "midtrans",
      event: `webhook.${payload.transaction_status || "invalid"}`,
      status: "GAGAL",
      signatureValid: false,
      isDuplicate: false,
      idempotencyKey: payload.idempotency_key,
      message: "401 UNAUTHORIZED — Signature webhook tidak valid!",
      payload: {
        order_id: payload.order_id,
        status_code: payload.status_code,
        gross_amount: payload.gross_amount,
      },
      receivedAt: new Date().toISOString(),
    });
    return {
      httpStatus: 401,
      body: { error: "Invalid webhook signature", signatureValid: false },
    };
  }

  if (!isTimestampWithinTolerance(payload.transaction_time)) {
    return {
      httpStatus: 401,
      body: { error: "Webhook timestamp expired (replay protection)" },
    };
  }

  if (!tx) {
    return {
      httpStatus: 404,
      body: { error: "Transaction not found" },
    };
  }

  if (payload.transaction_status === "pending") {
    return {
      httpStatus: 200,
      body: { status: "PENDING", transaction: tx },
      transaction: tx,
    };
  }

  const incomingKey = payload.idempotency_key || tx.payment.idempotencyKey;
  const outcome = await applySettlementAtomic({
    tx,
    incomingKey,
    transactionStatus: payload.transaction_status,
    paymentType: payload.payment_type,
    grossAmount: payload.gross_amount,
    eventSource: "webhook",
  });

  if (outcome.duplicate) {
    return {
      httpStatus: 200,
      body: {
        status: "DUPLICATE",
        duplicate: true,
        message: "DUPLIKAT DITOLAK — Idempotency Key sudah diproses, tidak ada double charge.",
      },
      transaction: outcome.transaction,
    };
  }

  return {
    httpStatus: 200,
    body: { status: "OK", duplicate: false, transaction: outcome.transaction },
    transaction: outcome.transaction,
  };
}

function isMidtransNotFoundError(err: unknown): boolean {
  const anyErr = err as { httpStatusCode?: number | string; ApiResponse?: { status_code?: string }; message?: string };
  if (String(anyErr?.httpStatusCode) === "404") return true;
  if (String(anyErr?.ApiResponse?.status_code) === "404") return true;
  const msg = err instanceof Error ? err.message : String(err || "");
  return msg.includes("404") || msg.toLowerCase().includes("transaction doesn't exist");
}

async function listCandidateOrderIds(tx: Transaction): Promise<string[]> {
  const candidates: string[] = [];
  if (tx.payment.snapOrderId) candidates.push(tx.payment.snapOrderId);
  if (Array.isArray(tx.payment.snapOrderIds)) {
    candidates.push(...[...tx.payment.snapOrderIds].reverse());
  }

  const db = getAdminDb();
  const store = getMemoryStore();
  if (db) {
    try {
      const aliasSnap = await db
        .collection("orderAliases")
        .where("transactionId", "==", tx.id)
        .limit(15)
        .get();
      const sortedIds = aliasSnap.docs
        .map((d) => ({
          id: d.id,
          createdAt: String((d.data() as { createdAt?: string })?.createdAt || ""),
        }))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map((a) => a.id);
      candidates.push(...sortedIds);
    } catch {
      // ignore alias lookup failure
    }
  } else {
    store.orderAliases.forEach((mappedTxId, aliasId) => {
      if (mappedTxId === tx.id) candidates.push(aliasId);
    });
  }

  if (tx.payment.orderId) candidates.push(tx.payment.orderId);
  candidates.push(tx.id);

  return Array.from(new Set(candidates.filter(Boolean)));
}

export async function syncMidtransStatusServer(params: {
  transactionId: string;
  ownerUid: string;
}): Promise<{
  synced: boolean;
  transaction: Transaction;
  midtransStatus?: string;
  message?: string;
}> {
  const tx = await getTxRaw(params.transactionId);
  if (!tx) throw new Error("NOT_FOUND");
  if (tx.ownerUid !== params.ownerUid) throw new Error("FORBIDDEN");

  if (tx.payment.status === "LUNAS") {
    return { synced: true, transaction: tx, midtransStatus: "settlement" };
  }

  if (!isMidtransEnabled()) {
    return { synced: false, transaction: tx, midtransStatus: tx.payment.status };
  }

  const candidateOrderIds = await listCandidateOrderIds(tx);
  let lastPendingStatus: string | null = null;
  let lastPendingOrderId: string | null = null;
  let lastPendingPaymentType: string | undefined;
  let lastTerminalStatus: {
    status_code?: string;
    transaction_status: string;
    payment_type?: string;
    gross_amount?: string;
  } | null = null;

  for (const candidateId of candidateOrderIds) {
    try {
      const statusRes = await fetchMidtransTransactionStatus(candidateId);
      if (
        statusRes.transaction_status === "settlement" ||
        statusRes.transaction_status === "capture"
      ) {
        const outcome = await applySettlementAtomic({
          tx,
          incomingKey: tx.payment.idempotencyKey,
          transactionStatus: statusRes.transaction_status,
          paymentType: statusRes.payment_type,
          grossAmount: statusRes.gross_amount,
          eventSource: "midtrans.sync",
        });

        return {
          synced: outcome.transaction.payment.status === "LUNAS",
          transaction: outcome.transaction,
          midtransStatus: statusRes.transaction_status,
        };
      }

      if (statusRes.transaction_status === "pending") {
        if (!lastPendingStatus) {
          lastPendingStatus = "pending";
          lastPendingOrderId = candidateId;
          lastPendingPaymentType = statusRes.payment_type;
        }
        continue;
      }

      if (
        statusRes.transaction_status === "expire" ||
        statusRes.transaction_status === "deny" ||
        statusRes.transaction_status === "cancel"
      ) {
        lastTerminalStatus = statusRes;
      }
    } catch (err) {
      if (isMidtransNotFoundError(err)) {
        continue;
      }
      throw err;
    }
  }

  if (lastPendingStatus) {
    const orderLabel = lastPendingOrderId || tx.payment.snapOrderId || tx.id;
    await writeWebhookLog({
      transactionId: tx.id,
      ownerUid: tx.ownerUid,
      provider: "midtrans",
      event: "midtrans.sync.pending",
      status: "RETRY",
      signatureValid: true,
      isDuplicate: false,
      idempotencyKey: tx.payment.idempotencyKey,
      message: `PENDING — Order ${orderLabel} masih berstatus pending di Midtrans (${lastPendingPaymentType || tx.payment.method}).`,
      payload: {
        order_id: orderLabel,
        transaction_status: "pending",
        payment_type: lastPendingPaymentType,
      },
      receivedAt: new Date().toISOString(),
    });

    return {
      synced: false,
      transaction: tx,
      midtransStatus: "pending",
      message: `Order ${orderLabel} di Midtrans masih berstatus PENDING. Tunggu beberapa detik lalu klik Cek & Sinkronkan lagi, atau gunakan metode QRIS / BRIVA pada simulator Midtrans agar langsung settlement.`,
    };
  }

  if (lastTerminalStatus) {
    const outcome = await applySettlementAtomic({
      tx,
      incomingKey: tx.payment.idempotencyKey,
      transactionStatus: lastTerminalStatus.transaction_status,
      paymentType: lastTerminalStatus.payment_type,
      grossAmount: lastTerminalStatus.gross_amount,
      eventSource: "midtrans.sync",
    });
    return {
      synced: false,
      transaction: outcome.transaction,
      midtransStatus: lastTerminalStatus.transaction_status,
      message: `Status transaksi di Midtrans: ${lastTerminalStatus.transaction_status}. Silakan klik BAYAR untuk membuat sesi pembayaran baru.`,
    };
  }

  return {
    synced: false,
    transaction: tx,
    midtransStatus: "NOT_STARTED",
    message:
      "Transaksi belum tercatat di Midtrans (kemungkinan jendela Midtrans ditutup sebelum pembayaran selesai). Klik BAYAR lalu selesaikan pembayaran (untuk DANA Sandbox masukkan PIN 123456 dan klik Confirm).",
  };
}

export async function verifyTbpkpServer(qrToken: string): Promise<{
  valid: boolean;
  plate?: string;
  ownerName?: string;
  etbpkpNumber?: string;
  status?: string;
  expiresAt?: string;
  issuedAt?: string;
  reason?: string;
}> {
  const jwtResult = verifyEtbpkpToken(qrToken);
  if (!jwtResult.valid || !jwtResult.payload) {
    return {
      valid: false,
      reason: jwtResult.reason || "GAGAL: QR tidak valid / kadaluarsa",
    };
  }

  const { txId, plate, ownerName, etbpkpNumber, expiresAt, issuedAt } = jwtResult.payload;
  const tx = await getTxRaw(txId);

  if (tx) {
    if (tx.payment.status !== "LUNAS") {
      return {
        valid: false,
        plate: tx.plate,
        status: tx.payment.status,
        reason: "GAGAL: Status transaksi belum LUNAS.",
      };
    }
    if (tx.eTbpkp && !tx.eTbpkp.isActive) {
      return {
        valid: false,
        plate: tx.plate,
        etbpkpNumber: tx.eTbpkp.number,
        status: "NONAKTIF",
        reason: "e-TBPKP Sementara sudah nonaktif karena TBPKP fisik telah tiba.",
      };
    }
  }

  return {
    valid: true,
    plate,
    ownerName,
    etbpkpNumber,
    status: "LUNAS",
    issuedAt,
    expiresAt,
  };
}

export async function confirmDeliveryReceivedServer(params: {
  transactionId: string;
  ownerUid: string;
  ownerName?: string;
}): Promise<Transaction> {
  const tx = await getTxRaw(params.transactionId);
  if (!tx) throw new Error("NOT_FOUND");
  if (tx.ownerUid !== params.ownerUid) throw new Error("FORBIDDEN");
  if (tx.payment.status !== "LUNAS") {
    throw new Error("Pembayaran belum LUNAS.");
  }

  const now = new Date().toISOString();
  return saveTxRaw({
    ...tx,
    submissionStatus: "SELESAI",
    delivery: {
      ...tx.delivery,
      status: "TIBA",
      confirmedByUserAt: now,
      userReportStatus: "CONFIRMED",
      userReportNote: undefined,
      slaBreached: false,
    },
    eTbpkp: tx.eTbpkp ? { ...tx.eTbpkp, isActive: false } : null,
    statusHistory: [
      ...tx.statusHistory,
      {
        status: "TIBA",
        label: "Wajib pajak mengonfirmasi TBPKP fisik telah diterima; e-TBPKP Sementara nonaktif",
        at: now,
        source: "warga",
        actorName: params.ownerName || tx.ownerName,
      },
    ],
    updatedAt: now,
  });
}

export async function reportDeliveryNotReceivedServer(params: {
  transactionId: string;
  ownerUid: string;
  ownerName?: string;
  ownerEmail?: string;
  note?: string;
}): Promise<Transaction> {
  const tx = await getTxRaw(params.transactionId);
  if (!tx) throw new Error("NOT_FOUND");
  if (tx.ownerUid !== params.ownerUid) throw new Error("FORBIDDEN");
  if (tx.payment.status !== "LUNAS") {
    throw new Error("Pembayaran belum LUNAS.");
  }

  const now = new Date().toISOString();
  const actor = params.ownerName || tx.ownerName;
  const noteText =
    params.note?.trim() ||
    "Status di aplikasi tercatat Tiba di Rumah, namun TBPKP fisik belum sampai di tangan saya.";

  const nextStatus: DeliveryStatus =
    tx.delivery.status === "TIBA" ? "DALAM_PERJALANAN" : tx.delivery.status;

  const updated = await saveTxRaw({
    ...tx,
    submissionStatus: "LUNAS",
    delivery: {
      ...tx.delivery,
      status: nextStatus,
      confirmedByUserAt: undefined,
      userReportStatus: "NOT_RECEIVED",
      userReportNote: noteText,
      userReportedAt: now,
    },
    eTbpkp: tx.eTbpkp ? { ...tx.eTbpkp, isActive: true } : null,
    statusHistory: [
      ...tx.statusHistory,
      {
        status: "TBPKP_BELUM_SAMPAI",
        label: `Wajib pajak melaporkan TBPKP belum sampai di tangan (${noteText}); e-TBPKP Sementara tetap aktif`,
        at: now,
        source: "warga",
        actorName: actor,
      },
    ],
    updatedAt: now,
  });

  try {
    await sendLiveChatMessageServer({
      requester: {
        uid: params.ownerUid,
        role: "warga",
        name: actor,
        email: params.ownerEmail,
      },
      message: `[KONFIRMASI PENGIRIMAN] Untuk kendaraan ${tx.plate} (Resi: ${
        tx.delivery.resi || "-"
      }), TBPKP fisik BELUM sampai di tangan saya. Keterangan: ${noteText}`,
      attachment: {
        plate: tx.plate,
        transactionId: tx.id,
        label: `${tx.plate} • TBPKP Belum Sampai`,
      },
    });
  } catch {
    // Tetap simpan laporan pengiriman walau notifikasi chat gagal
  }

  return updated;
}

// =========================================================================
// ADMIN WORKFLOWS (Verifikasi DS + Penetapan Tagihan + Update Pengiriman)
// =========================================================================

export async function verifyDsByAdminServer(params: {
  transactionId: string;
  staff: VerifiedRequestUser;
  decision: "APPROVE" | "REVISION";
  pkb?: number;
  opsen?: number;
  swdkllj?: number;
  adminNote?: string;
  revisionReason?: string;
}): Promise<Transaction> {
  if (!isStaffRole(params.staff.role)) throw new Error("FORBIDDEN");
  const tx = await getTxRaw(params.transactionId);
  if (!tx) throw new Error("NOT_FOUND");
  if (tx.payment.status === "LUNAS") {
    throw new Error("Transaksi sudah LUNAS dan tidak dapat diubah status verifikasinya.");
  }

  const now = new Date().toISOString();
  const db = getAdminDb();
  const staffLabel = params.staff.name || params.staff.email || "Petugas Samsat";

  let updated: Transaction;
  if (params.decision === "APPROVE") {
    const bill = calculateBillServer(tx.delivery.option, {
      pkb: params.pkb ?? tx.bill.pkb,
      opsen: params.opsen ?? tx.bill.opsen,
      swdkllj: params.swdkllj ?? tx.bill.swdkllj,
    });
    updated = {
      ...tx,
      submissionStatus: "SIAP_BAYAR",
      bill,
      ds: {
        ...tx.ds,
        verifiedBy: staffLabel,
        verifiedAt: now,
        adminNote: params.adminNote?.trim() || "Data kendaraan & DS terverifikasi. Silakan lanjutkan pembayaran.",
        revisionReason: undefined,
      },
      statusHistory: [
        ...tx.statusHistory,
        {
          status: "DS_TERVERIFIKASI",
          label: `Admin memverifikasi DS & menetapkan tagihan (${staffLabel})`,
          at: now,
          source: "admin",
          actorName: staffLabel,
        },
      ],
      updatedAt: now,
    };

    if (db) {
      await db.collection("vehicles").doc(tx.vehicleId).set(
        {
          verificationStatus: "TERVERIFIKASI",
          adminNote: updated.ds.adminNote,
          updatedAt: now,
        },
        { merge: true }
      );
    }
  } else {
    const reason =
      params.revisionReason?.trim() ||
      "Data kendaraan/DS perlu diperiksa ulang oleh wajib pajak.";
    updated = {
      ...tx,
      submissionStatus: "PERLU_REVISI",
      ds: {
        ...tx.ds,
        verifiedBy: staffLabel,
        verifiedAt: now,
        revisionReason: reason,
        adminNote: params.adminNote?.trim(),
      },
      statusHistory: [
        ...tx.statusHistory,
        {
          status: "PERLU_REVISI",
          label: `Admin meminta revisi data DS: ${reason}`,
          at: now,
          source: "admin",
          actorName: staffLabel,
        },
      ],
      updatedAt: now,
    };

    if (db) {
      await db.collection("vehicles").doc(tx.vehicleId).set(
        {
          verificationStatus: "PERLU_REVISI",
          adminNote: reason,
          updatedAt: now,
        },
        { merge: true }
      );
    }
  }

  return saveTxRaw(updated);
}

export async function deleteTransactionByAdminServer(params: {
  transactionId: string;
  staff: VerifiedRequestUser;
  confirmText: string;
  reason?: string;
}): Promise<{ deletedId: string; plate: string }> {
  if (!isStaffRole(params.staff.role)) throw new Error("FORBIDDEN");
  const tx = await getTxRaw(params.transactionId);
  if (!tx) throw new Error("NOT_FOUND");
  if (tx.payment.status === "LUNAS" || tx.submissionStatus === "SELESAI") {
    throw new Error("Pengajuan yang sudah LUNAS atau SELESAI tidak dapat dihapus.");
  }

  const normalizedConfirm = params.confirmText.trim().toUpperCase().replace(/\s+/g, "");
  const normalizedPlate = tx.plate.trim().toUpperCase().replace(/\s+/g, "");
  if (normalizedConfirm !== "HAPUS" && normalizedConfirm !== normalizedPlate) {
    throw new Error(
      `Verifikasi penghapusan gagal. Ketik "HAPUS" atau "${tx.plate}" untuk mengonfirmasi.`
    );
  }

  const db = getAdminDb();
  const store = getMemoryStore();
  if (db) {
    await db.collection("transactions").doc(tx.id).delete();
  } else {
    store.transactions.delete(tx.id);
  }
  return { deletedId: tx.id, plate: tx.plate };
}

export async function updateDeliveryByAdminServer(params: {
  transactionId: string;
  staff: VerifiedRequestUser;
  status: DeliveryStatus;
  resi?: string;
  courierNote?: string;
  slaBreached?: boolean;
  handoverDelayHours?: number;
}): Promise<Transaction> {
  if (!isStaffRole(params.staff.role)) throw new Error("FORBIDDEN");
  const tx = await getTxRaw(params.transactionId);
  if (!tx) throw new Error("NOT_FOUND");
  if (tx.payment.status !== "LUNAS") {
    throw new Error("Pengiriman hanya dapat diproses setelah pembayaran LUNAS.");
  }

  const now = new Date().toISOString();
  const staffLabel = params.staff.name || params.staff.email || "Petugas Samsat";
  const stepMeta = DELIVERY_STEPS.find((s) => s.status === params.status) || DELIVERY_STEPS[0];
  const arrived = params.status === "TIBA";

  const updated: Transaction = {
    ...tx,
    submissionStatus: arrived ? "SELESAI" : "LUNAS",
      delivery: {
      ...tx.delivery,
      status: params.status,
      arrivedAt: arrived ? tx.delivery.arrivedAt || now : undefined,
      resi: params.resi?.trim() || tx.delivery.resi,
      courierNote: params.courierNote?.trim() || tx.delivery.courierNote,
      slaBreached: Boolean(params.slaBreached),
      handoverDelayHours: params.slaBreached ? params.handoverDelayHours || 24 : 0,
      handoverAt:
        params.status === "DISERAHKAN_KURIR" ? now : tx.delivery.handoverAt,
      updatedBy: staffLabel,
      userReportStatus:
        tx.delivery.userReportStatus === "NOT_RECEIVED" ? undefined : tx.delivery.userReportStatus,
    },
    eTbpkp: tx.eTbpkp
      ? {
          ...tx.eTbpkp,
          isActive: arrived ? false : true,
        }
      : null,
    statusHistory: [
      ...tx.statusHistory,
      {
        status: params.slaBreached ? "SLA_HANDOVER_DILANGGAR" : params.status,
        label: params.slaBreached
          ? `Peringatan SLA handover >24 jam oleh ${staffLabel} — e-TBPKP Sementara tetap AKTIF`
          : `${stepMeta.title}${params.resi ? ` (Resi: ${params.resi.trim()})` : ""} — oleh ${staffLabel}`,
        at: now,
        source: "admin",
        actorName: staffLabel,
      },
    ],
    updatedAt: now,
  };

  return saveTxRaw(updated);
}

// =========================================================================
// TWO-WAY SUPPORT TICKETS (User <-> Admin Samsat)
// =========================================================================

export async function listTicketsServer(requester: VerifiedRequestUser): Promise<SupportTicket[]> {
  const db = getAdminDb();
  if (db) {
    const col = db.collection("tickets");
    const snap = isStaffRole(requester.role)
      ? await col.limit(50).get()
      : await col.where("ownerUid", "==", requester.uid).limit(30).get();
    return snap.docs
      .map((d) => d.data() as SupportTicket)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  const all = Array.from(getMemoryStore().tickets.values());
  const filtered = isStaffRole(requester.role)
    ? all
    : all.filter((t) => t.ownerUid === requester.uid);
  return filtered.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function createTicketServer(params: {
  requester: VerifiedRequestUser;
  category: TicketCategory;
  subject: string;
  message: string;
  transactionId?: string;
  plate?: string;
}): Promise<SupportTicket> {
  const now = new Date().toISOString();
  const id = `TKT-${Date.now().toString(36).toUpperCase()}`;
  const senderName = params.requester.name || params.requester.email || "Warga SIGNAL+";

  const firstMsg: TicketMessage = {
    id: `msg-${Date.now()}`,
    senderUid: params.requester.uid,
    senderName,
    senderRole: params.requester.role,
    message: params.message.trim(),
    createdAt: now,
  };

  const ticket: SupportTicket = cleanObj({
    id,
    ownerUid: params.requester.uid,
    ownerName: senderName,
    transactionId: params.transactionId,
    plate: params.plate,
    category: params.category,
    subject: params.subject.trim(),
    status: "TERBUKA",
    unreadByUser: false,
    unreadByAdmin: true,
    messages: [firstMsg],
    createdAt: now,
    updatedAt: now,
  });

  const db = getAdminDb();
  if (db) {
    await db.collection("tickets").doc(ticket.id).set(ticket);
  } else {
    getMemoryStore().tickets.set(ticket.id, ticket);
  }
  return ticket;
}

export async function replyTicketServer(params: {
  ticketId: string;
  requester: VerifiedRequestUser;
  message: string;
  status?: TicketStatus;
}): Promise<SupportTicket> {
  const db = getAdminDb();
  const store = getMemoryStore();

  let ticket: SupportTicket | null = null;
  if (db) {
    const snap = await db.collection("tickets").doc(params.ticketId).get();
    if (snap.exists) ticket = snap.data() as SupportTicket;
  } else {
    ticket = store.tickets.get(params.ticketId) ?? null;
  }

  if (!ticket) throw new Error("NOT_FOUND");
  const staff = isStaffRole(params.requester.role);
  if (ticket.ownerUid !== params.requester.uid && !staff) {
    throw new Error("FORBIDDEN");
  }

  const now = new Date().toISOString();
  const senderName =
    params.requester.name ||
    params.requester.email ||
    (staff ? "Petugas Samsat" : ticket.ownerName);

  const newMsg: TicketMessage = {
    id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    senderUid: params.requester.uid,
    senderName,
    senderRole: params.requester.role,
    message: params.message.trim(),
    createdAt: now,
  };

  const nextStatus: TicketStatus =
    staff && params.status
      ? params.status
      : staff && ticket.status === "TERBUKA"
      ? "DIPROSES"
      : ticket.status;

  const updated: SupportTicket = cleanObj({
    ...ticket,
    status: nextStatus,
    unreadByUser: staff ? true : false,
    unreadByAdmin: staff ? false : true,
    messages: [...ticket.messages, newMsg],
    updatedAt: now,
  });

  if (db) {
    await db.collection("tickets").doc(updated.id).set(updated);
  } else {
    store.tickets.set(updated.id, updated);
  }
  return updated;
}

export async function markTicketReadServer(params: {
  ticketId: string;
  requester: VerifiedRequestUser;
}): Promise<void> {
  const db = getAdminDb();
  const store = getMemoryStore();

  let ticket: SupportTicket | null = null;
  if (db) {
    const snap = await db.collection("tickets").doc(params.ticketId).get();
    if (snap.exists) ticket = snap.data() as SupportTicket;
  } else {
    ticket = store.tickets.get(params.ticketId) ?? null;
  }
  if (!ticket) return;
  const staff = isStaffRole(params.requester.role);
  if (ticket.ownerUid !== params.requester.uid && !staff) {
    throw new Error("FORBIDDEN");
  }

  const patch = staff ? { unreadByAdmin: false } : { unreadByUser: false };
  if (db) {
    await db.collection("tickets").doc(ticket.id).set(patch, { merge: true });
  } else {
    store.tickets.set(ticket.id, { ...ticket, ...patch });
  }
}

export async function getAdminOverviewServer() {
  const db = getAdminDb();
  let txs: Transaction[] = [];
  let logs: WebhookLog[] = [];
  let tickets: SupportTicket[] = [];

  if (db) {
    const [txSnap, logSnap, ticketSnap] = await Promise.all([
      db.collection("transactions").limit(60).get(),
      db.collection("webhookLogs").limit(100).get(),
      db.collection("tickets").limit(50).get(),
    ]);
    txs = txSnap.docs.map((d) =>
      normalizeTransaction({ ...(d.data() as Partial<Transaction>), id: d.id })
    );
    logs = logSnap.docs.map((d) => d.data() as WebhookLog);
    tickets = ticketSnap.docs.map((d) => d.data() as SupportTicket);
  } else {
    const store = getMemoryStore();
    txs = Array.from(store.transactions.values()).map((t) => normalizeTransaction(t));
    logs = store.webhookLogs;
    tickets = Array.from(store.tickets.values());
  }

  txs.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  tickets.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  const lunasTxs = txs.filter((t) => t.payment.status === "LUNAS");
  const pendingDsCount = txs.filter(
    (t) => t.submissionStatus === "MENUNGGU_VERIFIKASI_ADMIN"
  ).length;
  const readyToPayCount = txs.filter((t) => t.submissionStatus === "SIAP_BAYAR").length;
  const slaBreachCount = txs.filter((t) => t.delivery.slaBreached).length;
  const duplicateRejectedCount = logs.filter((l) => l.status === "DUPLIKAT").length;
  const openTicketsCount = tickets.filter((t) => t.status !== "SELESAI").length;

  const durations = lunasTxs
    .filter((t) => t.payment.paidAt && t.payment.webhookReceivedAt)
    .map((t) =>
      Math.max(
        0.5,
        Math.abs(Date.parse(t.payment.webhookReceivedAt!) - Date.parse(t.payment.paidAt!)) / 1000
      )
    );
  const avgTimeToLunasSec =
    durations.length > 0
      ? Number((durations.reduce((a, b) => a + b, 0) / durations.length).toFixed(2))
      : 0;

  return {
    totalTransactions: txs.length,
    pendingDsCount,
    readyToPayCount,
    lunasCount: lunasTxs.length,
    slaBreachCount,
    duplicateRejectedCount,
    openTicketsCount,
    avgTimeToLunasSec,
    transactions: txs,
    tickets,
    webhookLogs: logs.slice(0, 30),
  };
}

export async function updateUserProfileServer(params: {
  requester: VerifiedRequestUser;
  name?: string;
  nik?: string;
  kkNumber?: string;
  email?: string;
  phone?: string;
  address?: UserAddress;
}): Promise<SignalUser> {
  const now = new Date().toISOString();
  const db = getAdminDb();
  const app = getAdminApp();
  const store = getMemoryStore();

  let emailUpdatedInAuth = false;
  if (app && params.email && params.email.trim().toLowerCase() !== (params.requester.email || "").toLowerCase()) {
    try {
      await admin.auth(app).updateUser(params.requester.uid, {
        email: params.email.trim(),
        ...(params.name ? { displayName: params.name.trim() } : {}),
      });
      emailUpdatedInAuth = true;
    } catch (err) {
      const code = (err as { code?: string })?.code || "";
      if (code === "auth/email-already-exists") {
        throw new Error("Email tersebut sudah digunakan oleh akun lain.");
      }
      if (code === "auth/invalid-email") {
        throw new Error("Format email tidak valid.");
      }
      throw new Error("Gagal memperbarui email di sistem autentikasi.");
    }
  } else if (app && params.name) {
    try {
      await admin.auth(app).updateUser(params.requester.uid, {
        displayName: params.name.trim(),
      });
    } catch {
      // non-fatal if displayName sync fails
    }
  }

  const nextNikMasked = params.nik ? maskNik(params.nik) : undefined;
  const nextKkMasked = params.kkNumber ? maskNik(params.kkNumber) : undefined;

  if (db) {
    const userRef = db.collection("users").doc(params.requester.uid);
    const snap = await userRef.get();
    const existing = snap.exists ? (snap.data() as Partial<SignalUser>) : {};

    const merged: SignalUser = cleanObj({
      uid: params.requester.uid,
      name: params.name?.trim() || existing.name || params.requester.name || "Warga SIGNAL+",
      email: params.email?.trim() || existing.email || params.requester.email || "",
      phone: params.phone?.trim() ?? existing.phone ?? "",
      nikMasked: nextNikMasked || existing.nikMasked || "Belum diisi",
      kkNumberMasked: nextKkMasked || existing.kkNumberMasked,
      address: params.address ? cleanObj(params.address) : existing.address,
      role: existing.role || params.requester.role || "warga",
      profileCompleted: Boolean(
        (params.name || existing.name) &&
          (nextNikMasked || (existing.nikMasked && existing.nikMasked !== "Belum diisi"))
      ),
      createdAt: existing.createdAt || now,
      updatedAt: now,
    });

    await userRef.set(merged, { merge: true });
    return { ...merged, ...(emailUpdatedInAuth ? { email: params.email!.trim() } : {}) };
  }

  const prev = store.users.get(params.requester.uid);
  const updated: SignalUser = cleanObj({
    uid: params.requester.uid,
    name: params.name?.trim() || prev?.name || params.requester.name || "Warga SIGNAL+",
    email: params.email?.trim() || prev?.email || params.requester.email || "",
    phone: params.phone?.trim() ?? prev?.phone ?? "",
    nikMasked: nextNikMasked || prev?.nikMasked || "Belum diisi",
    kkNumberMasked: nextKkMasked || prev?.kkNumberMasked,
    address: params.address ? cleanObj(params.address) : prev?.address,
    role: prev?.role || params.requester.role || "warga",
    profileCompleted: true,
    createdAt: prev?.createdAt || now,
    updatedAt: now,
  });
  store.users.set(params.requester.uid, updated);
  return updated;
}

// =========================================================================
// LIVE CHAT CS REALTIME (User <-> Online Admin / Petugas Samsat)
// =========================================================================

function normalizePresence(raw?: Partial<StaffPresence> | null): StaffPresence {
  const lastSeenAt = raw?.lastSeenAt || new Date(0).toISOString();
  const ageMs = Date.now() - Date.parse(lastSeenAt);
  const online = Boolean(raw?.online) && Number.isFinite(ageMs) && ageMs < 90_000;
  return {
    online,
    staffName: raw?.staffName || "Petugas Samsat",
    lastSeenAt,
  };
}

export async function getStaffPresenceServer(): Promise<StaffPresence> {
  const db = getAdminDb();
  if (db) {
    const snap = await db.collection("presence").doc("staff").get();
    return normalizePresence(snap.exists ? (snap.data() as Partial<StaffPresence>) : null);
  }
  return normalizePresence(getMemoryStore().staffPresence);
}

export async function setStaffPresenceServer(params: {
  staff: VerifiedRequestUser;
  online: boolean;
}): Promise<StaffPresence> {
  if (!isStaffRole(params.staff.role)) throw new Error("FORBIDDEN");
  const now = new Date().toISOString();
  const presence: StaffPresence = {
    online: params.online,
    staffName: params.staff.name || params.staff.email || "Admin Petugas Samsat",
    lastSeenAt: now,
  };
  const db = getAdminDb();
  if (db) {
    await db.collection("presence").doc("staff").set(presence);
  } else {
    getMemoryStore().staffPresence = presence;
  }
  return presence;
}

export async function getLiveChatsServer(requester: VerifiedRequestUser): Promise<{
  chats: LiveChatThread[];
  presence: StaffPresence;
}> {
  const db = getAdminDb();
  const staff = isStaffRole(requester.role);
  const presence = await getStaffPresenceServer();

  if (db) {
    if (staff) {
      const snap = await db.collection("chats").limit(50).get();
      const chats = snap.docs
        .map((d) => d.data() as LiveChatThread)
        .sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt));
      return { chats, presence };
    }
    const snap = await db.collection("chats").doc(requester.uid).get();
    return {
      chats: snap.exists ? [snap.data() as LiveChatThread] : [],
      presence,
    };
  }

  const all = Array.from(getMemoryStore().chats.values());
  const chats = staff
    ? all.sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt))
    : all.filter((c) => c.uid === requester.uid);
  return { chats, presence };
}

export async function sendLiveChatMessageServer(params: {
  requester: VerifiedRequestUser;
  targetUid?: string;
  message: string;
  attachment?: ChatMessage["attachment"];
}): Promise<LiveChatThread> {
  const staff = isStaffRole(params.requester.role);
  const threadUid = staff && params.targetUid ? params.targetUid : params.requester.uid;
  const now = new Date().toISOString();
  const db = getAdminDb();
  const store = getMemoryStore();

  let existing: LiveChatThread | null = null;
  let resolvedOwnerName = params.requester.name || params.requester.email || "Warga SIGNAL+";
  let resolvedOwnerEmail = params.requester.email;

  if (db) {
    const [chatSnap, ownerSnap] = await Promise.all([
      db.collection("chats").doc(threadUid).get(),
      db.collection("users").doc(threadUid).get(),
    ]);
    if (chatSnap.exists) {
      existing = chatSnap.data() as LiveChatThread;
    }
    if (ownerSnap.exists) {
      const u = ownerSnap.data() as Partial<SignalUser>;
      resolvedOwnerName = u.name || resolvedOwnerName;
      resolvedOwnerEmail = u.email || resolvedOwnerEmail;
    }
  } else {
    existing = store.chats.get(threadUid) ?? null;
  }

  const senderName =
    params.requester.name ||
    params.requester.email ||
    (staff ? "Petugas Samsat" : resolvedOwnerName);

  const msg: ChatMessage = cleanObj({
    id: `cmsg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    senderUid: params.requester.uid,
    senderName,
    senderRole: params.requester.role,
    message: params.message.trim(),
    attachment: params.attachment,
    createdAt: now,
  });

  const updated: LiveChatThread = cleanObj({
    uid: threadUid,
    ownerName: existing?.ownerName || (staff ? resolvedOwnerName : senderName),
    ownerEmail: existing?.ownerEmail || (staff ? resolvedOwnerEmail : params.requester.email),
    unreadByUser: staff ? true : false,
    unreadByAdmin: staff ? false : true,
    lastMessageAt: now,
    lastMessageText: msg.message,
    messages: [...(existing?.messages || []), msg],
  });

  if (db) {
    await db.collection("chats").doc(threadUid).set(updated);
  } else {
    store.chats.set(threadUid, updated);
  }

  // If staff replies, also refresh presence heartbeat
  if (staff) {
    await setStaffPresenceServer({ staff: params.requester, online: true });
  }

  return updated;
}

export async function markLiveChatReadServer(params: {
  requester: VerifiedRequestUser;
  targetUid?: string;
}): Promise<void> {
  const staff = isStaffRole(params.requester.role);
  const threadUid = staff && params.targetUid ? params.targetUid : params.requester.uid;
  const db = getAdminDb();
  const store = getMemoryStore();

  const patch = staff ? { unreadByAdmin: false } : { unreadByUser: false };
  if (db) {
    const ref = db.collection("chats").doc(threadUid);
    const snap = await ref.get();
    if (snap.exists) {
      await ref.set(patch, { merge: true });
    }
  } else {
    const existing = store.chats.get(threadUid);
    if (existing) {
      store.chats.set(threadUid, { ...existing, ...patch });
    }
  }
}

// =========================================================================
// CEK RANMOR & CEK PAJAK KENDARAAN (TERINTEGRASI DATA KENDARAAN & PROFIL)
// =========================================================================

function normalizePlateCompact(plate: string): string {
  return plate.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export async function lookupVehicleAndTaxServer(params: {
  requester: VerifiedRequestUser;
  plate: string;
  chassisLast5: string;
}): Promise<{
  found: boolean;
  transaction?: Transaction;
  vehicle?: Vehicle;
}> {
  const targetPlate = normalizePlateCompact(params.plate);
  const targetChassis = params.chassisLast5.trim().toUpperCase();
  const staff = isStaffRole(params.requester.role);

  const db = getAdminDb();
  let txs: Transaction[] = [];
  let vehicles: Vehicle[] = [];

  if (db) {
    const txQuery = staff
      ? db.collection("transactions").limit(60)
      : db.collection("transactions").where("ownerUid", "==", params.requester.uid).limit(30);
    const vehQuery = staff
      ? db.collection("vehicles").limit(60)
      : db.collection("vehicles").where("ownerUid", "==", params.requester.uid).limit(30);

    const [txSnap, vehSnap] = await Promise.all([txQuery.get(), vehQuery.get()]);
    txs = txSnap.docs
      .map((d) => normalizeTransaction({ ...(d.data() as Partial<Transaction>), id: d.id }))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    vehicles = vehSnap.docs.map((d) => d.data() as Vehicle);
  } else {
    const store = getMemoryStore();
    txs = Array.from(store.transactions.values())
      .filter((t) => staff || t.ownerUid === params.requester.uid)
      .map((t) => normalizeTransaction(t))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    vehicles = Array.from(store.vehicles.values()).filter(
      (v) => staff || v.ownerUid === params.requester.uid
    );
  }

  const matchedVehicle = vehicles.find(
    (v) =>
      normalizePlateCompact(v.plate) === targetPlate &&
      (v.chassisLast5 || "").toUpperCase() === targetChassis
  );

  const matchedTxRaw =
    txs.find(
      (t) =>
        normalizePlateCompact(t.plate) === targetPlate &&
        (t.ds?.chassisLast5 || "").toUpperCase() === targetChassis
    ) ||
    (matchedVehicle
      ? txs.find(
          (t) =>
            normalizePlateCompact(t.plate) === targetPlate &&
            !/^[A-Za-z0-9]{5}$/.test((t.ds?.chassisLast5 || "").trim())
        )
      : undefined);

  const matchedTx =
    matchedTxRaw &&
    matchedVehicle &&
    !/^[A-Za-z0-9]{5}$/.test((matchedTxRaw.ds?.chassisLast5 || "").trim())
      ? {
          ...matchedTxRaw,
          ds: {
            ...matchedTxRaw.ds,
            chassisLast5: matchedVehicle.chassisLast5,
          },
        }
      : matchedTxRaw;

  if (!matchedTx && !matchedVehicle) {
    return { found: false };
  }

  return {
    found: true,
    transaction: matchedTx,
    vehicle: matchedVehicle,
  };
}

export async function listUserVehiclesServer(ownerUid: string): Promise<Vehicle[]> {
  const db = getAdminDb();
  if (db) {
    const snap = await db
      .collection("vehicles")
      .where("ownerUid", "==", ownerUid)
      .limit(30)
      .get();
    return snap.docs
      .map((d) => d.data() as Vehicle)
      .sort((a, b) => (b.updatedAt || b.createdAt).localeCompare(a.updatedAt || a.createdAt));
  }

  return Array.from(getMemoryStore().vehicles.values())
    .filter((v) => v.ownerUid === ownerUid)
    .sort((a, b) => (b.updatedAt || b.createdAt).localeCompare(a.updatedAt || a.createdAt));
}

export async function saveVehicleServer(params: {
  vehicleId?: string;
  ownerUid: string;
  ownerName?: string;
  ownershipType?: "SENDIRI" | "KELUARGA_KK";
  ownerNik?: string;
  kkNumber?: string;
  plate: string;
  chassisLast5: string;
  bpkbNumber?: string;
  brand: string;
  vehicleType: VehicleType;
  year: number;
  stnkExpiry?: string;
  samsatRegion: string;
}): Promise<Vehicle> {
  const now = new Date().toISOString();
  const normalizedPlate = params.plate.trim().toUpperCase().replace(/\s+/g, " ");
  const compactPlate = normalizedPlate.replace(/\s+/g, "").toLowerCase();
  const vehicleId = `veh-${params.ownerUid.slice(0, 6)}-${compactPlate}`;
  const sourceVehicleId = params.vehicleId?.trim() || vehicleId;
  const db = getAdminDb();
  const store = getMemoryStore();

  let existingCreatedAt = now;
  let existingStatus: Vehicle["verificationStatus"] = "MENUNGGU_VERIFIKASI";
  let existingStnkExpiry: string | undefined;
  let existingOwnerNikMasked: string | undefined;
  let existingKkNumberMasked: string | undefined;
  let profileKkNumberMasked: string | undefined;

  if (db) {
    const [sourceSnap, targetSnap, userSnap] = await Promise.all([
      db.collection("vehicles").doc(sourceVehicleId).get(),
      sourceVehicleId !== vehicleId
        ? db.collection("vehicles").doc(vehicleId).get()
        : Promise.resolve(null),
      db.collection("users").doc(params.ownerUid).get(),
    ]);
    if (sourceSnap.exists) {
      const prev = sourceSnap.data() as Partial<Vehicle>;
      if (prev.ownerUid && prev.ownerUid !== params.ownerUid) {
        throw new Error("FORBIDDEN");
      }
      existingCreatedAt = prev.createdAt || now;
      existingStatus = prev.verificationStatus || "MENUNGGU_VERIFIKASI";
      existingStnkExpiry = prev.stnkExpiry;
      existingOwnerNikMasked = prev.ownerNikMasked;
      existingKkNumberMasked = prev.kkNumberMasked;
    } else if (targetSnap && targetSnap.exists) {
      const prev = targetSnap.data() as Partial<Vehicle>;
      existingCreatedAt = prev.createdAt || now;
      existingStatus = prev.verificationStatus || "MENUNGGU_VERIFIKASI";
      existingStnkExpiry = prev.stnkExpiry;
      existingOwnerNikMasked = prev.ownerNikMasked;
      existingKkNumberMasked = prev.kkNumberMasked;
    }
    if (userSnap.exists) {
      profileKkNumberMasked = (userSnap.data() as Partial<SignalUser>).kkNumberMasked;
    }
  } else {
    const prev = store.vehicles.get(sourceVehicleId) || store.vehicles.get(vehicleId);
    if (prev) {
      if (prev.ownerUid !== params.ownerUid) {
        throw new Error("FORBIDDEN");
      }
      existingCreatedAt = prev.createdAt || now;
      existingStatus = prev.verificationStatus || "MENUNGGU_VERIFIKASI";
      existingStnkExpiry = prev.stnkExpiry;
      existingOwnerNikMasked = prev.ownerNikMasked;
      existingKkNumberMasked = prev.kkNumberMasked;
    }
    profileKkNumberMasked = store.users.get(params.ownerUid)?.kkNumberMasked;
  }

  const ownerNikMasked =
    params.ownershipType === "KELUARGA_KK"
      ? params.ownerNik && /^\d{16}$/.test(params.ownerNik.trim())
        ? maskNik(params.ownerNik)
        : existingOwnerNikMasked
      : undefined;

  const providedKkMasked =
    params.kkNumber && /^\d{16}$/.test(params.kkNumber.trim())
      ? maskNik(params.kkNumber)
      : undefined;

  const kkNumberMasked =
    params.ownershipType === "KELUARGA_KK"
      ? providedKkMasked || profileKkNumberMasked || existingKkNumberMasked
      : undefined;

  // Simpan Nomor KK ke Profil jika baru diisi agar pengisian berikutnya otomatis terisi
  if (providedKkMasked) {
    if (db) {
      await db
        .collection("users")
        .doc(params.ownerUid)
        .set({ kkNumberMasked: providedKkMasked, updatedAt: now }, { merge: true });
    } else {
      const prevUser = store.users.get(params.ownerUid);
      if (prevUser) {
        store.users.set(params.ownerUid, {
          ...prevUser,
          kkNumberMasked: providedKkMasked,
          updatedAt: now,
        });
      }
    }
  }

  const vehicle: Vehicle = cleanObj({
    id: vehicleId,
    ownerUid: params.ownerUid,
    ownerName: params.ownerName?.trim() || undefined,
    ownershipType: params.ownershipType || "SENDIRI",
    ownerNikMasked,
    kkNumberMasked,
    plate: normalizedPlate,
    chassisLast5: params.chassisLast5.trim().toUpperCase(),
    bpkbNumber: params.bpkbNumber?.trim().toUpperCase() || undefined,
    brand: params.brand.trim(),
    vehicleType: params.vehicleType,
    year: params.year,
    stnkExpiry: params.stnkExpiry?.trim() || existingStnkExpiry || now,
    samsatRegion: params.samsatRegion,
    verificationStatus: existingStatus,
    createdAt: existingCreatedAt,
    updatedAt: now,
  });

  const targetPlateCompact = normalizePlateCompact(normalizedPlate);
  if (db) {
    await db.collection("vehicles").doc(vehicle.id).set(vehicle, { merge: true });
    if (params.vehicleId && params.vehicleId !== vehicle.id) {
      await db.collection("vehicles").doc(params.vehicleId).delete();
    }
    const txSnap = await db
      .collection("transactions")
      .where("ownerUid", "==", params.ownerUid)
      .get();
    for (const txDoc of txSnap.docs) {
      const tx = txDoc.data() as Partial<Transaction>;
      const matches =
        tx.vehicleId === vehicle.id ||
        (params.vehicleId && tx.vehicleId === params.vehicleId) ||
        (tx.plate && normalizePlateCompact(tx.plate) === targetPlateCompact);
      if (!matches) continue;
      const missingChassis = !/^[A-Za-z0-9]{5}$/.test((tx.ds?.chassisLast5 || "").trim());
      if (tx.payment?.status !== "LUNAS") {
        await txDoc.ref.set(
          cleanObj({
            vehicleId: vehicle.id,
            plate: vehicle.plate,
            vehicleBrand: `${vehicle.brand} (${vehicle.year})`,
            ds: {
              ...tx.ds,
              chassisLast5: vehicle.chassisLast5,
              vehicleType: vehicle.vehicleType,
              year: vehicle.year,
              samsatRegion: vehicle.samsatRegion,
              bpkbNumber: vehicle.bpkbNumber ?? tx.ds?.bpkbNumber,
            },
            updatedAt: now,
          }),
          { merge: true }
        );
      } else if (missingChassis || !tx.ds?.samsatRegion || tx.ds.samsatRegion === "-") {
        await txDoc.ref.set(
          cleanObj({
            ds: {
              ...tx.ds,
              ...(missingChassis ? { chassisLast5: vehicle.chassisLast5 } : {}),
              ...(!tx.ds?.samsatRegion || tx.ds.samsatRegion === "-"
                ? { samsatRegion: vehicle.samsatRegion }
                : {}),
            },
          }),
          { merge: true }
        );
      }
    }
  } else {
    store.vehicles.set(vehicle.id, vehicle);
    if (params.vehicleId && params.vehicleId !== vehicle.id) {
      store.vehicles.delete(params.vehicleId);
    }
    for (const [txId, tx] of store.transactions.entries()) {
      const matches =
        tx.ownerUid === params.ownerUid &&
        (tx.vehicleId === vehicle.id ||
          (params.vehicleId && tx.vehicleId === params.vehicleId) ||
          normalizePlateCompact(tx.plate) === targetPlateCompact);
      if (!matches) continue;
      const missingChassis = !/^[A-Za-z0-9]{5}$/.test((tx.ds?.chassisLast5 || "").trim());
      if (tx.payment.status !== "LUNAS") {
        store.transactions.set(txId, {
          ...tx,
          vehicleId: vehicle.id,
          plate: vehicle.plate,
          vehicleBrand: `${vehicle.brand} (${vehicle.year})`,
          ds: {
            ...tx.ds,
            chassisLast5: vehicle.chassisLast5,
            vehicleType: vehicle.vehicleType,
            year: vehicle.year,
            samsatRegion: vehicle.samsatRegion,
            bpkbNumber: vehicle.bpkbNumber ?? tx.ds.bpkbNumber,
          },
          updatedAt: now,
        });
      } else if (missingChassis || !tx.ds?.samsatRegion || tx.ds.samsatRegion === "-") {
        store.transactions.set(txId, {
          ...tx,
          ds: {
            ...tx.ds,
            ...(missingChassis ? { chassisLast5: vehicle.chassisLast5 } : {}),
            ...(!tx.ds?.samsatRegion || tx.ds.samsatRegion === "-"
              ? { samsatRegion: vehicle.samsatRegion }
              : {}),
          },
        });
      }
    }
  }

  return vehicle;
}

export async function deleteVehicleServer(params: {
  vehicleId: string;
  ownerUid: string;
}): Promise<{ deletedTransactions: number }> {
  const db = getAdminDb();
  const store = getMemoryStore();

  if (db) {
    const ref = db.collection("vehicles").doc(params.vehicleId);
    const snap = await ref.get();
    let targetCompact = "";
    if (snap.exists) {
      const veh = snap.data() as Vehicle;
      if (veh.ownerUid !== params.ownerUid) {
        throw new Error("FORBIDDEN");
      }
      targetCompact = normalizePlateCompact(veh.plate);
    }

    const txSnap = await db
      .collection("transactions")
      .where("ownerUid", "==", params.ownerUid)
      .get();

    const matchingTxs = txSnap.docs.filter((doc) => {
      const tx = doc.data() as Partial<Transaction>;
      return (
        tx.vehicleId === params.vehicleId ||
        (targetCompact && tx.plate ? normalizePlateCompact(tx.plate) === targetCompact : false)
      );
    });

    for (const txDoc of matchingTxs) {
      const logsSnap = await db
        .collection("webhookLogs")
        .where("transactionId", "==", txDoc.id)
        .get();
      await Promise.all(logsSnap.docs.map((l) => l.ref.delete()));
      await txDoc.ref.delete();
    }

    if (snap.exists) {
      await ref.delete();
    }
    return { deletedTransactions: matchingTxs.length };
  }

  const existing = store.vehicles.get(params.vehicleId);
  if (existing && existing.ownerUid !== params.ownerUid) {
    throw new Error("FORBIDDEN");
  }

  let deletedTransactions = 0;
  const targetCompact = existing ? normalizePlateCompact(existing.plate) : "";
  const deletedTxIds = new Set<string>();
  for (const [txId, tx] of store.transactions.entries()) {
    if (
      tx.ownerUid === params.ownerUid &&
      (tx.vehicleId === params.vehicleId ||
        (targetCompact && normalizePlateCompact(tx.plate) === targetCompact))
    ) {
      store.transactions.delete(txId);
      deletedTxIds.add(txId);
      deletedTransactions += 1;
    }
  }
  if (deletedTxIds.size > 0) {
    store.webhookLogs = store.webhookLogs.filter((l) => !deletedTxIds.has(l.transactionId));
  }

  store.vehicles.delete(params.vehicleId);
  return { deletedTransactions };
}
