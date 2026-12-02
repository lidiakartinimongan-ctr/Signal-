"use client";

import {
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  getRedirectResult,
  GoogleAuthProvider,
  linkWithCredential,
  onAuthStateChanged,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updatePassword,
  updateProfile,
  type User,
} from "firebase/auth";
import { doc, getDoc, onSnapshot, setDoc } from "firebase/firestore";
import { isStaffEmail } from "@/lib/constants";
import { getFirebaseClient } from "@/lib/firebase/client";
import type { SignalUser } from "@/types/user";

const LOCAL_USER_KEY = "signalplus_local_user";
const LOCAL_AUTH_EVENT = "signalplus-local-auth-change";

function getStoredLocalUser(): SignalUser | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(LOCAL_USER_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as SignalUser;
  } catch {
    return null;
  }
}

export function setStoredLocalUser(user: SignalUser | null) {
  if (typeof window === "undefined") return;
  if (user) {
    window.localStorage.setItem(LOCAL_USER_KEY, JSON.stringify(user));
  } else {
    window.localStorage.removeItem(LOCAL_USER_KEY);
  }
  window.dispatchEvent(new Event(LOCAL_AUTH_EVENT));
}

function buildFallbackProfile(fbUser: User, extraName?: string): SignalUser {
  const now = new Date().toISOString();
  const staffMatch = isStaffEmail(fbUser.email);
  return {
    uid: fbUser.uid,
    name: extraName || fbUser.displayName || fbUser.email?.split("@")[0] || "Warga SIGNAL+",
    email: fbUser.email || "",
    phone: fbUser.phoneNumber || "",
    nikMasked: "Belum diisi",
    role: staffMatch ? "samsat" : "warga",
    profileCompleted: false,
    createdAt: now,
    updatedAt: now,
  };
}

async function syncUserProfileToFirestore(fbUser: User, extraName?: string): Promise<SignalUser> {
  const { db } = getFirebaseClient();
  const fallbackProfile = buildFallbackProfile(fbUser, extraName);
  const staffMatch = isStaffEmail(fbUser.email);

  if (!db) return fallbackProfile;

  try {
    const userRef = doc(db, "users", fbUser.uid);
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      const existing = snap.data() as SignalUser;
      if (staffMatch && existing.role === "warga") {
        return { ...existing, role: "samsat" };
      }
      return existing;
    }
    await setDoc(userRef, { ...fallbackProfile, role: "warga" });
    return fallbackProfile;
  } catch {
    return fallbackProfile;
  }
}

const FIREBASE_AUTH_ERROR_MAP: Record<string, string> = {
  "auth/invalid-credential":
    "Email atau kata sandi salah. Jika akun Gmail ini pernah masuk via Google, gunakan Masuk dengan Google lalu buat kata sandi di Profil (atau klik Lupa Kata Sandi).",
  "auth/invalid-login-credentials":
    "Email atau kata sandi salah. Jika akun Gmail ini pernah masuk via Google, gunakan Masuk dengan Google lalu buat kata sandi di Profil (atau klik Lupa Kata Sandi).",
  "auth/wrong-password": "Email atau kata sandi salah. Silakan periksa kembali dan coba lagi.",
  "auth/user-not-found": "Email tidak terdaftar atau salah. Silakan periksa kembali atau daftar akun baru.",
  "auth/invalid-email": "Format email tidak valid.",
  "auth/user-disabled": "Akun ini telah dinonaktifkan. Hubungi Petugas Samsat.",
  "auth/email-already-in-use": "Email sudah terdaftar. Silakan masuk atau gunakan email lain.",
  "auth/weak-password": "Kata sandi terlalu lemah. Gunakan minimal 6 karakter.",
  "auth/too-many-requests":
    "Terlalu banyak percobaan masuk yang gagal. Tunggu beberapa saat lalu coba lagi.",
  "auth/network-request-failed": "Koneksi bermasalah. Periksa jaringan internet Anda.",
  "auth/popup-closed-by-user": "Jendela login Google ditutup sebelum proses selesai.",
  "auth/cancelled-popup-request": "Permintaan login Google dibatalkan.",
  "auth/unauthorized-domain":
    "Domain ini belum terdaftar di Firebase Console > Authentication > Settings > Authorized domains.",
  "auth/operation-not-allowed":
    "Metode masuk ini belum diaktifkan di Firebase Console > Authentication > Sign-in method.",
  "auth/requires-recent-login":
    "Sesi terlalu lama. Silakan keluar lalu masuk kembali sebelum mengganti sandi.",
};

