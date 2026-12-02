"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronRight,
  FileText,
  HelpCircle,
  KeyRound,
  LogOut,
  MapPin,
  MessageSquareMore,
  Save,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { AuthGuard } from "@/components/layout/AuthGuard";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/badge";
import { useAuth } from "@/hooks/useAuth";
import {
  changeUserPassword,
  getAuthToken,
  hasPasswordLinked,
  logoutUser,
  refreshAuthSession,
  setStoredLocalUser,
} from "@/lib/firebase/auth";
import { useAppStore } from "@/store/appStore";

type ProfileSection = "DETAIL" | "ALAMAT" | "SANDI";

export default function ProfilPage() {
  const router = useRouter();
  const { user } = useAuth();
  const showToast = useAppStore((s) => s.showToast);

  const [activeTab, setActiveTab] = useState<ProfileSection>("DETAIL");

  // Detail Profile state
  const [name, setName] = useState("");
  const [nik, setNik] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [savingDetail, setSavingDetail] = useState(false);

  // Pengaturan Alamat state
  const [street, setStreet] = useState("");
  const [rtRw, setRtRw] = useState("");
  const [kelurahan, setKelurahan] = useState("");
  const [kecamatan, setKecamatan] = useState("");
  const [city, setCity] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [savingAddress, setSavingAddress] = useState(false);

  // Ubah Kata Sandi state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordLinked, setPasswordLinked] = useState(true);

  useEffect(() => {
    setPasswordLinked(hasPasswordLinked());
  }, [user]);

  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    if (!user) return;
    setName(user.name || "");
    setEmail(user.email || "");
    setPhone(user.phone || "");
    if (user.address) {
      setStreet(user.address.street || "");
      setRtRw(user.address.rtRw || "");
      setKelurahan(user.address.kelurahan || "");
      setKecamatan(user.address.kecamatan || "");
      setCity(user.address.city || "");
      setPostalCode(user.address.postalCode || "");
    }
  }, [user]);

  const handleSaveDetail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    if (nik.trim() && !/^\d{16}$/.test(nik.trim())) {
      showToast("warning", "NIK wajib terdiri dari 16 digit angka.");
      return;
    }

    setSavingDetail(true);
    try {
      const token = await getAuthToken();
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim(),
          ...(nik.trim() ? { nik: nik.trim() } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menyimpan detail profil");

      if (token.startsWith("local-token:") && data.profile) {
        setStoredLocalUser(data.profile);
      } else {
        await refreshAuthSession();
      }
      setNik("");
      showToast("success", "Detail profil berhasil diperbarui.");
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Gagal menyimpan profil.");
    } finally {
      setSavingDetail(false);
    }
  };

  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSavingAddress(true);
    try {
      const token = await getAuthToken();
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          address: {
            street: street.trim(),
            rtRw: rtRw.trim(),
            kelurahan: kelurahan.trim(),
            kecamatan: kecamatan.trim(),
            city: city.trim(),
            postalCode: postalCode.trim(),
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menyimpan alamat");

      if (token.startsWith("local-token:") && data.profile) {
        setStoredLocalUser(data.profile);
      }
      showToast("success", "Pengaturan alamat berhasil disimpan.");
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Gagal menyimpan alamat.");
    } finally {
      setSavingAddress(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      showToast("warning", "Kata sandi baru minimal 6 karakter.");
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast("warning", "Konfirmasi kata sandi baru tidak cocok.");
      return;
    }
    setSavingPassword(true);
    try {
      await changeUserPassword({ currentPassword, newPassword });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordLinked(hasPasswordLinked());
      showToast(
        "success",
        passwordLinked
          ? "Kata sandi berhasil diubah."
          : "Kata sandi berhasil ditautkan! Kini Anda bisa masuk dengan Email + Kata Sandi maupun Google."
      );
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Gagal mengubah kata sandi.");
    } finally {
      setSavingPassword(false);
    }
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logoutUser();
      router.replace("/login");
    } finally {
      setLoggingOut(false);
    }
  };

  const initials = (user?.name || "W")
    .split(" ")
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");

  const isStaff =
    user && (user.role === "admin" || user.role === "samsat" || user.role === "cs");

  return (
    <AuthGuard>
      <div className="space-y-4">
        <div>
          <h1 className="text-[22px] font-bold text-signal-ink">Profil &amp; Pengaturan</h1>
          <p className="text-[13px] text-signal-inkSoft">
            Kelola data diri, alamat, keamanan akun, bantuan, dan keluar akun.
          </p>
        </div>

        {/* Kartu Ringkasan Akun + Logout Langsung */}
        {user && (
          <Card className="space-y-3 border-signal-blue-100 bg-gradient-to-br from-white to-signal-blue-50/60">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-signal-blue-700 text-white font-extrabold text-[16px] shadow-sm">
                  {initials || "S+"}
                </div>
                <div className="min-w-0">
                  <p className="text-[15px] font-bold text-signal-ink truncate">{user.name}</p>
                  <p className="text-[12px] text-signal-inkSoft truncate">{user.email}</p>
                  <p className="font-mono text-[11px] text-signal-inkSoft mt-0.5">
                    NIK: {user.nikMasked || "Belum diisi"} • {user.phone || "No. HP belum diisi"}
                  </p>
                </div>
              </div>
              <StatusBadge
                variant={isStaff ? "GOLD" : "SAH"}
                customLabel={user.role.toUpperCase()}
              />
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              {isStaff && (
                <Link href="/admin" className="block">
                  <Button type="button" variant="secondary" size="sm" fullWidth>
                    <ShieldCheck className="h-4 w-4 inline mr-1.5 text-signal-blue-700" />
                    Portal Admin
                  </Button>
                </Link>
              )}
              <Button
                type="button"
                variant="danger"
                size="sm"
                fullWidth
                loading={loggingOut}
                onClick={() => void handleLogout()}
                className={isStaff ? "" : "col-span-2"}
                data-testid="profile-logout-btn"
              >
                <LogOut className="h-4 w-4 inline mr-1.5" />
                Keluar (Logout)
              </Button>
            </div>
          </Card>
        )}

        {/* Tab Navigasi Detail & Pengaturan */}
        <div className="grid grid-cols-3 gap-1.5 rounded-card bg-white p-1.5 border border-signal-line shadow-card">
          <button
            type="button"
            onClick={() => setActiveTab("DETAIL")}
            className={`flex items-center justify-center gap-1 rounded-xl py-2 text-[12px] font-bold transition-colors ${
              activeTab === "DETAIL"
                ? "bg-signal-blue-700 text-white"
                : "text-signal-inkSoft hover:bg-signal-bg"
            }`}
          >
            <UserCheck className="h-3.5 w-3.5" />
            <span>Data Diri</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("ALAMAT")}
            className={`flex items-center justify-center gap-1 rounded-xl py-2 text-[12px] font-bold transition-colors ${
              activeTab === "ALAMAT"
                ? "bg-signal-blue-700 text-white"
                : "text-signal-inkSoft hover:bg-signal-bg"
            }`}
          >
            <MapPin className="h-3.5 w-3.5" />
            <span>Alamat</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("SANDI")}
            className={`flex items-center justify-center gap-1 rounded-xl py-2 text-[12px] font-bold transition-colors ${
              activeTab === "SANDI"
                ? "bg-signal-blue-700 text-white"
                : "text-signal-inkSoft hover:bg-signal-bg"
            }`}
          >
            <KeyRound className="h-3.5 w-3.5" />
            <span>Kata Sandi</span>
          </button>
        </div>

        {/* 1. DETAIL PROFIL */}
        {activeTab === "DETAIL" && (
          <Card className="space-y-3">
            <div className="border-b border-signal-line pb-2">
              <h2 className="text-[15px] font-bold text-signal-ink">Detail Profil (Data Diri)</h2>
              <p className="text-[12px] text-signal-inkSoft">
                Perbarui nama lengkap, NIK, email, dan nomor telepon akun Anda.
              </p>
            </div>

            <form onSubmit={handleSaveDetail} className="space-y-3">
              <div>
                <label className="block text-[12px] font-semibold text-signal-inkSoft mb-1">
                  Nama Lengkap
                </label>
                <input
                  type="text"
                  required
                  minLength={3}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Nama lengkap sesuai e-KTP"
                  className="h-11 w-full rounded-input border border-signal-line px-3 text-[14px] focus:border-signal-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-signal-inkSoft mb-1">
                  NIK (16 Digit — Saat ini: <span className="font-mono">{user?.nikMasked || "Belum diisi"}</span>)
                </label>
                <input
                  type="text"
                  maxLength={16}
                  value={nik}
                  onChange={(e) => setNik(e.target.value.replace(/\D/g, ""))}
                  placeholder="Isi 16 digit NIK jika ingin memperbarui"
                  className="h-11 w-full rounded-input border border-signal-line px-3 font-mono text-[13px] focus:border-signal-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-signal-inkSoft mb-1">
                  Email
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@email.com"
                  className="h-11 w-full rounded-input border border-signal-line px-3 text-[14px] focus:border-signal-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-signal-inkSoft mb-1">
                  No. Telepon / WhatsApp
                </label>
                <input
                  type="tel"
                  required
                  minLength={9}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="081234567890"
                  className="h-11 w-full rounded-input border border-signal-line px-3 font-mono text-[13px] focus:border-signal-blue-500 focus:outline-none"
                />
              </div>

              <Button type="submit" fullWidth size="sm" loading={savingDetail}>
                <Save className="h-4 w-4 inline mr-1.5" />
                Simpan Detail Profil
              </Button>
            </form>
          </Card>
        )}

        {/* 2. PENGATURAN ALAMAT */}
        {activeTab === "ALAMAT" && (
          <Card className="space-y-3">
            <div className="border-b border-signal-line pb-2">
              <h2 className="text-[15px] font-bold text-signal-ink">Pengaturan Alamat</h2>
              <p className="text-[12px] text-signal-inkSoft">
                Alamat utama wajib pajak untuk pengiriman dokumen TBPKP fisik.
              </p>
            </div>

            <form onSubmit={handleSaveAddress} className="space-y-3">
              <div>
                <label className="block text-[12px] font-semibold text-signal-inkSoft mb-1">
                  Alamat Jalan / Nomor Rumah
                </label>
                <input
                  type="text"
                  required
                  minLength={5}
                  value={street}
                  onChange={(e) => setStreet(e.target.value)}
                  placeholder="Jl. Margonda Raya No. 88"
                  className="h-11 w-full rounded-input border border-signal-line px-3 text-[14px] focus:border-signal-blue-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[12px] font-semibold text-signal-inkSoft mb-1">
                    RT / RW
                  </label>
                  <input
                    type="text"
                    required
                    value={rtRw}
                    onChange={(e) => setRtRw(e.target.value)}
                    placeholder="003/005"
                    className="h-11 w-full rounded-input border border-signal-line px-3 text-[13px] focus:border-signal-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-semibold text-signal-inkSoft mb-1">
                    Kelurahan / Desa
                  </label>
                  <input
                    type="text"
                    required
                    value={kelurahan}
                    onChange={(e) => setKelurahan(e.target.value)}
                    placeholder="Kemiri Muka"
                    className="h-11 w-full rounded-input border border-signal-line px-3 text-[13px] focus:border-signal-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-semibold text-signal-inkSoft mb-1">
                    Kecamatan
                  </label>
                  <input
                    type="text"
                    required
                    value={kecamatan}
                    onChange={(e) => setKecamatan(e.target.value)}
                    placeholder="Beji"
                    className="h-11 w-full rounded-input border border-signal-line px-3 text-[13px] focus:border-signal-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-semibold text-signal-inkSoft mb-1">
                    Kota / Kabupaten
                  </label>
                  <input
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Kota Depok"
                    className="h-11 w-full rounded-input border border-signal-line px-3 text-[13px] focus:border-signal-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-signal-inkSoft mb-1">
                  Kode Pos (5 Digit)
                </label>
                <input
                  type="text"
                  required
                  maxLength={5}
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value.replace(/\D/g, ""))}
                  placeholder="16424"
                  className="h-11 w-full rounded-input border border-signal-line px-3 font-mono text-[13px] focus:border-signal-blue-500 focus:outline-none"
                />
              </div>

              <Button type="submit" fullWidth size="sm" loading={savingAddress}>
                <Save className="h-4 w-4 inline mr-1.5" />
                Simpan Pengaturan Alamat
              </Button>
            </form>
          </Card>
        )}

        {/* 3. UBAH / BUAT KATA SANDI */}
        {activeTab === "SANDI" && (
          <Card className="space-y-3">
            <div className="border-b border-signal-line pb-2">
              <h2 className="text-[15px] font-bold text-signal-ink">
                {passwordLinked ? "Ubah Kata Sandi" : "Buat Kata Sandi Login Email"}
              </h2>
              <p className="text-[12px] text-signal-inkSoft">
                {passwordLinked
                  ? "Masukkan kata sandi saat ini untuk verifikasi keamanan sebelum mengganti kata sandi."
                  : "Akun ini masuk menggunakan Google Sign-In. Buat kata sandi agar Anda juga bisa masuk memakai Email & Kata Sandi."}
              </p>
            </div>

            <form onSubmit={handleChangePassword} className="space-y-3">
              {passwordLinked && (
                <div>
                  <label className="block text-[12px] font-semibold text-signal-inkSoft mb-1">
                    Kata Sandi Saat Ini
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Masukkan kata sandi saat ini"
                    className="h-11 w-full rounded-input border border-signal-line px-3 text-[14px] focus:border-signal-blue-500 focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label className="block text-[12px] font-semibold text-signal-inkSoft mb-1">
                  Kata Sandi Baru (Minimal 6 karakter)
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Masukkan kata sandi baru"
                  className="h-11 w-full rounded-input border border-signal-line px-3 text-[14px] focus:border-signal-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-signal-inkSoft mb-1">
                  Konfirmasi Kata Sandi Baru
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Ulangi kata sandi baru"
                  className="h-11 w-full rounded-input border border-signal-line px-3 text-[14px] focus:border-signal-blue-500 focus:outline-none"
                />
              </div>

              <Button type="submit" fullWidth size="sm" loading={savingPassword}>
                <KeyRound className="h-4 w-4 inline mr-1.5" />
                {passwordLinked ? "Perbarui Kata Sandi" : "Buat & Tautkan Kata Sandi"}
              </Button>
            </form>
          </Card>
        )}

        {/* MENU BANTUAN & SYARAT KETENTUAN */}
        <Card className="p-0 overflow-hidden divide-y divide-signal-line">
          <div className="px-4 py-2.5 bg-signal-bg/60">
            <span className="text-[11px] font-bold uppercase tracking-wider text-signal-inkSoft">
              Bantuan &amp; Informasi Layanan
            </span>
          </div>

          <Link
            href="/bantuan"
            className="flex items-center justify-between px-4 py-3.5 hover:bg-signal-blue-50/60 transition-colors"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-signal-blue-50 text-signal-blue-700">
                <MessageSquareMore className="h-4 w-4" />
              </div>
              <div>
                <p className="text-[14px] font-bold text-signal-ink">Bantuan &amp; Tiket CS</p>
                <p className="text-[11px] text-signal-inkSoft">
                  Hubungi Petugas Samsat terkait DS, bayar, atau resi
                </p>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-signal-inkFaint" />
          </Link>

          <Link
            href="/syarat-ketentuan"
            className="flex items-center justify-between px-4 py-3.5 hover:bg-signal-blue-50/60 transition-colors"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-signal-gold-100 text-signal-blue-900">
                <FileText className="h-4 w-4" />
              </div>
              <div>
                <p className="text-[14px] font-bold text-signal-ink">Syarat dan Ketentuan</p>
                <p className="text-[11px] text-signal-inkSoft">
                  Ketentuan pengisian DS, e-TBPKP 14 hari, &amp; privasi data
                </p>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-signal-inkFaint" />
          </Link>

          <Link
            href="/bantuan"
            className="flex items-center justify-between px-4 py-3.5 hover:bg-signal-blue-50/60 transition-colors"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-signal-success-100 text-signal-success-600">
                <HelpCircle className="h-4 w-4" />
              </div>
              <div>
                <p className="text-[14px] font-bold text-signal-ink">Pusat Tanya Jawab (FAQ)</p>
                <p className="text-[11px] text-signal-inkSoft">
                  Panduan pembayaran Midtrans &amp; pelacakan TBPKP
                </p>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-signal-inkFaint" />
          </Link>
        </Card>
      </div>
    </AuthGuard>
  );
}
