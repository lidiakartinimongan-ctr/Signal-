"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  AlertTriangle,
  CarFront,
  CheckCircle2,
  ClipboardCheck,
  FileSignature,
  MapPin,
  Save,
  Send,
  UserCheck,
} from "lucide-react";
import { AuthGuard } from "@/components/layout/AuthGuard";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ScrollableSelect } from "@/components/ui/scrollable-select";
import { StatusBadge } from "@/components/ui/badge";
import { DeliveryOptionCard } from "@/components/payment/DeliveryOptionCard";
import { useAuth } from "@/hooks/useAuth";
import { useTransaction } from "@/hooks/useTransaction";
import { useVehicles } from "@/hooks/useVehicles";
import { SAMSAT_REGIONS } from "@/lib/constants";
import {
  getAuthToken,
  refreshAuthSession,
  setStoredLocalUser,
} from "@/lib/firebase/auth";
import {
  notifyLocalTransactionUpdate,
  notifyLocalVehiclesUpdate,
} from "@/lib/firebase/firestore";
import { useAppStore } from "@/store/appStore";
import type { DeliveryOption } from "@/types/transaction";

const formSchema = z.object({
  ownerName: z.string().min(3, "Nama lengkap minimal 3 karakter"),
  nik: z
    .string()
    .refine((v) => v === "" || /^\d{16}$/.test(v), "NIK wajib 16 digit angka"),
  phone: z.string().min(9, "Nomor HP minimal 9 digit"),
  street: z.string().min(5, "Alamat jalan minimal 5 karakter"),
  rtRw: z.string().min(2, "RT/RW wajib diisi (mis. 003/005)"),
  kelurahan: z.string().min(2, "Kelurahan wajib diisi"),
  kecamatan: z.string().min(2, "Kecamatan wajib diisi"),
  city: z.string().min(2, "Kota/Kabupaten wajib diisi"),
  postalCode: z.string().regex(/^\d{5}$/, "Kode pos wajib 5 digit"),
  plate: z.string().min(4, "Plat nomor tidak valid (mis. B 6286 VUJ)"),
  chassisLast5: z
    .string()
    .regex(/^[A-Za-z0-9]{5}$/, "Isi tepat 5 digit terakhir nomor rangka"),
  bpkbNumber: z.string().optional(),
  brand: z.string().min(2, "Merk & tipe kendaraan wajib diisi"),
  vehicleType: z.enum([
    "MOTOR",
    "MOBIL",
    "SEPEDA_MOTOR",
    "MOBIL_PENUMPANG",
    "MOBIL_BUS",
    "MOBIL_BARANG",
    "KENDARAAN_KHUSUS",
  ]),
  year: z.coerce
    .number()
    .int()
    .min(1980, "Tahun minimal 1980")
    .max(new Date().getFullYear() + 1, "Tahun tidak valid"),
  stnkExpiry: z.string().min(8, "Pilih tanggal masa berlaku STNK"),
  samsatRegion: z.string().min(3, "Pilih wilayah Samsat"),
  shippingAddress: z.string().min(8, "Alamat pengiriman TBPKP minimal 8 karakter"),
  courierNote: z.string().optional(),
  signerName: z.string().min(3, "Nama penandatangan pernyataan DS wajib diisi"),
  agreedStatement: z.literal(true, {
    errorMap: () => ({ message: "Centang pernyataan kebenaran data DS" }),
  }),
});

type FormValues = z.infer<typeof formSchema>;

function PengajuanContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editTxId = searchParams.get("edit");
  const isNewMode = searchParams.get("new") === "1";

  const { user } = useAuth();
  const { transactions, setSelectedTxId } = useTransaction(user?.uid);
  const { vehicles } = useVehicles(user?.uid);
  const showToast = useAppStore((s) => s.showToast);
  const addNotification = useAppStore((s) => s.addNotification);

  const [deliveryOption, setDeliveryOption] = useState<DeliveryOption>("SKH");
  const [sameAsHome, setSameAsHome] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingVehicle, setSavingVehicle] = useState(false);
  const [profileSavedBadge, setProfileSavedBadge] = useState(false);
  const [vehicleSavedBadge, setVehicleSavedBadge] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const initializedRef = useRef(false);

  const editTarget = editTxId
    ? transactions.find((t) => t.id === editTxId) ?? null
    : !isNewMode
    ? transactions.find((t) => t.submissionStatus === "PERLU_REVISI") ?? null
    : null;

  const hasSavedNik = Boolean(user?.nikMasked && user.nikMasked !== "Belum diisi");
  const draftStorageKey = user?.uid ? `signalplus_ds_draft_${user.uid}` : null;

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    getValues,
    trigger,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      ownerName: user?.name || "",
      nik: "",
      phone: user?.phone || "",
      street: user?.address?.street || "",
      rtRw: user?.address?.rtRw || "",
      kelurahan: user?.address?.kelurahan || "",
      kecamatan: user?.address?.kecamatan || "",
      city: user?.address?.city || "",
      postalCode: user?.address?.postalCode || "",
      plate: "",
      chassisLast5: "",
      bpkbNumber: "",
      brand: "",
      vehicleType: "MOTOR",
      year: 2022,
      stnkExpiry: "2026-12-31",
      samsatRegion: SAMSAT_REGIONS[0],
      shippingAddress: "",
      courierNote: "",
      signerName: user?.name || "",
      agreedStatement: undefined as unknown as true,
    },
  });

  // Load initial profile + saved vehicle or draft once
  useEffect(() => {
    if (!user) return;

    if (editTarget) {
      reset({
        ownerName: editTarget.ownerName,
        nik: "",
        phone: editTarget.ds?.phone || user.phone || "",
        street: user.address?.street || "",
        rtRw: user.address?.rtRw || "",
        kelurahan: user.address?.kelurahan || "",
        kecamatan: user.address?.kecamatan || "",
        city: user.address?.city || "",
        postalCode: user.address?.postalCode || "",
        plate: editTarget.plate,
        chassisLast5: editTarget.ds?.chassisLast5 || "",
        bpkbNumber: editTarget.ds?.bpkbNumber || "",
        brand: editTarget.vehicleBrand.replace(/\s*\(\d{4}\)$/, ""),
        vehicleType: editTarget.ds?.vehicleType || "MOTOR",
        year: editTarget.ds?.year || 2022,
        stnkExpiry: editTarget.stnkExpiry.slice(0, 10),
        samsatRegion: editTarget.ds?.samsatRegion || SAMSAT_REGIONS[0],
        shippingAddress: editTarget.ds?.shippingAddress || "",
        courierNote: editTarget.ds?.courierNote || "",
        signerName: editTarget.ds?.signerName || user.name,
        agreedStatement: undefined as unknown as true,
      });
      setDeliveryOption(editTarget.delivery.option);
      setSameAsHome(false);
      initializedRef.current = true;
      return;
    }

    if (initializedRef.current) return;
    initializedRef.current = true;

    setValue("ownerName", user.name || "");
    setValue("signerName", user.name || "");
    if (user.phone) setValue("phone", user.phone);
    if (user.address) {
      setValue("street", user.address.street || "");
      setValue("rtRw", user.address.rtRw || "");
      setValue("kelurahan", user.address.kelurahan || "");
      setValue("kecamatan", user.address.kecamatan || "");
      setValue("city", user.address.city || "");
      setValue("postalCode", user.address.postalCode || "");
    }

    if (isNewMode) return;

    // Try restoring local draft first, then fallback to latest saved vehicle
    let restoredFromDraft = false;
    if (draftStorageKey && typeof window !== "undefined") {
      try {
        const raw = window.localStorage.getItem(draftStorageKey);
        if (raw) {
          const draft = JSON.parse(raw) as Partial<FormValues> & {
            deliveryOption?: DeliveryOption;
          };
          if (draft.plate) {
            setValue("plate", draft.plate);
            setValue("chassisLast5", draft.chassisLast5 || "");
            setValue("bpkbNumber", draft.bpkbNumber || "");
            setValue("brand", draft.brand || "");
            if (draft.vehicleType) setValue("vehicleType", draft.vehicleType);
            if (draft.year) setValue("year", draft.year);
            if (draft.stnkExpiry) setValue("stnkExpiry", draft.stnkExpiry);
            if (draft.samsatRegion) setValue("samsatRegion", draft.samsatRegion);
            if (draft.courierNote) setValue("courierNote", draft.courierNote);
            if (draft.deliveryOption) setDeliveryOption(draft.deliveryOption);
            restoredFromDraft = true;
          }
        }
      } catch {
        // ignore invalid draft JSON
      }
    }

    if (!restoredFromDraft && vehicles.length > 0) {
      const latest = vehicles[0];
      setValue("plate", latest.plate);
      setValue("chassisLast5", latest.chassisLast5);
      setValue("bpkbNumber", latest.bpkbNumber || "");
      setValue("brand", latest.brand);
      setValue("vehicleType", latest.vehicleType);
      setValue("year", latest.year);
      setValue("stnkExpiry", latest.stnkExpiry.slice(0, 10));
      setValue("samsatRegion", latest.samsatRegion || SAMSAT_REGIONS[0]);
    }
  }, [user, editTarget, isNewMode, vehicles, draftStorageKey, reset, setValue]);

  // Also prefill vehicle if vehicles load asynchronously after initial mount
  useEffect(() => {
    if (isNewMode || editTarget || vehicles.length === 0) return;
    const currentPlate = getValues("plate");
    if (!currentPlate) {
      const latest = vehicles[0];
      setValue("plate", latest.plate);
      setValue("chassisLast5", latest.chassisLast5);
      setValue("bpkbNumber", latest.bpkbNumber || "");
      setValue("brand", latest.brand);
      setValue("vehicleType", latest.vehicleType);
      setValue("year", latest.year);
      setValue("stnkExpiry", latest.stnkExpiry.slice(0, 10));
      setValue("samsatRegion", latest.samsatRegion || SAMSAT_REGIONS[0]);
    }
  }, [vehicles, isNewMode, editTarget, getValues, setValue]);

  // Persist non-sensitive vehicle & delivery draft as user types
  const watchedAll = watch();
  useEffect(() => {
    if (!draftStorageKey || typeof window === "undefined" || isNewMode) return;
    try {
      window.localStorage.setItem(
        draftStorageKey,
        JSON.stringify({
          plate: watchedAll.plate,
          chassisLast5: watchedAll.chassisLast5,
          bpkbNumber: watchedAll.bpkbNumber,
          brand: watchedAll.brand,
          vehicleType: watchedAll.vehicleType,
          year: watchedAll.year,
          stnkExpiry: watchedAll.stnkExpiry,
          samsatRegion: watchedAll.samsatRegion,
          courierNote: watchedAll.courierNote,
          deliveryOption,
        })
      );
    } catch {
      // ignore storage quota errors
    }
  }, [
    draftStorageKey,
    isNewMode,
    watchedAll.plate,
    watchedAll.chassisLast5,
    watchedAll.bpkbNumber,
    watchedAll.brand,
    watchedAll.vehicleType,
    watchedAll.year,
    watchedAll.stnkExpiry,
    watchedAll.samsatRegion,
    watchedAll.courierNote,
    deliveryOption,
  ]);

  const street = watch("street");
  const rtRw = watch("rtRw");
  const kelurahan = watch("kelurahan");
  const kecamatan = watch("kecamatan");
  const city = watch("city");
  const postalCode = watch("postalCode");

  useEffect(() => {
    if (!sameAsHome) return;
    const parts = [
      street,
      rtRw ? `RT/RW ${rtRw}` : "",
      kelurahan ? `Kel. ${kelurahan}` : "",
      kecamatan ? `Kec. ${kecamatan}` : "",
      city,
      postalCode,
    ].filter(Boolean);
    if (parts.length >= 2) {
      setValue("shippingAddress", parts.join(", "));
    }
  }, [sameAsHome, street, rtRw, kelurahan, kecamatan, city, postalCode, setValue]);

  // Simpan Bagian 1: Data Diri Wajib Pajak
  const handleSaveDataDiri = async () => {
    const ok = await trigger([
      "ownerName",
      "nik",
      "phone",
      "street",
      "rtRw",
      "kelurahan",
      "kecamatan",
      "city",
      "postalCode",
    ]);
    if (!ok) {
      showToast("warning", "Lengkapi kolom Data Diri yang ditandai terlebih dahulu.");
      return;
    }

    const vals = getValues();
    if (!vals.nik.trim() && !hasSavedNik) {
      showToast("warning", "NIK 16 digit wajib diisi pada pengisian pertama.");
      return;
    }

    setSavingProfile(true);
    try {
      const token = await getAuthToken();
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: vals.ownerName.trim(),
          phone: vals.phone.trim(),
          ...(vals.nik.trim() ? { nik: vals.nik.trim() } : {}),
          address: {
            street: vals.street.trim(),
            rtRw: vals.rtRw.trim(),
            kelurahan: vals.kelurahan.trim(),
            kecamatan: vals.kecamatan.trim(),
            city: vals.city.trim(),
            postalCode: vals.postalCode.trim(),
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menyimpan data diri");

      if (token.startsWith("local-token:") && data.profile) {
        setStoredLocalUser(data.profile);
      } else {
        await refreshAuthSession();
      }
      setProfileSavedBadge(true);
      showToast("success", "Data Diri tersimpan ke profil & otomatis terisi di Cek Pajak.");
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Gagal menyimpan data diri.");
    } finally {
      setSavingProfile(false);
    }
  };

  // Simpan Bagian 2: Data Kendaraan & STNK
  const handleSaveVehicleOnly = async () => {
    const ok = await trigger([
      "plate",
      "chassisLast5",
      "brand",
      "vehicleType",
      "year",
      "stnkExpiry",
      "samsatRegion",
    ]);
    if (!ok) {
      showToast("warning", "Lengkapi kolom Data Kendaraan & STNK terlebih dahulu.");
      return;
    }

    const vals = getValues();
    setSavingVehicle(true);
    try {
      const token = await getAuthToken();
      const res = await fetch("/api/vehicles", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          plate: vals.plate,
          chassisLast5: vals.chassisLast5,
          bpkbNumber: vals.bpkbNumber,
          brand: vals.brand,
          vehicleType: vals.vehicleType,
          year: vals.year,
          stnkExpiry: new Date(`${vals.stnkExpiry}T23:59:59.000Z`).toISOString(),
          samsatRegion: vals.samsatRegion,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menyimpan data kendaraan");

      notifyLocalVehiclesUpdate();
      setVehicleSavedBadge(true);
      showToast(
        "success",
        `Kendaraan ${data.vehicle?.plate || vals.plate.toUpperCase()} tersimpan! Otomatis siap di Cek Ranmor & Cek Pajak.`
      );
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Gagal menyimpan kendaraan.");
    } finally {
      setSavingVehicle(false);
    }
  };

  const onSubmit = async (values: FormValues) => {
    if (!values.nik.trim() && !hasSavedNik) {
      showToast("warning", "NIK 16 digit wajib diisi sebelum mengirim pengajuan DS.");
      return;
    }

    setSubmitting(true);
    try {
      const token = await getAuthToken();
      const res = await fetch("/api/pengajuan", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          transactionId: editTarget?.id,
          ownerName: values.ownerName,
          nik: values.nik,
          phone: values.phone,
          address: {
            street: values.street,
            rtRw: values.rtRw,
            kelurahan: values.kelurahan,
            kecamatan: values.kecamatan,
            city: values.city,
            postalCode: values.postalCode,
          },
          plate: values.plate,
          chassisLast5: values.chassisLast5,
          bpkbNumber: values.bpkbNumber,
          brand: values.brand,
          vehicleType: values.vehicleType,
          year: values.year,
          stnkExpiry: new Date(`${values.stnkExpiry}T23:59:59.000Z`).toISOString(),
          samsatRegion: values.samsatRegion,
          deliveryOption,
          shippingAddress: values.shippingAddress,
          courierNote: values.courierNote,
          agreedStatement: values.agreedStatement,
          signerName: values.signerName,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Gagal mengirim pengajuan DS");
      }

      if (draftStorageKey && typeof window !== "undefined") {
        window.localStorage.removeItem(draftStorageKey);
      }
      if (data.transaction?.id) {
        setSelectedTxId(data.transaction.id);
      }
      notifyLocalTransactionUpdate(user?.uid);
      notifyLocalVehiclesUpdate();
      addNotification(
        "Pengajuan DS Terkirim",
        `Data kendaraan ${values.plate.toUpperCase()} menunggu verifikasi Admin Samsat.`
      );
      showToast(
        "success",
        "Pengajuan DS & data kendaraan terkirim ke Admin Samsat untuk verifikasi."
      );
      router.push("/beranda");
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Gagal menyimpan data DS.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-[22px] font-bold text-signal-ink">
          {editTarget ? "Perbaiki Pengajuan DS" : "Pengisian Data & DS"}
        </h1>
        <p className="text-[13px] text-signal-inkSoft">
          Simpan Data Diri &amp; Data Kendaraan agar otomatis terhubung ke Cek Ranmor, Cek Pajak,
          dan Pengajuan Pengesahan STNK.
        </p>
      </div>

      {editTarget?.ds?.revisionReason && (
        <Card className="border-2 border-signal-danger-600 bg-signal-danger-100/80 space-y-1">
          <div className="flex items-center gap-2 text-signal-danger-600 font-bold text-[13px]">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>Permintaan Revisi dari Admin Samsat</span>
          </div>
          <p className="text-[13px] text-signal-ink">{editTarget.ds.revisionReason}</p>
        </Card>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {/* 1. DATA DIRI WAJIB PAJAK */}
        <Card className="space-y-3">
          <div className="flex items-center justify-between gap-2 border-b border-signal-line pb-2">
            <div className="flex items-center gap-2">
              <UserCheck className="h-4 w-4 text-signal-blue-700" />
              <h2 className="text-[15px] font-bold text-signal-ink">1. Data Diri Wajib Pajak</h2>
            </div>
            {profileSavedBadge && (
              <span className="inline-flex items-center gap-1 rounded-badge bg-signal-success-100 px-2 py-0.5 text-[10px] font-bold text-signal-success-600">
                <CheckCircle2 className="h-3 w-3" /> Tersimpan
              </span>
            )}
          </div>

          <div>
            <label className="block text-[12px] font-semibold text-signal-inkSoft mb-1">
              Nama Lengkap (Sesuai KTP/STNK)
            </label>
            <input
              type="text"
              placeholder="Contoh: Destyan Galih Pamungkas"
              {...register("ownerName")}
              className="h-11 w-full rounded-input border border-signal-line px-3 text-[14px] focus:border-signal-blue-500 focus:outline-none"
            />
            {errors.ownerName && (
              <p className="mt-1 text-[12px] text-signal-danger-600">⚠️ {errors.ownerName.message}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[12px] font-semibold text-signal-inkSoft mb-1">
                NIK (16 Digit)
              </label>
              <input
                type="text"
                maxLength={16}
                placeholder={hasSavedNik ? `Tersimpan: ${user?.nikMasked}` : "3171012345670001"}
                {...register("nik")}
                className="h-11 w-full rounded-input border border-signal-line px-3 font-mono text-[13px] focus:border-signal-blue-500 focus:outline-none"
              />
              {errors.nik && (
                <p className="mt-1 text-[11px] text-signal-danger-600">⚠️ {errors.nik.message}</p>
              )}
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-signal-inkSoft mb-1">
                No. HP / WhatsApp
              </label>
              <input
                type="tel"
                placeholder="081234567890"
                {...register("phone")}
                className="h-11 w-full rounded-input border border-signal-line px-3 font-mono text-[13px] focus:border-signal-blue-500 focus:outline-none"
              />
              {errors.phone && (
                <p className="mt-1 text-[11px] text-signal-danger-600">⚠️ {errors.phone.message}</p>
              )}
            </div>
          </div>

          <div>
            <label className="block text-[12px] font-semibold text-signal-inkSoft mb-1">
              Alamat Jalan / Rumah
            </label>
            <input
              type="text"
              placeholder="Jl. Margonda Raya No. 88"
              {...register("street")}
              className="h-11 w-full rounded-input border border-signal-line px-3 text-[14px] focus:border-signal-blue-500 focus:outline-none"
            />
            {errors.street && (
              <p className="mt-1 text-[11px] text-signal-danger-600">⚠️ {errors.street.message}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[12px] font-semibold text-signal-inkSoft mb-1">
                RT / RW
              </label>
              <input
                type="text"
                placeholder="003/005"
                {...register("rtRw")}
                className="h-11 w-full rounded-input border border-signal-line px-3 text-[13px] focus:border-signal-blue-500 focus:outline-none"
              />
              {errors.rtRw && (
                <p className="mt-1 text-[11px] text-signal-danger-600">⚠️ {errors.rtRw.message}</p>
              )}
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-signal-inkSoft mb-1">
                Kelurahan / Desa
              </label>
              <input
                type="text"
                placeholder="Kemiri Muka"
                {...register("kelurahan")}
                className="h-11 w-full rounded-input border border-signal-line px-3 text-[13px] focus:border-signal-blue-500 focus:outline-none"
              />
              {errors.kelurahan && (
                <p className="mt-1 text-[11px] text-signal-danger-600">⚠️ {errors.kelurahan.message}</p>
              )}
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-signal-inkSoft mb-1">
                Kecamatan
              </label>
              <input
                type="text"
                placeholder="Beji"
                {...register("kecamatan")}
                className="h-11 w-full rounded-input border border-signal-line px-3 text-[13px] focus:border-signal-blue-500 focus:outline-none"
              />
              {errors.kecamatan && (
                <p className="mt-1 text-[11px] text-signal-danger-600">⚠️ {errors.kecamatan.message}</p>
              )}
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-signal-inkSoft mb-1">
                Kota / Kabupaten
              </label>
              <input
                type="text"
                placeholder="Kota Depok"
                {...register("city")}
                className="h-11 w-full rounded-input border border-signal-line px-3 text-[13px] focus:border-signal-blue-500 focus:outline-none"
              />
              {errors.city && (
                <p className="mt-1 text-[11px] text-signal-danger-600">⚠️ {errors.city.message}</p>
              )}
            </div>
          </div>

          <div>
            <label className="block text-[12px] font-semibold text-signal-inkSoft mb-1">
              Kode Pos (5 Digit)
            </label>
            <input
              type="text"
              maxLength={5}
              placeholder="16424"
              {...register("postalCode")}
              className="h-11 w-full rounded-input border border-signal-line px-3 font-mono text-[13px] focus:border-signal-blue-500 focus:outline-none"
            />
            {errors.postalCode && (
              <p className="mt-1 text-[11px] text-signal-danger-600">⚠️ {errors.postalCode.message}</p>
            )}
          </div>

          <Button
            type="button"
            variant="secondary"
            size="sm"
            fullWidth
            loading={savingProfile}
            onClick={() => void handleSaveDataDiri()}
            data-testid="save-data-diri-btn"
          >
            <Save className="h-4 w-4 inline mr-1.5 text-signal-blue-700" />
            Simpan Data Diri
          </Button>
        </Card>

        {/* 2. DATA KENDARAAN & STNK */}
        <Card className="space-y-3">
          <div className="flex items-center justify-between gap-2 border-b border-signal-line pb-2">
            <div className="flex items-center gap-2">
              <CarFront className="h-4 w-4 text-signal-blue-700" />
              <h2 className="text-[15px] font-bold text-signal-ink">2. Data Kendaraan &amp; STNK</h2>
            </div>
            {vehicleSavedBadge && (
              <span className="inline-flex items-center gap-1 rounded-badge bg-signal-success-100 px-2 py-0.5 text-[10px] font-bold text-signal-success-600">
                <CheckCircle2 className="h-3 w-3" /> Tersimpan
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[12px] font-semibold text-signal-inkSoft mb-1">
                Nomor Polisi (Plat)
              </label>
              <input
                type="text"
                placeholder="B 6286 VUJ"
                {...register("plate")}
                className="h-11 w-full rounded-input border border-signal-line px-3 font-mono uppercase text-[14px] focus:border-signal-blue-500 focus:outline-none"
              />
              {errors.plate && (
                <p className="mt-1 text-[11px] text-signal-danger-600">⚠️ {errors.plate.message}</p>
              )}
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-signal-inkSoft mb-1">
                5 Digit Terakhir No. Rangka
              </label>
              <input
                type="text"
                maxLength={5}
                placeholder="84921"
                {...register("chassisLast5")}
                className="h-11 w-full rounded-input border border-signal-line px-3 font-mono uppercase text-[14px] focus:border-signal-blue-500 focus:outline-none"
              />
              {errors.chassisLast5 && (
                <p className="mt-1 text-[11px] text-signal-danger-600">
                  ⚠️ {errors.chassisLast5.message}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[12px] font-semibold text-signal-inkSoft mb-1">
                Merk &amp; Tipe
              </label>
              <input
                type="text"
                placeholder="Honda Beat"
                {...register("brand")}
                className="h-11 w-full rounded-input border border-signal-line px-3 text-[13px] focus:border-signal-blue-500 focus:outline-none"
              />
              {errors.brand && (
                <p className="mt-1 text-[11px] text-signal-danger-600">⚠️ {errors.brand.message}</p>
              )}
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-signal-inkSoft mb-1">
                Jenis Kendaraan
              </label>
              <select
                {...register("vehicleType")}
                className="h-11 w-full rounded-input border border-signal-line bg-white px-3 text-[13px] focus:border-signal-blue-500 focus:outline-none"
              >
                <option value="SEPEDA_MOTOR">SEPEDA MOTOR</option>
                <option value="MOBIL_PENUMPANG">MOBIL PENUMPANG</option>
                <option value="MOBIL_BUS">MOBIL BUS</option>
                <option value="MOBIL_BARANG">MOBIL BARANG</option>
                <option value="KENDARAAN_KHUSUS">KENDARAAN KHUSUS</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[12px] font-semibold text-signal-inkSoft mb-1">
                Tahun Pembuatan
              </label>
              <input
                type="number"
                placeholder="2022"
                {...register("year")}
                className="h-11 w-full rounded-input border border-signal-line px-3 font-mono text-[13px] focus:border-signal-blue-500 focus:outline-none"
              />
              {errors.year && (
                <p className="mt-1 text-[11px] text-signal-danger-600">⚠️ {errors.year.message}</p>
              )}
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-signal-inkSoft mb-1">
                Masa Berlaku STNK
              </label>
              <input
                type="date"
                {...register("stnkExpiry")}
                className="h-11 w-full rounded-input border border-signal-line px-3 font-mono text-[13px] focus:border-signal-blue-500 focus:outline-none"
              />
              {errors.stnkExpiry && (
                <p className="mt-1 text-[11px] text-signal-danger-600">
                  ⚠️ {errors.stnkExpiry.message}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[12px] font-semibold text-signal-inkSoft mb-1">
                Wilayah Samsat
              </label>
              <ScrollableSelect
                ariaLabel="Wilayah Samsat"
                value={watch("samsatRegion") || SAMSAT_REGIONS[0]}
                options={SAMSAT_REGIONS}
                onChange={(val) => setValue("samsatRegion", val, { shouldValidate: true })}
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-signal-inkSoft mb-1">
                No. BPKB (Opsional)
              </label>
              <input
                type="text"
                placeholder="Q-1234567"
                {...register("bpkbNumber")}
                className="h-11 w-full rounded-input border border-signal-line px-3 font-mono uppercase text-[13px] focus:border-signal-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <Button
            type="button"
            variant="gold"
            size="sm"
            fullWidth
            loading={savingVehicle}
            onClick={() => void handleSaveVehicleOnly()}
            data-testid="save-vehicle-btn"
          >
            <Save className="h-4 w-4 inline mr-1.5" />
            Simpan Data Kendaraan &amp; STNK
          </Button>
        </Card>

        {/* 3. ALAMAT PENGIRIMAN TBPKP */}
        <Card className="space-y-3">
          <div className="flex items-center justify-between border-b border-signal-line pb-2">
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-signal-blue-700" />
              <h2 className="text-[15px] font-bold text-signal-ink">3. Pengiriman TBPKP Fisik</h2>
            </div>
            <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-signal-blue-700 cursor-pointer">
              <input
                type="checkbox"
                checked={sameAsHome}
                onChange={(e) => setSameAsHome(e.target.checked)}
                className="rounded border-signal-line"
              />
              Sama dgn domisili
            </label>
          </div>

          <div>
            <label className="block text-[12px] font-semibold text-signal-inkSoft mb-1">
              Alamat Tujuan Pengiriman TBPKP
            </label>
            <textarea
              rows={2}
              placeholder="Alamat lengkap pengiriman dokumen TBPKP..."
              {...register("shippingAddress")}
              className="w-full rounded-input border border-signal-line p-3 text-[13px] focus:border-signal-blue-500 focus:outline-none"
            />
            {errors.shippingAddress && (
              <p className="mt-1 text-[11px] text-signal-danger-600">
                ⚠️ {errors.shippingAddress.message}
              </p>
            )}
          </div>

          <div>
            <label className="block text-[12px] font-semibold text-signal-inkSoft mb-1">
              Catatan untuk Kurir (Opsional)
            </label>
            <input
              type="text"
              placeholder="Patokan rumah, pagar hitam, titip ke satpam, dll."
              {...register("courierNote")}
              className="h-11 w-full rounded-input border border-signal-line px-3 text-[13px] focus:border-signal-blue-500 focus:outline-none"
            />
          </div>

          <DeliveryOptionCard
            selected={deliveryOption}
            onSelect={setDeliveryOption}
            disabled={submitting}
          />
        </Card>

        {/* 4. PERNYATAAN & TANDA TANGAN DIGITAL (DS) */}
        <Card className="space-y-3 border-signal-gold-500 bg-signal-blue-50/40">
          <div className="flex items-center gap-2 border-b border-signal-line pb-2">
            <FileSignature className="h-4 w-4 text-signal-blue-700" />
            <h2 className="text-[15px] font-bold text-signal-ink">
              4. Pernyataan &amp; Pengesahan Digital (DS)
            </h2>
          </div>

          <p className="text-[12px] text-signal-inkSoft leading-relaxed">
            Dengan ini saya menyatakan bahwa seluruh data diri, nomor rangka, data STNK, serta
            alamat pengiriman TBPKP adalah benar dan kendaraan tidak dalam status blokir/sita.
          </p>

          <div>
            <label className="block text-[12px] font-semibold text-signal-inkSoft mb-1">
              Nama Penandatangan Digital (DS)
            </label>
            <input
              type="text"
              placeholder="Ketik nama lengkap Anda sebagai tanda tangan digital"
              {...register("signerName")}
              className="h-11 w-full rounded-input border border-signal-line bg-white px-3 text-[14px] font-semibold focus:border-signal-blue-500 focus:outline-none"
            />
            {errors.signerName && (
              <p className="mt-1 text-[11px] text-signal-danger-600">
                ⚠️ {errors.signerName.message}
              </p>
            )}
          </div>

          <label className="flex items-start gap-2.5 rounded-xl bg-white p-3 border border-signal-line cursor-pointer">
            <input
              type="checkbox"
              {...register("agreedStatement")}
              className="mt-0.5 h-4 w-4 rounded border-signal-line text-signal-blue-700"
            />
            <span className="text-[12px] font-medium text-signal-ink">
              Saya menyetujui Pernyataan Digital (DS) dan siap melanjutkan ke verifikasi Petugas
              Samsat sebelum pembayaran.
            </span>
          </label>
          {errors.agreedStatement && (
            <p className="text-[11px] text-signal-danger-600">
              ⚠️ {errors.agreedStatement.message}
            </p>
          )}
        </Card>

        <Button type="submit" fullWidth loading={submitting}>
          <Send className="h-4 w-4 inline mr-2" aria-hidden="true" />
          {editTarget ? "KIRIM PERBAIKAN DS KE ADMIN" : "KIRIM PENGAJUAN DS KE ADMIN"}
        </Button>
      </form>

      {vehicles.length > 0 && (
        <Card className="space-y-2.5">
          <div className="flex items-center gap-2">
            <CarFront className="h-4 w-4 text-signal-blue-700" />
            <h3 className="text-[15px] font-bold text-signal-ink">
              Kendaraan Tersimpan ({vehicles.length})
            </h3>
          </div>
          <div className="space-y-2">
            {vehicles.map((v) => (
              <div
                key={v.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-signal-line p-2.5 text-[12px]"
              >
                <div>
                  <p className="font-mono font-bold text-signal-ink">{v.plate}</p>
                  <p className="text-signal-inkSoft">
                    {v.brand} ({v.year}) • Rangka: ...{v.chassisLast5}
                  </p>
                </div>
                <StatusBadge
                  variant={
                    v.verificationStatus === "TERVERIFIKASI"
                      ? "SAH"
                      : v.verificationStatus === "PERLU_REVISI"
                      ? "PERLU_REVISI"
                      : "VERIFIKASI_ADMIN"
                  }
                  customLabel={v.verificationStatus.replace(/_/g, " ")}
                />
              </div>
            ))}
          </div>
        </Card>
      )}

      {transactions.length > 0 && (
        <Card className="space-y-2.5">
          <div className="flex items-center gap-2">
            <ClipboardCheck className="h-4 w-4 text-signal-blue-700" />
            <h3 className="text-[15px] font-bold text-signal-ink">
              Daftar Pengajuan DS ({transactions.length})
            </h3>
          </div>
          <div className="space-y-2">
            {transactions.map((tx) => (
              <div
                key={tx.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-signal-line p-2.5 text-[12px]"
              >
                <div>
                  <p className="font-mono font-bold text-signal-ink">{tx.plate}</p>
                  <p className="text-signal-inkSoft">{tx.vehicleBrand}</p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge
                    variant={
                      tx.submissionStatus === "PERLU_REVISI"
                        ? "PERLU_REVISI"
                        : tx.submissionStatus === "MENUNGGU_VERIFIKASI_ADMIN"
                        ? "VERIFIKASI_ADMIN"
                        : tx.payment.status === "LUNAS"
                        ? "LUNAS"
                        : "SIAP_BAYAR"
                    }
                  />
                  {tx.payment.status === "LUNAS" && (
                    <CheckCircle2 className="h-4 w-4 text-signal-success-600" />
                  )}
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}

export default function PengajuanPage() {
  return (
    <AuthGuard>
      <Suspense fallback={<div className="skeleton h-64 w-full rounded-card" />}>
        <PengajuanContent />
      </Suspense>
    </AuthGuard>
  );
}
