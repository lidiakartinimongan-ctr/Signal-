"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { AlertCircle, ArrowLeft } from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ToastBanner } from "@/components/ui/toast";
import { formatFirebaseAuthError, registerWithEmail } from "@/lib/firebase/auth";
import { useAppStore } from "@/store/appStore";

const registerSchema = z.object({
  name: z.string().min(3, "Nama minimal 3 karakter"),
  email: z.string().email("Format email tidak valid"),
  phone: z.string().min(9, "Nomor HP tidak valid"),
  password: z.string().min(6, "Kata sandi minimal 6 karakter"),
});

type RegisterValues = z.infer<typeof registerSchema>;

export default function RegisterPage() {
  const router = useRouter();
  const showToast = useAppStore((s) => s.showToast);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
  });

  const onSubmit = async (values: RegisterValues) => {
    setBusy(true);
    setError(null);
    try {
      await registerWithEmail(values);
      router.replace("/beranda");
    } catch (err) {
      const message = formatFirebaseAuthError(err, "Gagal mendaftar akun baru.");
      setError(message);
      showToast("error", message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen w-full md:py-2">
      <div className="phone-frame">
        <div className="bg-signal-blue-700 text-white px-4 py-4 border-b-[3px] border-signal-gold-500 flex items-center gap-3">
          <Link
            href="/login"
            aria-label="Kembali ke halaman masuk"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/15 hover:bg-white/25"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <BrandLogo size="xs" />
          <div>
            <h1 className="text-[18px] font-bold">Daftar Akun SIGNAL+</h1>
            <p className="text-[11px] text-blue-100">Registrasi Wajib Pajak Baru</p>
          </div>
        </div>

        <ToastBanner />

        <div className="flex-1 overflow-y-auto px-4 py-5">
          <Card>
            {error && (
              <div className="mb-3 flex items-start gap-2 rounded-input bg-signal-danger-100 p-3 text-[13px] text-signal-danger-600">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">
              <div>
                <label className="block text-[13px] font-semibold text-signal-inkSoft mb-1">
                  Nama Lengkap
                </label>
                <input
                  type="text"
                  placeholder="Destyan Galih Pamungkas"
                  {...register("name")}
                  className="h-12 w-full rounded-input border border-signal-line px-4 text-[15px] placeholder:text-signal-inkFaint focus:border-signal-blue-500 focus:outline-none focus:ring-2 focus:ring-signal-blue-100"
                />
                {errors.name && (
                  <p className="mt-1 text-[12px] text-signal-danger-600">⚠️ {errors.name.message}</p>
                )}
              </div>

              <div>
                <label className="block text-[13px] font-semibold text-signal-inkSoft mb-1">
                  Email
                </label>
                <input
                  type="email"
                  placeholder="nama@email.com"
                  {...register("email")}
                  className="h-12 w-full rounded-input border border-signal-line px-4 text-[15px] placeholder:text-signal-inkFaint focus:border-signal-blue-500 focus:outline-none focus:ring-2 focus:ring-signal-blue-100"
                />
                {errors.email && (
                  <p className="mt-1 text-[12px] text-signal-danger-600">⚠️ {errors.email.message}</p>
                )}
              </div>

              <div>
                <label className="block text-[13px] font-semibold text-signal-inkSoft mb-1">
                  Nomor HP (WhatsApp / DANA)
                </label>
                <input
                  type="tel"
                  placeholder="081234567890"
                  {...register("phone")}
                  className="h-12 w-full rounded-input border border-signal-line px-4 text-[15px] placeholder:text-signal-inkFaint focus:border-signal-blue-500 focus:outline-none focus:ring-2 focus:ring-signal-blue-100"
                />
                {errors.phone && (
                  <p className="mt-1 text-[12px] text-signal-danger-600">⚠️ {errors.phone.message}</p>
                )}
              </div>

              <div>
                <label className="block text-[13px] font-semibold text-signal-inkSoft mb-1">
                  Kata Sandi
                </label>
                <input
                  type="password"
                  placeholder="Minimal 6 karakter"
                  {...register("password")}
                  className="h-12 w-full rounded-input border border-signal-line px-4 text-[15px] placeholder:text-signal-inkFaint focus:border-signal-blue-500 focus:outline-none focus:ring-2 focus:ring-signal-blue-100"
                />
                {errors.password && (
                  <p className="mt-1 text-[12px] text-signal-danger-600">⚠️ {errors.password.message}</p>
                )}
              </div>

              <Button type="submit" fullWidth loading={busy}>
                DAFTAR SEKARANG
              </Button>
            </form>
          </Card>
        </div>
      </div>
    </div>
  );
}
