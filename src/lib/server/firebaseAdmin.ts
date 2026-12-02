import admin from "firebase-admin";
import { isStaffEmail } from "@/lib/constants";
import type { UserRole } from "@/types/user";

function getPrivateKey(): string {
  const raw = (process.env.FIREBASE_PRIVATE_KEY || "").trim();
  const unquoted =
    (raw.startsWith('"') && raw.endsWith('"')) || (raw.startsWith("'") && raw.endsWith("'"))
      ? raw.slice(1, -1)
      : raw;
  return unquoted.replace(/\\n/g, "\n");
}

export function isFirebaseAdminConfigured(): boolean {
  return Boolean(
    process.env.FIREBASE_PROJECT_ID &&
      process.env.FIREBASE_CLIENT_EMAIL &&
      process.env.FIREBASE_PRIVATE_KEY
  );
}

export function isEmulatorEnvironment(): boolean {
  return Boolean(process.env.FIRESTORE_EMULATOR_HOST || process.env.FIREBASE_AUTH_EMULATOR_HOST);
}

export function getAdminApp(): admin.app.App | null {
  if (!isFirebaseAdminConfigured() && !isEmulatorEnvironment()) {
    return null;
  }

  if (admin.apps.length > 0) {
    return admin.app();
  }

  if (isEmulatorEnvironment() && !isFirebaseAdminConfigured()) {
    return admin.initializeApp({
      projectId: process.env.FIREBASE_PROJECT_ID || "signal-plus-demo",
    });
  }

  return admin.initializeApp({
    credential: admin.credential.cert({
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: getPrivateKey(),
    }),
  });
}

let firestoreSettingsApplied = false;

export function getAdminDb(): admin.firestore.Firestore | null {
  const app = getAdminApp();
  if (!app) return null;
  const db = admin.firestore(app);
  if (!firestoreSettingsApplied) {
    firestoreSettingsApplied = true;
    try {
      db.settings({ ignoreUndefinedProperties: true });
    } catch {
      // Settings already applied during HMR
    }
  }
  return db;
}

export interface VerifiedRequestUser {
  uid: string;
  role: UserRole;
  name?: string;
  email?: string;
}

export function isStaffRole(role: UserRole): boolean {
  return role === "admin" || role === "samsat" || role === "cs";
}

export async function verifyBearerToken(
  authHeader: string | null
): Promise<VerifiedRequestUser | null> {
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return null;
  }
  const token = authHeader.slice("Bearer ".length).trim();
  if (!token) return null;

  // Fallback token ONLY when Firebase Admin is not configured (e.g. unit/local test without Firebase env)
  if (token.startsWith("local-token:") && !isFirebaseAdminConfigured()) {
    const parts = token.split(":");
    const uid = parts[1] || "warga-local";
    const role = (parts[2] as UserRole) || "warga";
    const name = parts[3] ? decodeURIComponent(parts[3]) : undefined;
    return { uid, role, name };
  }

  const app = getAdminApp();
  if (!app) {
    return null;
  }

  try {
    const decoded = await admin.auth(app).verifyIdToken(token);
    let role = decoded.role as UserRole | undefined;
    if (!role && isStaffEmail(decoded.email)) {
      role = "samsat";
    }
    if (!role) {
      const firestoreDb = getAdminDb();
      if (firestoreDb) {
        const userSnap = await firestoreDb.collection("users").doc(decoded.uid).get();
        role = (userSnap.data()?.role as UserRole | undefined) ?? "warga";
      } else {
        role = "warga";
      }
    }
    return {
      uid: decoded.uid,
      role,
      name: typeof decoded.name === "string" ? decoded.name : undefined,
      email: typeof decoded.email === "string" ? decoded.email : undefined,
    };
  } catch {
    return null;
  }
}
