import { onRequest } from "firebase-functions/v2/https";
import { createTransactionHandler } from "./handlers/createTransaction";
import { webhookMidtransHandler } from "./handlers/webhookMidtrans";
import { verifyTbpkpHandler } from "./handlers/verifyTbpkp";
import { simulateCourierHandler } from "./handlers/simulateCourier";
import { resetSimulationHandler } from "./handlers/resetSimulation";

export const createTransaction = onRequest({ cors: true }, createTransactionHandler);
export const webhookMidtrans = onRequest({ cors: true }, webhookMidtransHandler);
export const verifyTbpkp = onRequest({ cors: true }, verifyTbpkpHandler);
export const simulateCourier = onRequest({ cors: true }, simulateCourierHandler);
export const resetSimulation = onRequest({ cors: true }, resetSimulationHandler);