export function formatFirebaseAuthError(err: unknown, fallback: string): string {
  const code = (err as { code?: string })?.code || "";
  if (code && FIREBASE_AUTH_ERROR_MAP[code]) {
    return FIREBASE_AUTH_ERROR_MAP[code];
  }
  const msg = err instanceof Error ? err.message : "";
  const match = msg.match(/\((auth\/[a-z0-9-]+)\)/i);
  if (match && FIREBASE_AUTH_ERROR_MAP[match[1]]) {
    return FIREBASE_AUTH_ERROR_MAP[match[1]];
  }
  if (msg && !msg.startsWith("Firebase:")) {
    return msg;
  }
  return fallback;
}

export async function loginWithEmail(email: string, password: string): Promise<SignalUser> {
  const { auth, configured } = getFirebaseClient();
  if (configured && auth) {
    try {
      const cred = await signInWithEmailAndPassword(auth, email, password);
      return await syncUserProfileToFirestore(cred.user);
    } catch (err) {
      throw new Error(
        formatFirebaseAuthError(err, "Email atau kata sandi salah. Silakan coba lagi.")
      );
    }
  }

  const lower = email.trim().toLowerCase();
  const localUser: SignalUser = {
    uid: `local-${lower.replace(/[^a-z0-9]/g, "-")}`,
    name: lower.split("@")[0] || "Warga SIGNAL+",
    email: lower,
    phone: "",
    nikMasked: "Belum diisi",
    role: isStaffEmail(lower) ? "samsat" : "warga",
    profileCompleted: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  setStoredLocalUser(localUser);
  return localUser;
}

export async function registerWithEmail(params: {
  name: string;
  email: string;
  phone: string;
  password: string;
}): Promise<SignalUser> {
  const { auth, db, configured } = getFirebaseClient();
  if (configured && auth) {
    try {
      const cred = await createUserWithEmailAndPassword(auth, params.email, params.password);
      await updateProfile(cred.user, { displayName: params.name });
      const now = new Date().toISOString();
      const staffMatch = isStaffEmail(params.email);
      const profile: SignalUser = {
        uid: cred.user.uid,
        name: params.name,
        email: params.email,
        phone: params.phone,
        nikMasked: "Belum diisi",
        role: "warga",
        profileCompleted: false,
        createdAt: now,
        updatedAt: now,
      };
      if (db) {
        await setDoc(doc(db, "users", cred.user.uid), profile);
      }
      return { ...profile, role: staffMatch ? "samsat" : "warga" };
    } catch (err) {
      throw new Error(formatFirebaseAuthError(err, "Gagal mendaftar akun baru."));
    }
  }

  const now = new Date().toISOString();
  const localUser: SignalUser = {
    uid: `local-${Date.now()}`,
    name: params.name,
    email: params.email,
    phone: params.phone,
    nikMasked: "Belum diisi",
    role: isStaffEmail(params.email) ? "samsat" : "warga",
    profileCompleted: false,
    createdAt: now,
    updatedAt: now,
  };
  setStoredLocalUser(localUser);
  return localUser;
}

export async function loginWithGoogle(): Promise<SignalUser | null> {
  const { auth, configured } = getFirebaseClient();
  if (!configured || !auth) {
    throw new Error("Firebase Google Auth belum dikonfigurasi.");
  }

  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });

  try {
    const cred = await signInWithPopup(auth, provider);
    return syncUserProfileToFirestore(cred.user);
  } catch (err) {
    const code = (err as { code?: string })?.code || "";
    if (
      code === "auth/popup-blocked" ||
      code === "auth/operation-not-supported-in-this-environment"
    ) {
      await signInWithRedirect(auth, provider);
      return null;
    }
    throw new Error(formatFirebaseAuthError(err, "Gagal masuk dengan Google."));
  }
}

export async function consumeGoogleRedirectResult(): Promise<SignalUser | null> {
  const { auth, configured } = getFirebaseClient();
  if (!configured || !auth) return null;
  try {
    const result = await getRedirectResult(auth);
    if (!result?.user) return null;
    return syncUserProfileToFirestore(result.user);
  } catch (err) {
    throw new Error(formatFirebaseAuthError(err, "Gagal menyelesaikan login Google."));
  }
}

export function hasPasswordLinked(): boolean {
  const { auth, configured } = getFirebaseClient();
  if (!configured || !auth?.currentUser) return false;
  return auth.currentUser.providerData.some((p) => p.providerId === "password");
}

