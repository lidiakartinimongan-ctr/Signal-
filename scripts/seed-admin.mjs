import fs from "node:fs";
import path from "node:path";
import admin from "firebase-admin";

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) {
    throw new Error(".env.local tidak ditemukan.");
  }
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

async function main() {
  loadEnvLocal();

  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = (process.env.FIREBASE_PRIVATE_KEY || "").replace(/\\n/g, "\n");

  const adminEmail = process.env.ADMIN_EMAIL || "petugas@samsat.signalplus.id";
  const adminPassword = process.env.ADMIN_PASSWORD;

  if (!projectId || !clientEmail || !privateKey) {
    throw new Error("Kredensial Firebase Admin SDK di .env.local belum lengkap.");
  }
  if (!adminPassword || adminPassword.length < 6) {
    throw new Error("ADMIN_PASSWORD di .env.local wajib diisi (minimal 6 karakter).");
  }

  if (admin.apps.length === 0) {
    admin.initializeApp({
      credential: admin.credential.cert({
        projectId,
        clientEmail,
        privateKey,
      }),
    });
  }

  const auth = admin.auth();
  const db = admin.firestore();
  const now = new Date().toISOString();

  let userRecord;
  try {
    userRecord = await auth.getUserByEmail(adminEmail);
    userRecord = await auth.updateUser(userRecord.uid, {
      password: adminPassword,
      displayName: "Admin Petugas Samsat",
      emailVerified: true,
    });
    console.log(`Updated existing admin user: ${userRecord.uid}`);
  } catch (err) {
    if (err && typeof err === "object" && "code" in err && err.code === "auth/user-not-found") {
      userRecord = await auth.createUser({
        email: adminEmail,
        password: adminPassword,
        displayName: "Admin Petugas Samsat",
        emailVerified: true,
      });
      console.log(`Created new admin user: ${userRecord.uid}`);
    } else {
      throw err;
    }
  }

  await auth.setCustomUserClaims(userRecord.uid, { role: "admin" });

  await db.collection("users").doc(userRecord.uid).set(
    {
      uid: userRecord.uid,
      name: "Admin Petugas Samsat",
      email: adminEmail,
      phone: "0811-0000-0001",
      nikMasked: "3171****0001",
      role: "admin",
      profileCompleted: true,
      updatedAt: now,
      createdAt: now,
    },
    { merge: true }
  );

  console.log(`Admin ready -> uid=${userRecord.uid}, email=${adminEmail}, role=admin`);
}

main().catch((err) => {
  console.error("Failed to seed admin:", err.message || err);
  process.exit(1);
});
