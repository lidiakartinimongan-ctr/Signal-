"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { AlertCircle, Eye, EyeOff, ShieldCheck } from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ToastBanner } from "@/components/ui/toast";
import { useAuth } from "@/hooks/useAuth";
import { isFirebaseConfigured } from "@/lib/firebase/client";
import {
  consumeGoogleRedirectResult,
  formatFirebaseAuthError,
  loginWithEmail,
  loginWithGoogle,
  sendPasswordReset,
} from "@/lib/firebase/auth";
import { useAppStore } from "@/store/appStore";

const loginSchema = z.object({
  email: z.string().email("Format email tidak valid"),
  password: z.string().min(6, "Kata sandi minimal 6 karakter"),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const showToast = useAppStore((s) => s.showToast);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
  });
  const [sendingReset, setSendingReset] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    void consumeGoogleRedirectResult()
      .then((redirectUser) => {
        if (redirectUser) {
          if (
            redirectUser.role === "admin" ||
            redirectUser.role === "samsat" ||
            redirectUser.role === "cs"
          ) {
            router.replace("/admin");
          } else {
            router.replace("/beranda");
          }
        }
      })
      .catch((err) => {
        const message = formatFirebaseAuthError(err, "Gagal menyelesaikan login Google.");
        setSubmitError(message);
        showToast("error", message);
      });
  }, [router, showToast]);

  useEffect(() => {
    if (!loading && user) {
      if (user.role === "admin" || user.role === "samsat" || user.role === "cs") {
        router.replace("/admin");
      } else {
        router.replace("/beranda");
      }
    }
  }, [user, loading, router]);

  const onSubmit = async (values: LoginFormValues) => {
    setBusy(true);
    setSubmitError(null);
    try {
      const signedIn = await loginWithEmail(values.email, values.password);
      if (
        signedIn.role === "admin" ||
        signedIn.role === "samsat" ||
        signedIn.role === "cs"
      ) {
        router.replace("/admin");
      } else {
        router.replace("/beranda");
      }
    } catch (err) {
      const message = formatFirebaseAuthError(
        err,
        "Email atau kata sandi salah. Silakan periksa kembali."
      );
      setSubmitError(message);
      showToast("error", message);
    } finally {
      setBusy(false);
    }
  };

  const handleGoogle = async () => {
    setBusy(true);
    setSubmitError(null);
    try {
      const signedIn = await loginWithGoogle();
      if (!signedIn) {
        // Redirecting to Google Sign-In fallback
        return;
      }
      if (
        signedIn.role === "admin" ||
        signedIn.role === "samsat" ||
        signedIn.role === "cs"
      ) {
        router.replace("/admin");
      } else {
        router.replace("/beranda");
      }
    } catch (err) {
      const message = formatFirebaseAuthError(err, "Gagal masuk dengan Google.");
      setSubmitError(message);
      showToast("error", message);
      setBusy(false);
    }
  };

  const handleResetPassword = async () => {
    const email = getValues("email").trim();
    if (!email || !email.includes("@")) {
      showToast("warning", "Masukkan email akun Anda terlebih dahulu pada kolom Email.");
      return;
    }
    setSendingReset(true);
    try {
      await sendPasswordReset(email);
      showToast(
        "success",
        `Link buat/atur ulang kata sandi telah dikirim ke ${email}. Cek Inbox atau folder Spam.`
      );
    } catch (err) {
      showToast(
        "error",
        formatFirebaseAuthError(err, "Gagal mengirim link atur ulang kata sandi.")
      );
    } finally {
      setSendingReset(false);
    }
  };

  const fbReady = isFirebaseConfigured();

  return (
    <div className="min-h-screen w-full md:py-2">
      <div className="phone-frame">
        <div className="bg-signal-blue-700 text-white px-5 py-5 border-b-[3px] border-signal-gold-500">
          <div className="flex flex-col items-center text-center gap-2">
            <BrandLogo size="lg" />
            <div>
              <h1 className="text-[20px] font-extrabold tracking-tight">SIGNAL+</h1>
              <p className="text-[12px] text-blue-100">
                Samsat Digital Nasional Plus • Layanan Pajak Kendaraan Terbarukan
              </p>
            </div>
          </div>
        </div>

        <ToastBanner />

        <div className="flex-1 overflow-y-auto px-4 py-5 space-y-4">
          <Card>
            <h2 className="text-[18px] font-bold text-signal-ink">Masuk Akun SIGNAL+</h2>
            <p className="text-[13px] text-signal-inkSoft mt-1">
              Ajukan pengisian Data Diri &amp; Kendaraan (DS), bayar via Midtrans, dan pantau
              pengesahan STNK secara realtime.
            </p>

            {submitError && (
              <div className="mt-3 flex items-start gap-2 rounded-input bg-signal-danger-100 p-3 text-[13px] text-signal-danger-600">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{submitError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="mt-4 space-y-3">
              <div>
                <label
                  htmlFor="login-email"
                  className="block text-[13px] font-semibold text-signal-inkSoft mb-1"
                >
                  Email
                </label>
                <input
                  id="login-email"
                  type="email"
                  placeholder="nama@email.com"
                  {...register("email")}
                  className="h-12 w-full rounded-input border border-signal-line px-4 text-[15px] placeholder:text-signal-inkFaint focus:border-signal-blue-500 focus:outline-none focus:ring-2 focus:ring-signal-blue-100"
                />
                {errors.email && (
                  <p className="mt-1 text-[12px] text-signal-danger-600">
                    ⚠️ {errors.email.message}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="block text-[13px] font-semibold text-signal-inkSoft mb-1"
                >
                  Kata Sandi
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    placeholder="Minimal 6 karakter"
                    {...register("password")}
                    className="h-12 w-full rounded-input border border-signal-line pl-4 pr-12 text-[15px] placeholder:text-signal-inkFaint focus:border-signal-blue-500 focus:outline-none focus:ring-2 focus:ring-signal-blue-100"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Sembunyikan kata sandi" : "Lihat kata sandi"}
                    aria-pressed={showPassword}
                    className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-signal-inkSoft hover:text-signal-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-blue-500 rounded-r-input"
                  >
                    {showPassword ? (
                      <EyeOff className="h-5 w-5" aria-hidden="true" />
                    ) : (
                      <Eye className="h-5 w-5" aria-hidden="true" />
                    )}
                  </button>
                </div>
                {errors.password && (
                  <p className="mt-1 text-[12px] text-signal-danger-600">
                    ⚠️ {errors.password.message}
                  </p>
                )}
                {fbReady && (
                  <div className="mt-1.5 flex justify-end">
                    <button
                      type="button"
                      disabled={busy || sendingReset}
                      onClick={() => void handleResetPassword()}
                      className="text-[12px] font-semibold text-signal-blue-700 hover:underline disabled:opacity-60"
                    >
                      {sendingReset
                        ? "Mengirim link..."
                        : "Lupa kata sandi / Aktivasi login email?"}
                    </button>
                  </div>
                )}
              </div>

              <Button type="submit" fullWidth loading={busy} aria-label="Masuk dengan Email">
                MASUK
              </Button>
            </form>

            {fbReady && (
              <>
                <div className="my-3 flex items-center gap-2 text-[12px] text-signal-inkFaint">
                  <div className="h-px flex-1 bg-signal-line" />
                  <span>atau</span>
                  <div className="h-px flex-1 bg-signal-line" />
                </div>

                <Button
                  type="button"
                  variant="secondary"
                  fullWidth
                  disabled={busy}
                  onClick={handleGoogle}
                  aria-label="Masuk dengan Google"
                >
                  Masuk dengan Google
                </Button>
              </>
            )}

            <p className="mt-4 text-center text-[13px] text-signal-inkSoft">
              Belum punya akun?{" "}
              <Link href="/register" className="font-semibold text-signal-blue-700 hover:underline">
                Daftar Akun Baru
              </Link>
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}