export async function sendPasswordReset(email: string): Promise<void> {
  const { auth, configured } = getFirebaseClient();
  if (!configured || !auth) {
    throw new Error("Reset kata sandi hanya tersedia saat Firebase aktif.");
  }
  try {
    await sendPasswordResetEmail(auth, email.trim());
  } catch (err) {
    throw new Error(formatFirebaseAuthError(err, "Gagal mengirim email atur ulang kata sandi."));
  }
}

export async function changeUserPassword(params: {
  currentPassword: string;
  newPassword: string;
}): Promise<void> {
  const { auth, configured } = getFirebaseClient();
  if (!configured || !auth?.currentUser) {
    throw new Error("Ubah kata sandi hanya tersedia untuk akun Firebase yang sedang login.");
  }

  const fbUser = auth.currentUser;
  const hasPasswordProvider = fbUser.providerData.some((p) => p.providerId === "password");
  if (!fbUser.email) {
    throw new Error("Email akun tidak ditemukan.");
  }

  if (!hasPasswordProvider) {
    // Akun masuk via Google: tautkan kredensial email+password agar ke depan bisa login dengan keduanya
    const newCred = EmailAuthProvider.credential(fbUser.email, params.newPassword);
    try {
      await linkWithCredential(fbUser, newCred);
      return;
    } catch (err) {
      const code = (err as { code?: string })?.code || "";
      if (code === "auth/requires-recent-login") {
        try {
          await reauthenticateWithPopup(fbUser, new GoogleAuthProvider());
          await linkWithCredential(fbUser, newCred);
          return;
        } catch (reauthErr) {
          throw new Error(
            formatFirebaseAuthError(
              reauthErr,
              "Silakan keluar lalu masuk kembali dengan Google sebelum membuat kata sandi."
            )
          );
        }
      }
      throw new Error(formatFirebaseAuthError(err, "Gagal menautkan kata sandi ke akun Google."));
    }
  }

  try {
    const credential = EmailAuthProvider.credential(fbUser.email, params.currentPassword);
    await reauthenticateWithCredential(fbUser, credential);
    await updatePassword(fbUser, params.newPassword);
  } catch (err) {
    const code = (err as { code?: string })?.code || "";
    if (code === "auth/wrong-password" || code === "auth/invalid-credential") {
      throw new Error("Kata sandi saat ini salah.");
    }
    throw new Error(formatFirebaseAuthError(err, "Gagal mengubah kata sandi."));
  }
}

export async function refreshAuthSession(): Promise<void> {
  const { auth, configured } = getFirebaseClient();
  if (configured && auth?.currentUser) {
    try {
      await auth.currentUser.reload();
      await auth.currentUser.getIdToken(true);
    } catch {
      // ignore if token reload requires fresh sign-in
    }
  }
}

export async function logoutUser(): Promise<void> {
  const { auth, configured } = getFirebaseClient();
  if (configured && auth) {
    await signOut(auth);
  }
  setStoredLocalUser(null);
}

export async function getAuthToken(): Promise<string> {
  const { auth, configured } = getFirebaseClient();
  if (configured && auth?.currentUser) {
    return auth.currentUser.getIdToken();
  }
  const local = getStoredLocalUser();
  if (local) {
    return `local-token:${local.uid}:${local.role}:${encodeURIComponent(local.name)}`;
  }
  return "";
}

export function subscribeAuthState(callback: (user: SignalUser | null) => void): () => void {
  const { auth, db, configured } = getFirebaseClient();
  if (configured && auth) {
    let unsubUserDoc: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, async (fbUser) => {
      unsubUserDoc?.();
      unsubUserDoc = null;

      if (!fbUser) {
        callback(null);
        return;
      }

      const initialProfile = await syncUserProfileToFirestore(fbUser);
      callback(initialProfile);

      if (db) {
        const staffMatch = isStaffEmail(fbUser.email);
        unsubUserDoc = onSnapshot(
          doc(db, "users", fbUser.uid),
          (snap) => {
            if (!snap.exists()) return;
            const data = snap.data() as SignalUser;
            if (staffMatch && data.role === "warga") {
              callback({ ...data, role: "samsat" });
            } else {
              callback(data);
            }
          },
          () => {
            // keep initial profile on snapshot error
          }
        );
      }
    });

    return () => {
      unsubUserDoc?.();
      unsubAuth();
    };
  }

  const emit = () => {
    callback(getStoredLocalUser());
  };
  emit();

  if (typeof window !== "undefined") {
    window.addEventListener(LOCAL_AUTH_EVENT, emit);
    window.addEventListener("storage", emit);
    return () => {
      window.removeEventListener(LOCAL_AUTH_EVENT, emit);
      window.removeEventListener("storage", emit);
    };
  }
  return () => {};
}
