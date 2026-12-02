# SIGNAL+ — Dokumen Lengkap untuk Antigravity (PRD + SETUP + STYLE)
## Satu File, Langsung Bangun — Next.js + Firebase + Midtrans Sandbox (DANA) + PWA + Capacitor

> **Cara pakai di Antigravity — PALING GAMPANG:**
> 1. Buat project baru di Antigravity (Next.js)
> 2. Upload / paste file ini saja — `SIGNAL_Plus_Lengkap_Antigravity.md`
> 3. Paste prompt di bawah ini sebagai pesan pertama:
>
> ```
> Bangun SIGNAL+ sesuai dokumen lengkap ini (PRD + SETUP + STYLE).
> Ikuti PRD untuk fitur, SETUP untuk struktur folder + .env, STYLE untuk warna/font/komponen 100%.
> Jangan buat 2 app. Semua fitur dalam satu app: Beranda, Bayar, e-TBPKP, Lacak, Riset.
> Stack: Next.js 14 + TypeScript + Tailwind + Firebase (Firestore + Auth + Functions) + Midtrans Sandbox (DANA, GoPay, OVO, ShopeePay, QRIS, BRIVA) + PWA + Capacitor.
> Wajib: Webhook + Idempotency, Firestore realtime onSnapshot, QR JWT e-TBPKP, Firestore Rules per-UID, verifikasi signature webhook, Mode Riset 5 skenario + Reset.
> Mulai dari Milestone 1, lalu lanjutkan sampai Milestone 6. Setelah tiap milestone, tampilkan apa yang sudah jalan dan cara test-nya.
> Jangan simpan secret di frontend. Sediakan .env.example.
> ```
>
> **Jangan ubah:** nama file, nama env, warna `#0B3D91` + emas `#C9A227`, font Inter + JetBrains Mono, radius card 16px, tombol 52px.

---

## Daftar Isi

- **BAGIAN A — PRD:** Apa yang dibangun, kenapa, fitur, API, Mode Riset 5 skenario, Acceptance Criteria, Milestones
- **BAGIAN B — SETUP:** File `.env.example` lengkap + struktur folder Next.js persis + `package.json` + `firestore.rules` + PWA + Capacitor + cara jalanin + akun test DANA
- **BAGIAN C — STYLE:** Design tokens, warna, tipografi, layout frame HP 430px, spesifikasi tiap komponen, `tailwind.config.ts` + `globals.css` + copywriting Bahasa Indonesia

**Prototype ini adalah simulasi edukasi untuk tugas IT Governance, bukan aplikasi resmi pemerintah.**

---



---

# BAGIAN A — PRD

# PRD — SIGNAL+ (Samsat Digital Nasional Plus)
## Prototype Perbaikan Aplikasi SIGNAL Menuju E-Governance

> **Dokumen ini adalah PRD lengkap untuk dibangun di Antigravity (Google Antigravity Agent).**
> Copy-paste seluruh file ini sebagai prompt / konteks ke Antigravity, lalu minta agent membangun dari PRD ini.
> **Satu prototype inti saja.** Jangan buat 2 app. Semua fitur (Bayar, e-TBPKP, Lacak, Riset) dalam satu app.
> **Bahasa UI: Bahasa Indonesia penuh.**

---

## 1. Ringkasan Eksekutif

### 1.1 Masalah
Aplikasi SIGNAL (Samsat Digital Nasional) sudah digital, tapi belum tuntas:
1. Sudah bayar, status tidak berubah / jadi kadaluarsa. Akun resmi mengakui update bisa sampai **2x24 jam**.
2. TBPKP fisik telat berminggu-minggu. Standar 1-3 hari kerja, realita di Threads: hampir 1 bulan belum dikirim, status mentok di “Sedang diproses di Samsat setempat” / “pra collecting”.
3. Tidak ada bukti sah saat fisik belum tiba.
4. Pilihan kirim hanya Reguler.
5. Metode bayar terbatas, belum ada E-Wallet yang dipakai warga sehari-hari.

### 1.2 Solusi — SIGNAL+
| Masalah | Solusi SIGNAL+ | Indikator |
|---|---|---|
| Status 2x24 jam | Webhook + Idempotency | Lunas <3 detik, 0 double charge |
| Kode bayar 2 jam hangus | Grace period + retry + notif countdown | Abandonment turun |
| TBPKP lama, pra collecting | Tracking realtime + SLA handover | Handover <24 jam, event <15 menit |
| Tanpa bukti sementara | e-TBPKP Sementara ber-QR, 14 hari | 100% lunas punya bukti sementara |
| Hanya Reguler | 4 pilihan kirim | Warga pilih sesuai urgensi |
| Hanya bank | QRIS + BRIVA + GoPay, DANA, OVO, ShopeePay | Success rate naik, bayar <2 menit |

### 1.3 Prinsip E-Governance
- **Otomatis:** Dari manual jadi otomatis (webhook, bukan rekap manual).
- **Simpel:** Dari ribet jadi simpel (satu halaman bayar, satu QR, satu timeline).
- **Satu Tujuan:** Dari acak jadi satu tujuan (satu ID transaksi untuk bayar, bukti, kirim).
- **Transparan & Akuntabel:** Semua event tercatat, SLA terukur, bisa diaudit.

### 1.4 Target Pengguna
- **Warga / Wajib Pajak:** Bayar PKB + SWDKLLJ, pengesahan STNK tahunan, lacak TBPKP.
- **Petugas Samsat (Admin):** Lihat antrean, SLA handover, verifikasi e-TBPKP.
- **Dosen / Penilai (Mode Riset):** Jalankan 5 skenario simulasi, reset, dan ukur KPI.
- **CS:** Lihat ID transaksi yang sama dengan warga.

---

## 2. Tujuan & Ruang Lingkup

### 2.1 Tujuan Produk
1. Status pembayaran berubah otomatis <3 detik setelah bayar sukses.
2. Tidak ada double charge dalam kondisi retry / klik 2x / webhook duplikat.
3. Warga selalu punya bukti sah (e-TBPKP Sementara) sambil menunggu fisik.
4. Warga tahu posisi dokumennya setiap saat.
5. Warga bisa pilih metode bayar dan kurir sesuai kebutuhan.

### 2.2 In Scope (Wajib Dibangun di Antigravity)
- Auth warga (Firebase Auth).
- Dashboard kendaraan + tagihan.
- Halaman Bayar: QRIS + BRIVA + GoPay + DANA + OVO + ShopeePay.
- Webhook Receiver + Idempotency.
- e-TBPKP Sementara ber-QR + Mode Petugas + Simulasi Scan.
- Tracking Realtime (Firestore realtime listener + timeline).
- Pilihan kurir 4 opsi + perhitungan total otomatis.
- Mode Riset: 5 skenario + Reset Simulasi + Metrik + Webhook Log + Checklist + Catatan Observasi.
- Admin mini: verifikasi QR + SLA dashboard.
- Simulasi Android: frame HP + PWA installable + Capacitor ready.

### 2.3 Out of Scope (Jangan Dibangun di Prototype Ini)
- Pembayaran PKB 5 tahunan / ganti plat / balik nama (hanya pengesahan tahunan).
- Integrasi nyata ke database Korlantas / Bapenda produksi (pakai Firestore mock yang strukturnya sama).
- Pengiriman uang asli dalam jumlah besar (pakai Sandbox).
- Fitur chat CS manusia (cukup ticketing mock terhubung ID transaksi).

---

## 3. Tech Stack yang Wajib Dipakai di Antigravity

> **Alasan pilih stack ini:** Gratis untuk tugas, realtime bawaan, aman, dan bisa jadi APK Android tanpa rewrite.

### 3.1 Stack Utama
```text
Framework     : Next.js 14+ (App Router) + React + TypeScript
Styling       : Tailwind CSS + shadcn/ui
State         : React Query / Zustand (pilih salah satu, konsisten)
Form          : React Hook Form + Zod
Bahasa        : TypeScript strict, no any
Lint/Format   : ESLint + Prettier
Testing       : Vitest + Playwright (smoke test 5 skenario)
```

### 3.2 Backend & Database Online (Gratis)
```text
Database      : Firebase Firestore (online, realtime)
Auth          : Firebase Auth (Email + Google + Phone OTP)
Storage       : Firebase Storage (untuk bukti / avatar, optional)
Serverless    : Firebase Cloud Functions Gen 2 (Node.js 20)
Realtime      : Firestore onSnapshot + Firebase Cloud Messaging (FCM)
Hosting       : Firebase Hosting / Vercel (pilih satu)
Analytics     : Firebase Analytics (opsional)
```

**Kenapa Firebase, bukan Supabase / MySQL biasa?**
- Realtime bawaan: `onSnapshot` langsung update status di HP tanpa refresh — ini inti demo webhook.
- Auth + Rules + Functions dalam satu ekosistem, cocok untuk tugas IT Governance (audit + keamanan).
- Free tier cukup untuk demo kelas.

### 3.3 Simulasi Android
```text
Opsi 1 (Wajib) : PWA — manifest + service worker, installable di Android, tampil seperti app native.
Opsi 2 (Wajib) : Frame HP di web + mode Mobile View (375px) agar demo di laptop tetap terlihat seperti HP.
Opsi 3 (Nilai Plus) : Capacitor 6 — bungkus Next.js build menjadi APK Android.
  - npx cap init, cap add android, cap sync
  - Jangan ubah logika, hanya wrapper.
Opsi 4 (Opsional) : Android Emulator (Android Studio) untuk screenshot demo.
```

**Acceptance:** Buka di HP Android via link hosting, bisa Add to Home Screen, dan tampil fullscreen seperti app native.

### 3.4 Payment — Realtime, Gratis, Contoh DANA

> **Penting:** Tidak ada API DANA publik gratis yang bisa langsung debit uang asli tanpa kemitraan. Untuk tugas ini, pakai jalur resmi yang GRATIS dan mendukung DANA sebagai metode:

**Pilihan Utama (Rekomendasi untuk Antigravity): Midtrans Sandbox — GRATIS**
- Midtrans Sandbox mendukung: **QRIS, GoPay, DANA, OVO, ShopeePay, BRIVA / Virtual Account**.
- Satu integrasi, semua metode jalan. Ini yang dipakai untuk demo “DANA realtime”.
- Flow: Frontend panggil Cloud Function `createTransaction` -> Midtrans Snap Token -> Snap.js popup / redirect -> User pilih DANA di Sandbox -> Midtrans kirim webhook ke Cloud Function kita.
- Webhook Midtrans diverifikasi signature, lalu kita update Firestore.

**Pilihan Cadangan:**
- Xendit Sandbox (juga dukung DANA / OVO / QRIS, webhook serupa).
- Jika tidak ada API key: pakai **Mock Payment Gateway** yang strukturnya 100% sama dengan Midtrans (endpoint, payload, signature, webhook), dengan toggle `PAYMENT_MODE=mock | midtrans`. Jangan hardcode mock di logika bisnis.

**Konfigurasi (Env):**
```env
NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
NEXT_PUBLIC_FIREBASE_PROJECT_ID=
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
NEXT_PUBLIC_FIREBASE_APP_ID=
FIREBASE_SERVICE_ACCOUNT_JSON= # hanya di Cloud Functions, jangan expose ke client

MIDTRANS_SERVER_KEY= # Sandbox, server only
MIDTRANS_CLIENT_KEY= # public
MIDTRANS_IS_PRODUCTION=false
PAYMENT_MODE=midtrans # atau mock
WEBHOOK_SECRET_MIDTRANS=
APP_BASE_URL=https://signal-plus-demo.web.app
```

**Contoh Pembayaran DANA Realtime (yang harus didemo):**
1. Warga pilih DANA di halaman Bayar.
2. App panggil `createTransaction` -> dapat Snap Token.
3. Warga klik Bayar DANA -> Snap terbuka -> pilih DANA Sandbox -> bayar (pakai nomor test Midtrans).
4. Midtrans kirim `POST /api/webhook/midtrans` dalam <5 detik.
5. Cloud Function verifikasi signature -> cek Idempotency Key -> update Firestore `transactions/{id}` -> `status: LUNAS`.
6. HP warga via `onSnapshot` langsung berubah jadi LUNAS tanpa refresh + e-TBPKP terbit + notif FCM.

---

## 4. Keamanan (Wajib — IT Governance)

### 4.1 Prinsip
- **Jangan pernah simpan Server Key / Service Account di frontend.**
- Semua pembuatan transaksi dan verifikasi webhook hanya di Cloud Functions.
- Semua tulis ke Firestore lewat Cloud Functions atau Firestore Rules yang ketat.

### 4.2 Checklist Keamanan Antigravity Harus Implementasikan
- [ ] Firebase Auth: Email + Google, session via Firebase ID Token, refresh otomatis.
- [ ] Firestore Rules: user hanya bisa baca/tulis data miliknya (`request.auth.uid == resource.data.ownerUid`), admin via Custom Claims `role: admin | samsat | cs`.
- [ ] Validasi Zod di semua endpoint (client + server).
- [ ] Webhook signature verification (Midtrans `signature_key` = SHA512(order_id + status_code + gross_amount + serverKey)). Jika signature tidak cocok -> tolak 401, jangan update status.
- [ ] Idempotency: `idempotencyKey` unique di Firestore, transaksi kedua dengan key sama ditolak dengan `409 DUPLICATE`, tidak double charge.
- [ ] Rate limiting di Cloud Functions (misal 30 req/menit per UID untuk createTransaction).
- [ ] Audit Log: setiap perubahan status simpan `statusHistory[]` dengan `changedBy`, `changedAt`, `source: webhook | admin | system`.
- [ ] QR e-TBPKP: QR berisi token JWT singkat (signed, exp 14 hari), bukan data mentah. Endpoint `/api/verify/[token]` verifikasi signature + masa berlaku + status LUNAS.
- [ ] PII: NIK / plat disensor di UI (misal B 62** VUJ), jangan log NIK penuh.
- [ ] HTTPS only, security headers di `next.config.js` (CSP, HSTS, X-Frame-Options).
- [ ] Env tidak di-commit. Sediakan `.env.example` tanpa nilai asli.

### 4.3 Ancaman & Mitigasi
| Ancaman | Mitigasi |
|---|---|
| Webhook palsu | Verifikasi signature + cek `order_id` ada di Firestore |
| Double charge | Idempotency Key + Firestore transaction |
| QR dipalsukan | JWT signed + verifikasi server, bukan gambar statis |
| User intip data orang | Firestore Rules per-UID + Custom Claims |
| Replay attack | `timestamp` + `nonce` di webhook, tolak jika >5 menit |

---

## 5. Model Data (Firestore)

### 5.1 Collections

```typescript
// users/{uid}
{
  uid: string,
  name: string,
  email: string,
  phone: string,
  nikMasked: string, // misal 3171****1234
  role: "warga" | "admin" | "samsat" | "cs",
  createdAt: Timestamp,
  updatedAt: Timestamp
}

// vehicles/{vehicleId}
{
  ownerUid: string,
  plate: string, // B 6286 VUJ
  brand: string, // Honda Beat 2022
  stnkExpiry: Timestamp,
  createdAt: Timestamp
}

// transactions/{transactionId} — SATU ID UNTUK SEMUA
{
  id: string, // 2026080421082318
  ownerUid: string,
  vehicleId: string,
  plate: string,
  bill: { pkb: 121000, opsen: 80000, swdkllj: 35000, shippingCost: 22500, total: 258500 },
  payment: {
    method: "QRIS" | "BRIVA" | "GOPAY" | "DANA" | "OVO" | "SHOPEEPAY",
    provider: "midtrans" | "mock",
    orderId: string, // sama dengan transactionId
    snapToken?: string,
    idempotencyKey: string, // PAY-20260804-XXX
    status: "PENDING" | "LUNAS" | "EXPIRED" | "FAILED",
    paidAt?: Timestamp,
    webhookReceivedAt?: Timestamp
  },
  delivery: {
    option: "AMBIL_SAMSAT" | "SKH" | "EXPRESS" | "SAME_DAY",
    courier: "Pos Indonesia",
    resi: string, // B6286VUJ0263698895
    address: string,
    status: "DIPROSES" | "DICETAK" | "DISERAHKAN_KURIR" | "DALAM_PERJALANAN" | "TIBA",
    estimatedArrival: Timestamp,
    handoverAt?: Timestamp
  },
  eTbpkp: {
    number: string,
    qrToken: string, // JWT
    issuedAt: Timestamp,
    expiresAt: Timestamp, // +14 hari
    isActive: boolean
  },
  statusHistory: Array<{ status: string, at: Timestamp, source: string }>,
  createdAt: Timestamp,
  updatedAt: Timestamp
}

// webhookLogs/{logId}
{
  transactionId: string,
  provider: string,
  event: string,
  signatureValid: boolean,
  isDuplicate: boolean,
  payload: object, // jangan simpan nomor kartu / data sensitif
  receivedAt: Timestamp
}

// observations/{obsId} — untuk Mode Riset
{
  ownerUid: string,
  scenario: string,
  paymentMethod: string,
  courier: string,
  timeToLunasSec: number,
  duplicateRejected: number,
  notes: string,
  createdAt: Timestamp
}
```

### 5.2 Aturan Penting
- `transactions.id` = `orderId` Midtrans. Satu ID, satu sumber kebenaran.
- Semua update status pembayaran HANYA via webhook / Cloud Function, bukan dari client langsung.
- `statusHistory` tidak boleh dihapus (audit).

---

## 6. Fitur Fungsional — Spesifikasi Detail

### 6.1 Auth & Profil
- **F-01** Daftar / Login via Email + Google (Firebase Auth).
- **F-02** Profil warga: nama, HP, NIK tersensor, daftar kendaraan.
- **F-03** Logout + proteksi route (middleware Next.js cek session).

### 6.2 Beranda
- **F-04** Kartu kendaraan: plat, masa berlaku STNK, status badge besar: `MENUNGGU PEMBAYARAN` (kuning) / `LUNAS` (hijau) / `DALAM PENGIRIMAN` (biru).
- **F-05** Progress 4 langkah: 1 Daftar Pengesahan -> 2 Bayar -> 3 e-TBPKP Terbit -> 4 TBPKP Fisik Dikirim.
- **F-06** Banner: “Dulu: status 2x24 jam & pra collecting terus. Sekarang: Webhook realtime <3 detik.”
- **F-07** Tombol: Bayar Sekarang, Lihat e-TBPKP Sementara, Mode Riset.

### 6.3 Halaman Bayar
- **F-08** Pilih metode: QRIS, BRIVA, GoPay, DANA, OVO, ShopeePay (grid, dengan logo / ikon).
  - QRIS: tampilkan QR bayar + nominal + countdown.
  - BRIVA: tampilkan nomor VA + cara bayar.
  - E-Wallet: tampilkan saldo simulasi (Sandbox) + tombol Bayar via DANA dll.
- **F-09** Pilih pengiriman (radio card, total berubah otomatis):
  - Ambil di Samsat — Gratis — Hari ini
  - Pos SKH / Kilat Khusus — Rp 22.500 — 2-3 hari
  - Pos Express — Rp 29.500 — 1-2 hari
  - Same Day / Instant — Rp 45.000 — 3-6 jam (BARU)
- **F-10** Ringkasan tagihan: PKB + Opsen + SWDKLLJ + Ongkir = Total. Total berubah saat ganti kurir.
- **F-11** Tombol BAYAR. Saat klik:
  - Panggil Cloud Function `createTransaction` -> dapat Snap Token (atau mock).
  - Tampilkan loading “Mengirim ke Payment Gateway…”
  - Setelah webhook sukses, status otomatis jadi LUNAS tanpa refresh (Firestore `onSnapshot`).
  - Tampilkan toast: “Status diperbarui via Webhook — tidak perlu tunggu 2x24 jam.”
- **F-12** Jika tombol Bayar ditekan 2x / webhook duplikat: tampilkan “DUPLIKAT DITOLAK — Idempotency Key sudah diproses, tidak ada double charge.”

### 6.4 e-TBPKP Sementara
- **F-13** Terbit otomatis setelah LUNAS.
- **F-14** Kartu e-TBPKP: QR besar (dari `qrToken` JWT), nomor e-TBPKP, nama, plat, masa berlaku 14 hari + countdown “Berlaku sampai … — 13 hari lagi”, status “SAH UNTUK RAZIA & URUSAN MENDADAK”.
- **F-15** Tombol: Tunjukkan ke Petugas (fullscreen QR), Unduh PDF (simulasi, generate PDF client), Salin Nomor.
- **F-16** Mode Petugas: fullscreen QR + tombol Simulasi Scan Petugas -> hasil: `VERIFIKASI BERHASIL: LUNAS, Berlaku 14 hari` atau `GAGAL: QR tidak valid / kadaluarsa`.
- **F-17** Jika fisik tiba, e-TBPKP Sementara otomatis nonaktif.

### 6.5 Lacak Pengiriman Realtime
- **F-18** Timeline vertikal: Diproses di Samsat -> Dicetak & Dikemas -> Diserahkan ke Kurir -> Dalam Perjalanan -> Tiba di Rumah.
- **F-19** Peta mini: garis rute Samsat -> Rumah, pin bergerak saat simulasi.
- **F-20** Info kurir: Pos Indonesia, No Resi, Estimasi tiba, “Terakhir update: baru saja (Realtime via Firestore)”.
- **F-21** Tombol: Simulasikan Pergerakan Kurir (menggerakkan progress + tambah event), Ganti Opsi Pengiriman.
- **F-22** Jika handover telat: tampilkan peringatan “Handover Samsat >24 jam — SLA dilanggar” (untuk demo Skenario 4).

### 6.6 Admin / Verifikasi (Mini)
- **F-23** Halaman `/verify/[token]`: scan QR -> verifikasi JWT + status + masa berlaku.
- **F-24** Dashboard SLA: rata-rata Time-to-Lunas, rata-rata waktu kirim, jumlah duplikat ditolak, jumlah komplain per status.
- **F-25** Hanya role `admin | samsat | cs` bisa akses (Custom Claims + Firestore Rules).

### 6.7 Mode Riset — Wajib Ada di Prototype Inti
> **Ini pembeda utama untuk tugas. Jangan buat app kedua. Mode Riset adalah panel + tab di dalam app inti.**

- **F-26** Tombol MODE RISET / ULANG SIMULASI di header Beranda + tab RISET di bottom nav.
- **F-27** Panel Mode Riset (bisa buka/tutup):
  - 5 tombol skenario (lihat Bab 7).
  - Tombol RESET SIMULASI besar.
  - Dashboard Metrik Riset live.
  - Webhook Log dengan filter.
  - Checklist Observasi + progress %.
  - Panduan 3 langkah.
- **F-28** RESET SIMULASI: kembalikan Firestore doc transaksi demo ke `PENDING`, tracking ke 0, log kosong, metrik ke 0. Harus bisa diulang berkali-kali di depan dosen.
- **F-29** Halaman RISET: panduan, tabel 5 skenario, form Catatan Observasi (simpan ke `observations`).

---

## 7. Mode Riset — 5 Skenario yang Harus Bisa Didemo

| Skenario | Cara Jalankan di App | Perilaku yang Harus Terjadi | Metrik yang Dicatat |
|---|---|---|---|
| **1. Sukses Normal** | Pilih QRIS -> Bayar | Webhook SUKSES, LUNAS <3 detik, e-TBPKP terbit | Time-to-Lunas |
| **2. Double Payment** | Tekan BAYAR 2x cepat | Log 1 SUKSES, Log 2 DUPLIKAT DITOLAK | Duplikat Ditolak +1 |
| **3. Webhook Gagal / Retry** | Bayar, webhook pertama gagal | Log RETRY 1 GAGAL -> RETRY 2 SUKSES, status tetap konsisten | Retry count |
| **4. Kurir Lambat** | Setelah lunas, simulasi handover telat 48 jam | Tracking stuck di Diproses, e-TBPKP tetap AKTIF, peringatan SLA | Handover delay |
| **5. Urusan Mendadak** | Buka e-TBPKP -> Mode Petugas -> Scan | VERIFIKASI BERHASIL: LUNAS, Berlaku 14 hari | Verifikasi sukses |

**Flow demo 3 menit di depan dosen:**
1. Buka app -> Klik MODE RISET -> Skenario 1 -> Bayar QRIS -> LUNAS.
2. RESET -> Skenario 2 -> Bayar 2x -> DUPLIKAT DITOLAK.
3. RESET -> Skenario 5 -> e-TBPKP -> Mode Petugas -> Scan -> VERIFIKASI BERHASIL.

---

## 8. API & Cloud Functions (Kontrak)

### 8.1 Cloud Functions (Node.js, Firebase Functions Gen 2)

```typescript
POST /api/createTransaction
Auth: Firebase ID Token (header Authorization: Bearer <token>)
Body: { transactionId, paymentMethod, deliveryOption }
Res: { snapToken, orderId, idempotencyKey }
Logic: Validasi Zod -> Hitung total dari server (jangan percaya total dari client) -> Buat / update Firestore transaction PENDING -> Panggil Midtrans Snap -> Simpan snapToken.

POST /api/webhook/midtrans
Auth: Signature Midtrans (bukan Firebase Auth)
Body: Midtrans notification { order_id, transaction_status, gross_amount, signature_key }
Logic: Verifikasi signature -> Cek Idempotency Key di Firestore (transaction) -> Jika duplikat, log + return 200 DUPLICATE -> Jika baru, dalam Firestore Transaction: update status LUNAS + paidAt + terbitkan e-TBPKP (JWT) + tambah statusHistory + tulis webhookLogs -> Return 200 OK.

POST /api/verify-tbpkp
Body: { qrToken }
Res: { valid: true/false, plate, status, expiresAt, reason? }
Logic: Verifikasi JWT signature + exp + cek Firestore e-TBPKP isActive.

POST /api/simulate-courier
Auth: Firebase ID Token (role warga, hanya untuk doc miliknya, Mode Riset)
Body: { transactionId, step }
Logic: Tambah event tracking + update delivery.status + updatedAt.

POST /api/reset-simulation
Auth: Firebase ID Token
Body: { transactionId }
Logic: Reset transaction demo ke PENDING, hapus e-TBPKP, reset delivery, tambah log RESET.
```

### 8.2 Firestore Realtime (Frontend)
- `onSnapshot(doc(db, "transactions", id))` untuk status bayar + tracking + e-TBPKP.
- Jangan polling manual. Realtime adalah inti demo.

### 8.3 Contoh Payload Webhook (Midtrans Sandbox)
```json
{
  "order_id": "2026080421082318",
  "transaction_status": "settlement",
  "payment_type": "dana",
  "gross_amount": "258500",
  "signature_key": "SHA512(order_id + status_code + gross_amount + serverKey)"
}
```

---

## 9. UI / UX — Spesifikasi

### 9.1 Layout
- **Mobile-first:** Max width 430px di desktop, frame HP di tengah, fullscreen di HP.
- **Bottom Nav:** Beranda, Bayar, e-TBPKP, Lacak, Riset.
- **Header:** Logo SIGNAL+ + notifikasi + tombol MODE RISET.
- **Warna:** Primary `#0B3D91` (biru Samsat), Accent emas `#C9A227`, Success `#16A34A`, Warning `#EAB308`, Danger `#DC2626`, Background `#F1F5F9`.
- **Card:** Rounded 16px, shadow lembut, tombol besar min 48px.
- **Bahasa:** Indonesia penuh. Tidak ada teks Inggris di UI utama, kecuali istilah teknis di Webhook Log.

### 9.2 Komponen Wajib
- `VehicleCard`, `BillSummary`, `PaymentMethodGrid`, `DeliveryOptionCard`, `PayButton`, `WebhookLogPanel`, `EtbpkpCard`, `QrDisplay`, `OfficerMode`, `TrackingTimeline`, `MiniMap`, `ResearchPanel`, `MetricDashboard`, `ObservationForm`, `VerifyResult`.

### 9.3 Aksesibilitas
- Kontras minimal AA, tombol bisa diakses keyboard, label untuk semua input, `aria-label` untuk QR dan tombol penting.
- Loading state + empty state + error state untuk semua halaman (jangan halaman putih).

---

## 10. Non-Functional Requirements

| Aspek | Target |
|---|---|
| Performa | LCP <2.5 detik, status update via realtime <3 detik setelah webhook |
| Realtime | Firestore `onSnapshot` <1 detik setelah update server |
| Keamanan | Lihat Bab 4, semua checklist wajib lolos |
| Ketersediaan | Hosting + Firebase, uptime target demo 99% |
| Skalabilitas | Firestore + Cloud Functions auto-scale, tanpa server manual |
| Observability | Semua webhook + status change tercatat di `webhookLogs` + `statusHistory` |
| Kompatibilitas | Chrome / Edge / Safari mobile, Android 10+, PWA installable |

---

## 11. User Stories (Untuk Antigravity)

- Sebagai warga, saya mau bayar via DANA dan status langsung jadi LUNAS, supaya saya tidak takut sudah bayar tapi dianggap belum bayar.
- Sebagai warga, saya mau tekan Bayar 2x tidak sengaja tapi tidak double charge, supaya saya percaya bayar online.
- Sebagai warga, saya mau punya e-TBPKP Sementara ber-QR saat fisik belum tiba, supaya saya bisa lewat razia / urusan mendadak.
- Sebagai warga, saya mau tahu dokumen saya di mana, supaya saya tidak menebak-nebak.
- Sebagai warga, saya mau pilih kurir sesuai urgensi (hemat / cepat / hari ini).
- Sebagai petugas, saya mau scan QR dan langsung tahu apakah bukti itu sah.
- Sebagai peneliti, saya mau ulang simulasi 5 skenario dan catat metriknya, supaya riset bisa diulang.

---

## 12. Acceptance Criteria (Definition of Done)

Antigravity dianggap selesai jika semua ini lolos:

- [ ] Login Firebase jalan, route terproteksi.
- [ ] Bayar via DANA Sandbox (Midtrans) -> webhook -> status LUNAS <5 detik di HP tanpa refresh.
- [ ] Bayar 2x -> duplikat ditolak, tidak ada double charge, metrik Duplikat +1.
- [ ] Webhook palsu (signature salah) ditolak 401, status tidak berubah.
- [ ] e-TBPKP terbit otomatis setelah LUNAS, QR bisa diverifikasi di `/verify/[token]`, kadaluarsa setelah 14 hari.
- [ ] Tracking: 5 tahap, simulasi kurir menggerakkan progress, realtime.
- [ ] Ganti kurir mengubah total otomatis.
- [ ] Mode Riset: 5 skenario jalan, Reset mengembalikan ke awal, metrik + log + checklist jalan.
- [ ] PWA installable di Android, tampil fullscreen.
- [ ] Firestore Rules: user tidak bisa baca data orang lain (uji dengan 2 akun).
- [ ] `.env.example` ada, tidak ada secret di repo.
- [ ] README cara jalanin: `npm install`, `npm run dev`, `firebase emulators:start`, `npm run cap:android`.

---

## 13. Rencana Pengerjaan untuk Antigravity (Milestones)

### Milestone 1 — Pondasi (Hari 1)
- Init Next.js + TS + Tailwind + shadcn, Firebase config, Auth, layout HP + bottom nav, `.env.example`, README.

### Milestone 2 — Bayar + Webhook + Idempotency (Hari 2)
- Firestore schema + Rules + Cloud Functions `createTransaction` + `webhook/midtrans` + Idempotency + Webhook Log + halaman Bayar (QRIS/BRIVA/E-Wallet).

### Milestone 3 — e-TBPKP + Verifikasi (Hari 3)
- JWT QR, `verify`, Mode Petugas, Unduh PDF, countdown 14 hari.

### Milestone 4 — Tracking + Kurir (Hari 4)
- Timeline + MiniMap + `simulate-courier` + 4 opsi kurir + total otomatis.

### Milestone 5 — Mode Riset + Admin + PWA + Capacitor (Hari 5)
- ResearchPanel + 5 skenario + Reset + Metrik + Checklist + Observations + Admin SLA + PWA manifest + Capacitor.

### Milestone 6 — Testing & Polish (Hari 6)
- Vitest + Playwright smoke test 5 skenario, uji 2 akun, uji webhook palsu, audit keamanan, perbaiki UI.

---

## 14. Testing

### 14.1 Manual (Wajib Demo)
- 5 skenario Mode Riset (Bab 7).
- Uji DANA Sandbox: bayar sukses, bayar gagal, webhook duplikat.
- Uji QR: valid, kadaluarsa, palsu.
- Uji 2 akun: A tidak bisa lihat transaksi B.

### 14.2 Otomatis
- Vitest: Idempotency, hitung total, validasi Zod, verifikasi signature.
- Playwright: login -> bayar mock -> LUNAS -> e-TBPKP -> tracking -> reset.

---

## 15. Risiko & Mitigasi

| Risiko | Mitigasi |
|---|---|
| Midtrans Sandbox lambat / down | Toggle `PAYMENT_MODE=mock` dengan payload sama |
| Firebase quota habis | Pakai Emulator Suite untuk demo lokal |
| QR dipalsukan | JWT signed + verifikasi server |
| Antigravity salah paham payment | Beri instruksi: jangan hardcode mock, pisahkan `lib/payment/midtrans.ts` dan `lib/payment/mock.ts` |
| APK Capacitor gagal build | Fallback PWA installable tetap diterima |

---

## 16. Prompt Siap Tempel ke Antigravity

> **Copy block ini ke Antigravity sebagai instruksi pertama, lalu lampirkan file PRD ini.**

```
Bangun SIGNAL+ sesuai PRD.md ini. Satu app Next.js + TypeScript + Tailwind + Firebase.
Jangan buat 2 app. Semua fitur dalam satu app: Beranda, Bayar, e-TBPKP, Lacak, Riset.
Stack: Next.js 14 App Router, Firebase Firestore + Auth + Cloud Functions, Midtrans Sandbox untuk payment (QRIS + DANA + GoPay + OVO + ShopeePay + BRIVA), PWA + Capacitor untuk Android.
Wajib: Webhook + Idempotency, Firestore realtime onSnapshot, QR JWT untuk e-TBPKP, Firestore Rules per-UID, verifikasi signature webhook, Mode Riset 5 skenario + Reset Simulasi.
Mulai dari Milestone 1, lalu lanjutkan sampai Milestone 6. Setelah tiap milestone, tampilkan apa yang sudah jalan dan cara test-nya.
Jangan simpan secret di frontend. Sediakan .env.example.
```

---

## 17. Lampiran — Contoh Data Demo

```text
Pengguna: Destyan Galih Pamungkas
Kendaraan: Honda Beat 2022, Plat B 6286 VUJ, STNK jatuh tempo 31 Des 2026
Tagihan: PKB 121.000 + Opsen 80.000 + SWDKLLJ 35.000 + Ongkir 22.500 = 258.500
Transaksi: 2026080421082318, Kode Bayar 0383678021613498
Kurir: Pos Indonesia, Resi B6286VUJ0263698895
e-TBPKP: Berlaku 14 hari setelah LUNAS
```

---

## 18. Referensi IT Governance

- Prinsip E-Governance: Otomatis, Transparan, Satu Pintu, Akuntabel.
- Kerangka COBIT: Align, Plan & Organise (layanan), Build, Acquire & Implement (integrasi), Deliver, Service & Support (tracking + CS).
- KPI: Time-to-Lunas <3 detik, Double Charge 0%, Handover <24 jam, Event Tracking <15 menit, 100% punya bukti sementara.

---

*Akhir PRD — SIGNAL+*
*Dokumen ini dibuat untuk tugas IT Governance. Prototype ini adalah simulasi edukasi, bukan aplikasi resmi pemerintah. Untuk produksi, perlu integrasi resmi ke Korlantas / Bapenda / Midtrans Production dan audit keamanan penuh.*


---

# BAGIAN B — SETUP

# SETUP — SIGNAL+ (Next.js + Firebase + Midtrans Sandbox + Capacitor)
## File Pendamping PRD_SIGNAL_Plus.md — Copy-Paste Langsung ke Antigravity

> **Cara pakai:** Lampirkan file ini BERSAMA `PRD_SIGNAL_Plus.md` ke Antigravity.
> Bilang: "Ikuti PRD + SETUP ini. Buat struktur folder persis seperti di Bab 2, dan buat file `.env.example` persis seperti di Bab 1. Jangan ubah nama file / nama env."

---

## Bab 1 — File `.env.example` (Wajib Dibuat, Tanpa Nilai Asli)

> **Aturan keamanan:** File ini yang di-commit. File `.env.local` yang berisi nilai asli TIDAK BOLEH di-commit.
> Semua yang ada kata `SERVER`, `PRIVATE`, `SERVICE_ACCOUNT` hanya boleh dibaca di Cloud Functions / server, TIDAK PERNAH di frontend.

Buat file bernama `.env.example` di root project, isi persis seperti di bawah ini:

```env
# ============================================================
# SIGNAL+ — .env.example
# Copy file ini jadi .env.local lalu isi nilai aslinya.
# JANGAN commit .env.local. JANGAN taruh secret di frontend.
# ============================================================

# --- APP UMUM ---
NEXT_PUBLIC_APP_NAME=SIGNAL+
NEXT_PUBLIC_APP_BASE_URL=http://localhost:3000
# Saat deploy, ganti jadi: https://signal-plus-demo.web.app
NEXT_PUBLIC_APP_ENV=development
# development | staging | production

# --- PAYMENT MODE ---
# mock = simulasi tanpa Midtrans (untuk demo offline / jika Sandbox down)
# midtrans = pakai Midtrans Sandbox (DANA, GoPay, OVO, ShopeePay, QRIS, BRIVA)
PAYMENT_MODE=midtrans
NEXT_PUBLIC_PAYMENT_MODE=mock
# NEXT_PUBLIC_ hanya untuk tampilkan label "Mode: Mock / Midtrans" di UI.
# Logika bayar yang asli tetap di server.

# --- FIREBASE — CLIENT (boleh di frontend, ini bukan secret) ---
# Ambil dari Firebase Console > Project Settings > Your apps > Web app
NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
NEXT_PUBLIC_FIREBASE_PROJECT_ID=
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
NEXT_PUBLIC_FIREBASE_APP_ID=
NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID=

# --- FIREBASE — SERVER ONLY (JANGAN pakai NEXT_PUBLIC_) ---
# Untuk Cloud Functions / API Routes server.
# Ambil dari Firebase Console > Project Settings > Service accounts > Generate new private key
# Simpan sebagai JSON string satu baris, atau simpan file-nya di server saja.
FIREBASE_PROJECT_ID=
FIREBASE_CLIENT_EMAIL=
FIREBASE_PRIVATE_KEY=
# Contoh format FIREBASE_PRIVATE_KEY: "-----BEGIN PRIVATE KEY-----\nMIIE... \n-----END PRIVATE KEY-----\n"
# Di .env.local, \n harus tetap ditulis sebagai \n.

# --- MIDTRANS SANDBOX — SERVER ONLY ---
# Ambil dari Midtrans Dashboard > Settings > Access Keys > Sandbox
# SERVER KEY = RAHASIA. Hanya di Cloud Functions.
MIDTRANS_SERVER_KEY=
# CLIENT KEY = boleh di frontend, untuk Snap.js
NEXT_PUBLIC_MIDTRANS_CLIENT_KEY=
MIDTRANS_IS_PRODUCTION=false
# false = Sandbox, true = Production (JANGAN true untuk tugas)

# --- MIDTRANS WEBHOOK ---
# Midtrans tidak pakai webhook secret terpisah seperti Stripe.
# Verifikasi pakai signature_key = SHA512(order_id + status_code + gross_amount + serverKey)
# Jadi tidak perlu env tambahan, cukup MIDTRANS_SERVER_KEY.
# Tetap sediakan ini untuk log / validasi tambahan jika perlu:
MIDTRANS_WEBHOOK_TOLERANCE_SEC=300
# Tolak webhook jika timestamp-nya lebih dari 5 menit (anti replay).

# --- e-TBPKP QR — JWT ---
# Secret untuk tanda tangan QR. Buat random panjang, misal: openssl rand -base64 32
# Hanya di server.
ETBPKP_JWT_SECRET=
ETBPKP_JWT_EXPIRES_DAYS=14
# e-TBPKP Sementara berlaku 14 hari.

# --- CAPACITOR / ANDROID ---
# Tidak perlu env, tapi siapkan:
# CAPACITOR_APP_ID=com.signalplus.app
# CAPACITOR_APP_NAME=SIGNAL+

# --- OPSIONAL — ANALYTICS / NOTIF ---
NEXT_PUBLIC_FIREBASE_VAPID_KEY=
# Untuk FCM Web Push, ambil dari Firebase Console > Cloud Messaging > Web Push certificates.
```

### Bab 1.1 — File `.env.local` (Contoh Isian, JANGAN DI-COMMIT)

```env
# CONTOH — JANGAN COPY NILAI INI, ISI DENGAN MILIKMU
NEXT_PUBLIC_APP_BASE_URL=http://localhost:3000
PAYMENT_MODE=midtrans
NEXT_PUBLIC_PAYMENT_MODE=midtrans

NEXT_PUBLIC_FIREBASE_API_KEY=AIzaSyCONTOH-DO-NOT-USE
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=signal-plus-demo.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=signal-plus-demo
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=signal-plus-demo.appspot.com
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=1234567890
NEXT_PUBLIC_FIREBASE_APP_ID=1:1234567890:web:abcdef123456
NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID=G-ABCDEF1234

FIREBASE_PROJECT_ID=signal-plus-demo
FIREBASE_CLIENT_EMAIL=firebase-adminsdk-abc@signal-plus-demo.iam.gserviceaccount.com
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nMIIE...ISI ASLI...\n-----END PRIVATE KEY-----\n"

MIDTRANS_SERVER_KEY=SB-Mid-server-CONTOH-ABC123
NEXT_PUBLIC_MIDTRANS_CLIENT_KEY=SB-Mid-client-CONTOH-ABC123
MIDTRANS_IS_PRODUCTION=false

ETBPKP_JWT_SECRET=isi-random-panjang-min-32-karakter-CONTOH
ETBPKP_JWT_EXPIRES_DAYS=14
```

### Bab 1.2 — Cek Keamanan Env (Wajib Sebelum Deploy)

```bash
# 1. Pastikan .env.local masuk .gitignore
cat .gitignore
# Harus ada baris: .env*.local

# 2. Cari secret yang tidak sengaja masuk ke frontend
grep -r "MIDTRANS_SERVER_KEY" --include="*.ts" --include="*.tsx" src/ app/ components/
# Hasil yang benar: HANYA muncul di lib/server/ atau functions/, TIDAK PERNAH di components/ atau app/ client.

grep -r "FIREBASE_PRIVATE_KEY" --include="*.ts" --include="*.tsx" src/ app/ components/
# Hasil yang benar: HANYA di server.

grep -r "NEXT_PUBLIC_" --include="*.ts" src/lib/server/
# Hasil yang benar: TIDAK ADA. Server tidak boleh baca NEXT_PUBLIC_ untuk secret.
```

---

## Bab 2 — Struktur Folder Next.js (Wajib Persis Seperti Ini)

> **Instruksi untuk Antigravity:** Buat struktur folder persis seperti di bawah. Jangan ubah nama folder / file utama. Jika ada file yang belum ada isinya, buat dengan placeholder + TODO yang jelas.

```text
signal-plus/
│
├── .env.example                  # ← Dari Bab 1, tanpa nilai asli
├── .env.local                    # ← Buat sendiri, JANGAN di-commit
├── .gitignore                    # ← Harus ada: .env*.local, node_modules, .next, android/
├── next.config.js                # ← Security headers + PWA + Capacitor
├── package.json                  # ← Lihat Bab 3
├── tsconfig.json
├── tailwind.config.ts
├── capacitor.config.ts           # ← Untuk APK Android
├── README.md                     # ← Cara jalanin project (Bab 6)
├── PRD_SIGNAL_Plus.md            # ← PRD utama
├── SETUP_SIGNAL_Plus.md          # ← File ini
│
├── public/
│   ├── manifest.json             # ← PWA manifest (Bab 5.1)
│   ├── icons/
│   │   ├── icon-192.png
│   │   ├── icon-512.png
│   │   └── maskable-512.png
│   ├── sw.js                     # ← Service worker PWA (atau via next-pwa)
│   └── images/
│       ├── logo-signal-plus.png
│       └── empty-state.png
│
├── android/                      # ← Hasil `npx cap add android`, JANGAN edit manual
│   └── app/
│       └── src/main/
│           └── AndroidManifest.xml
│
├── functions/                    # ← Firebase Cloud Functions Gen 2 (Node 20)
│   ├── package.json
│   ├── tsconfig.json
│   ├── .env                      # ← Env server untuk Functions (pisah dari .env.local)
│   └── src/
│       ├── index.ts              # ← Export semua functions
│       ├── config.ts            # ← Baca env server, validasi
│       ├── lib/
│       │   ├── firebaseAdmin.ts  # ← Admin SDK init (pakai FIREBASE_PRIVATE_KEY)
│       │   ├── midtrans.ts       # ← Panggil Midtrans Snap API
│       │   ├── verifySignature.ts# ← SHA512(order_id+status+amount+serverKey)
│       │   ├── idempotency.ts    # ← Cek Idempotency Key di Firestore
│       │   └── jwt.ts            # ← Sign / verify QR e-TBPKP
│       └── handlers/
│           ├── createTransaction.ts  # ← POST /api/createTransaction
│           ├── webhookMidtrans.ts    # ← POST /api/webhook/midtrans
│           ├── verifyTbpkp.ts        # ← POST /api/verify-tbpkp
│           ├── simulateCourier.ts    # ← POST /api/simulate-courier
│           └── resetSimulation.ts    # ← POST /api/reset-simulation
│
├── src/
│   ├── app/                      # ← Next.js App Router
│   │   ├── layout.tsx            # ← Root layout, font, PWA meta, frame HP
│   │   ├── page.tsx              # ← Redirect ke /beranda atau /login
│   │   ├── globals.css           # ← Tailwind + variabel warna SIGNAL+
│   │   │
│   │   ├── (auth)/
│   │   │   ├── login/
│   │   │   │   └── page.tsx
│   │   │   └── register/
│   │   │       └── page.tsx
│   │   │
│   │   ├── beranda/
│   │   │   └── page.tsx          # ← Dashboard kendaraan + status + Mode Riset
│   │   ├── bayar/
│   │   │   └── page.tsx          # ← Pilih metode + kurir + total + BAYAR
│   │   ├── etbpkp/
│   │   │   └── page.tsx          # ← e-TBPKP Sementara + QR + Mode Petugas
│   │   ├── lacak/
│   │   │   └── page.tsx          # ← Timeline + MiniMap + Resi
│   │   ├── riset/
│   │   │   └── page.tsx          # ← Panduan riset + tabel skenario + catatan
│   │   ├── verify/
│   │   │   └── [token]/
│   │   │       └── page.tsx      # ← Hasil scan QR
│   │   └── admin/
│   │       └── page.tsx          # ← Dashboard SLA (role admin/samsat/cs)
│   │
│   │   └── api/                  # ← API Routes Next.js (opsional, jika tidak pakai Functions saja)
│   │       ├── createTransaction/
│   │       │   └── route.ts
│   │       ├── webhook/
│   │       │   └── midtrans/
│   │       │       └── route.ts
│   │       └── verify-tbpkp/
│   │           └── route.ts
│   │
│   ├── components/
│   │   ├── layout/
│   │   │   ├── PhoneFrame.tsx    # ← Frame HP 430px di desktop
│   │   │   ├── Header.tsx        # ← Logo + notif + tombol MODE RISET
│   │   │   ├── BottomNav.tsx     # ← Beranda, Bayar, e-TBPKP, Lacak, Riset
│   │   │   └── ResearchPanel.tsx # ← Panel Mode Riset (skenario + reset + metrik)
│   │   ├── vehicle/
│   │   │   ├── VehicleCard.tsx
│   │   │   └── ProgressSteps.tsx # ← 4 langkah: Daftar -> Bayar -> e-TBPKP -> Kirim
│   │   ├── payment/
│   │   │   ├── PaymentMethodGrid.tsx  # ← QRIS, BRIVA, GoPay, DANA, OVO, ShopeePay
│   │   │   ├── DeliveryOptionCard.tsx # ← Ambil di Samsat, SKH, Express, Same Day
│   │   │   ├── BillSummary.tsx        # ← PKB + Opsen + SWDKLLJ + Ongkir = Total
│   │   │   ├── PayButton.tsx
│   │   │   └── WebhookLogPanel.tsx    # ← Log webhook + filter
│   │   ├── etbpkp/
│   │   │   ├── EtbpkpCard.tsx
│   │   │   ├── QrDisplay.tsx
│   │   │   └── OfficerMode.tsx        # ← Fullscreen QR + Simulasi Scan
│   │   ├── tracking/
│   │   │   ├── TrackingTimeline.tsx
│   │   │   └── MiniMap.tsx            # ← Garis rute Samsat -> Rumah
│   │   ├── research/
│   │   │   ├── MetricDashboard.tsx    # ← Time-to-Lunas, Duplikat, Event, dll
│   │   │   ├── ChecklistObservasi.tsx # ← Checklist + progress %
│   │   │   └── ObservationForm.tsx    # ← Form catatan riset
│   │   └── ui/                        # ← shadcn/ui (button, card, dialog, toast, dll)
│   │       ├── button.tsx
│   │       ├── card.tsx
│   │       └── ...
│   │
│   ├── lib/
│   │   ├── firebase/
│   │   │   ├── client.ts         # ← Firebase client init (pakai NEXT_PUBLIC_)
│   │   │   ├── firestore.ts      # ← Helper onSnapshot, doc, collection
│   │   │   └── auth.ts           # ← Login, logout, getIdToken
│   │   ├── server/
│   │   │   ├── firebaseAdmin.ts  # ← JANGAN import di client
│   │   │   ├── verifySignature.ts
│   │   │   └── idempotency.ts
│   │   ├── payment/
│   │   │   ├── types.ts          # ← Tipe PaymentMethod, Transaction
│   │   │   ├── midtrans.ts       # ← Panggil Midtrans (server only)
│   │   │   └── mock.ts           # ← Mock gateway, payload SAMA dengan Midtrans
│   │   ├── etbpkp/
│   │   │   ├── qr.ts             # ← Generate / parse QR token
│   │   │   └── pdf.ts            # ← Generate PDF e-TBPKP (client)
│   │   ├── utils/
│   │   │   ├── formatRupiah.ts
│   │   │   ├── maskPlate.ts      # ← B 62** VUJ
│   │   │   └── cn.ts
│   │   └── constants.ts          # ← Harga kurir, metode bayar, skenario riset
│   │
│   ├── hooks/
│   │   ├── useTransaction.ts     # ← onSnapshot transaksi realtime
│   │   ├── useAuth.ts
│   │   └── useResearch.ts        # ← State Mode Riset + metrik + log
│   │
│   ├── store/
│   │   └── researchStore.ts      # ← Zustand store Mode Riset (jika pakai Zustand)
│   │
│   └── types/
│       ├── transaction.ts
│       ├── user.ts
│       └── webhook.ts
│
├── tests/
│   ├── unit/
│   │   ├── idempotency.test.ts
│   │   ├── verifySignature.test.ts
│   │   └── calculateTotal.test.ts
│   └── e2e/
│       └── 5-skenario.spec.ts    # ← Playwright: 5 skenario Mode Riset
│
└── firestore.rules               # ← Rules per-UID + Custom Claims (Bab 4)
└── firebase.json                 # ← Hosting + Functions config
```

### Bab 2.1 — Penjelasan Singkat Tiap Folder (Biar Anggota Kelompok Tidak Bingung)

| Folder | Isinya | Siapa yang Sentuh? |
|---|---|---|
| `src/app/` | Halaman (Beranda, Bayar, e-TBPKP, Lacak, Riset) | Frontend |
| `src/components/` | Komponen UI yang dipakai ulang | Frontend |
| `src/lib/firebase/` | Koneksi Firebase client | Frontend |
| `src/lib/server/` | Kode server, JANGAN import di client | Backend |
| `src/lib/payment/` | Midtrans + Mock, payload harus sama | Backend |
| `functions/` | Cloud Functions (webhook, createTransaction) | Backend |
| `tests/` | Unit + E2E 5 skenario | QA / Riset |
| `android/` | Hasil Capacitor, jangan edit manual | Build APK |
| `public/` | Logo, ikon PWA, manifest | Frontend |

---

## Bab 3 — `package.json` (Contoh, Antigravity Boleh Sesuaikan Versi Minor)

```json
{
  "name": "signal-plus",
  "version": "1.0.0",
  "private": true,
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "next lint",
    "test": "vitest run",
    "test:e2e": "playwright test",
    "cap:init": "npx cap init SIGNAL+ com.signalplus.app --web-dir=out",
    "cap:add:android": "npx cap add android",
    "cap:sync": "npx cap sync",
    "cap:open:android": "npx cap open android",
    "firebase:emulators": "firebase emulators:start",
    "firebase:deploy": "firebase deploy"
  },
  "dependencies": {
    "next": "14.2.0",
    "react": "18.3.1",
    "react-dom": "18.3.1",
    "typescript": "5.4.0",
    "tailwindcss": "3.4.0",
    "firebase": "10.12.0",
    "firebase-admin": "12.1.0",
    "midtrans-client": "1.3.0",
    "jsonwebtoken": "9.0.2",
    "zod": "3.23.0",
    "react-hook-form": "7.51.0",
    "@hookform/resolvers": "3.3.0",
    "zustand": "4.5.0",
    "@tanstack/react-query": "5.32.0",
    "qrcode.react": "3.1.0",
    "jspdf": "2.5.1",
    "date-fns": "3.6.0",
    "lucide-react": "0.378.0",
    "clsx": "2.1.0",
    "tailwind-merge": "2.3.0"
  },
  "devDependencies": {
    "@capacitor/cli": "6.0.0",
    "@capacitor/core": "6.0.0",
    "@capacitor/android": "6.0.0",
    "vitest": "1.6.0",
    "@playwright/test": "1.44.0",
    "eslint": "8.57.0",
    "prettier": "3.2.0"
  }
}
```

---

## Bab 4 — `firestore.rules` (Wajib, Copy-Paste)

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {

    function isSignedIn() { return request.auth != null; }
    function isOwner(uid) { return isSignedIn() && request.auth.uid == uid; }
    function hasRole(role) { return isSignedIn() && request.auth.token.role == role; }
    function isStaff() { return hasRole('admin') || hasRole('samsat') || hasRole('cs'); }

    match /users/{uid} {
      allow read: if isOwner(uid) || isStaff();
      allow create: if isOwner(uid);
      allow update: if isOwner(uid) && !request.resource.data.diff(resource.data).affectedKeys().hasAny(['role']);
      allow delete: if false;
    }

    match /vehicles/{id} {
      allow read: if isSignedIn() && (resource.data.ownerUid == request.auth.uid || isStaff());
      allow create: if isSignedIn() && request.resource.data.ownerUid == request.auth.uid;
      allow update, delete: if isSignedIn() && resource.data.ownerUid == request.auth.uid;
    }

    match /transactions/{id} {
      // Warga hanya bisa baca miliknya. TULIS status hanya via Cloud Functions (Admin SDK bypass rules).
      allow read: if isSignedIn() && (resource.data.ownerUid == request.auth.uid || isStaff());
      allow create: if isSignedIn() && request.resource.data.ownerUid == request.auth.uid;
      // Client TIDAK BOLEH update status pembayaran langsung. Harus via webhook.
      allow update: if false;
      allow delete: if false;
    }

    match /webhookLogs/{id} {
      allow read: if isStaff() || (isSignedIn() && resource.data.ownerUid == request.auth.uid);
      allow write: if false; // Hanya via Cloud Functions
    }

    match /observations/{id} {
      allow read: if isSignedIn() && (resource.data.ownerUid == request.auth.uid || isStaff());
      allow create: if isSignedIn() && request.resource.data.ownerUid == request.auth.uid;
      allow update, delete: if isSignedIn() && resource.data.ownerUid == request.auth.uid;
    }
  }
}
```

---

## Bab 5 — PWA + Capacitor (Simulasi Android)

### 5.1 `public/manifest.json`

```json
{
  "name": "SIGNAL+ — Samsat Digital Nasional Plus",
  "short_name": "SIGNAL+",
  "description": "Bayar pajak kendaraan, e-TBPKP Sementara, lacak TBPKP realtime.",
  "start_url": "/beranda",
  "display": "standalone",
  "background_color": "#0B3D91",
  "theme_color": "#0B3D91",
  "orientation": "portrait",
  "icons": [
    { "src": "/icons/icon-192.png", "sizes": "192x192", "type": "image/png" },
    { "src": "/icons/icon-512.png", "sizes": "512x512", "type": "image/png" },
    { "src": "/icons/maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable" }
  ]
}
```

### 5.2 `capacitor.config.ts`

```typescript
import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.signalplus.app',
  appName: 'SIGNAL+',
  webDir: 'out',
  backgroundColor: '#0B3D91',
  server: {
    androidScheme: 'https',
    // Saat dev, uncomment untuk live reload:
    // url: 'http://192.168.1.10:3000',
    // cleartext: true,
  },
  android: {
    allowMixedContent: false,
  },
};

export default config;
```

### 5.3 Perintah Android

```bash
# 1. Build web
npm run build

# 2. Export static (jika pakai Capacitor, pastikan next.config.js output: 'export')
npx cap sync

# 3. Buka di Android Studio
npx cap open android

# 4. Atau jalankan di emulator
npx cap run android
```

---

## Bab 6 — Cara Jalanin Project (README untuk Antigravity)

```bash
# 1. Clone / buka project
cd signal-plus

# 2. Install
npm install

# 3. Copy env
cp .env.example .env.local
# Isi .env.local dengan nilai Firebase + Midtrans Sandbox milikmu

# 4. Jalankan web
npm run dev
# Buka http://localhost:3000

# 5. Jalankan Firebase Emulator (untuk demo tanpa kuota)
firebase emulators:start
# Firestore Emulator: http://localhost:8080
# Auth Emulator: http://localhost:9099

# 6. Test 5 skenario
npm run test
npm run test:e2e

# 7. Build Android
npm run build
npx cap sync
npx cap open android
```

### 6.1 Akun Test Midtrans Sandbox (DANA)

```text
Cara dapat akun test:
1. Daftar di https://dashboard.midtrans.com/register (pilih Sandbox, gratis)
2. Masuk Dashboard > Settings > Access Keys > salin Server Key + Client Key Sandbox
3. Masukkan ke .env.local
4. Untuk bayar DANA di Snap Sandbox:
   - Pilih metode DANA di Snap
   - Pakai nomor HP test apa pun, misal 08123456789
   - Masukkan OTP test yang muncul di simulator Midtrans (biasanya 123456 / tampil di halaman Sandbox)
   - Status akan settlement dalam <5 detik, webhook terkirim ke /api/webhook/midtrans

Jika Sandbox lambat: ganti PAYMENT_MODE=mock di .env.local, lalu ulang demo.
Mock harus pakai payload yang SAMA dengan Midtrans, jadi logikanya tidak berubah.
```

### 6.2 Checklist Sebelum Demo ke Dosen

- [ ] `.env.local` terisi, `.env.example` tanpa nilai asli
- [ ] Login jalan (2 akun test: warga A + warga B)
- [ ] Bayar DANA Sandbox -> LUNAS <5 detik tanpa refresh
- [ ] Bayar 2x -> DUPLIKAT DITOLAK
- [ ] QR e-TBPKP bisa diverifikasi di /verify/[token]
- [ ] Tracking 5 tahap jalan
- [ ] Reset Simulasi mengembalikan ke awal
- [ ] PWA bisa Add to Home Screen di HP Android
- [ ] Tidak ada secret di frontend (cek Bab 1.2)

---

## Bab 7 — Prompt Tempel ke Antigravity (Pakai File Ini + PRD)

```
Bangun SIGNAL+ sesuai PRD_SIGNAL_Plus.md + SETUP_SIGNAL_Plus.md ini.
Ikuti struktur folder di Bab 2 SETUP persis. Buat .env.example persis seperti Bab 1.
Stack: Next.js 14 + TypeScript + Tailwind + Firebase (Firestore + Auth + Functions) + Midtrans Sandbox (DANA, GoPay, OVO, ShopeePay, QRIS, BRIVA) + PWA + Capacitor.
Wajib: Webhook + Idempotency, Firestore realtime onSnapshot, QR JWT e-TBPKP, Firestore Rules per-UID, verifikasi signature webhook, Mode Riset 5 skenario + Reset.
Mulai dari Milestone 1 PRD, lalu lanjutkan sampai Milestone 6.
Setelah tiap milestone, tampilkan apa yang sudah jalan dan cara test-nya.
Jangan simpan secret di frontend. Sediakan .env.example.
```

---

*Akhir SETUP — SIGNAL+*
*File ini pendamping PRD. Keduanya dipakai bersama untuk membangun di Antigravity.*
*Prototype ini simulasi edukasi, bukan aplikasi resmi pemerintah.*


---

# BAGIAN C — STYLE

# STYLE — SIGNAL+ Design System
## File Pendamping PRD_SIGNAL_Plus.md + SETUP_SIGNAL_Plus.md — Untuk Antigravity

> **Cara pakai:** Lampirkan 3 file ini bersamaan ke Antigravity:
> 1. `PRD_SIGNAL_Plus.md` — apa yang dibangun
> 2. `SETUP_SIGNAL_Plus.md` — struktur folder + .env
> 3. `STYLE_SIGNAL_Plus.md` — file ini, bagaimana tampilannya
>
> Bilang: "Ikuti STYLE ini 100%. Jangan ganti warna, font, radius, atau layout tanpa izin. Semua komponen harus pakai token di Bab 1-2."

---

## Bab 1 — Prinsip Desain SIGNAL+

| Prinsip | Artinya di UI |
|---|---|
| **Simpel** | Satu layar, satu tugas. Jangan tumpuk 3 tugas dalam 1 halaman. |
| **Jelas** | Status harus dibaca dalam 1 detik: LUNAS hijau besar, MENUNGGU kuning, GAGAL merah. |
| **Terpercaya** | Warna Samsat (biru tua + emas) + bukti QR besar + nomor resmi. Harus terasa seperti app pemerintah, bukan app game. |
| **Mobile-first** | Desain untuk HP dulu (375px), baru diperlebar ke desktop dengan frame HP. |
| **Bisa didemo** | Semua perubahan status harus kelihatan: animasi, toast, log, dan badge berubah tanpa refresh. |

**Yang DILARANG:**
- ❌ Jangan pakai gradient ungu-pink / neon / warna game.
- ❌ Jangan pakai font dekoratif / comic / serif kuno untuk UI utama.
- ❌ Jangan pakai card putih polos tanpa border + shadow — terlihat seperti wireframe belum jadi.
- ❌ Jangan pakai teks Inggris di UI utama (kecuali istilah teknis di Webhook Log).
- ❌ Jangan sembunyikan status di teks kecil abu-abu. Status harus besar dan berwarna.

---

## Bab 2 — Design Tokens (Wajib, Jangan Ubah Nilainya)

### 2.1 Warna Utama

```css
/* Copy ke src/app/globals.css sebagai CSS Variables */
:root {
  /* Primary — Biru Samsat */
  --signal-blue-900: #0A2A5E;  /* Header, bottom nav aktif, tombol utama hover */
  --signal-blue-700: #0B3D91;  /* PRIMARY — Tombol utama, header, link */
  --signal-blue-500: #2563EB;  /* Link, ikon aktif, fokus */
  --signal-blue-100: #DBEAFE;  /* Background badge info, highlight */
  --signal-blue-50:  #EFF6FF;  /* Background halaman, card info */

  /* Accent — Emas Samsat */
  --signal-gold-500: #C9A227;  /* Garis emas header, ikon premium, bintang */
  --signal-gold-100: #FEF9C3;  /* Background peringatan emas */

  /* Status — WAJIB KONSISTEN DI SEMUA HALAMAN */
  --signal-success-600: #16A34A; /* LUNAS, VERIFIKASI BERHASIL, TIBA */
  --signal-success-100: #DCFCE7; /* Background badge sukses */
  --signal-warning-500: #EAB308; /* MENUNGGU, DIPROSES, countdown */
  --signal-warning-100: #FEF9C3; /* Background badge menunggu */
  --signal-danger-600:  #DC2626; /* GAGAL, KADALUARSA, DUPLIKAT, SLA dilanggar */
  --signal-danger-100:  #FEE2E2; /* Background badge gagal */
  --signal-info-600:   #0284C7;  /* DALAM PERJALANAN, info kurir */
  --signal-info-100:   #E0F2FE;

  /* Netral */
  --signal-ink:      #0F172A; /* Teks utama (slate-900) */
  --signal-ink-soft: #475569; /* Teks sekunder (slate-600) */
  --signal-ink-faint:#94A3B8; /* Placeholder, caption (slate-400) */
  --signal-line:     #E2E8F0; /* Border card, divider (slate-200) */
  --signal-bg:       #F1F5F9; /* Background app (slate-100) */
  --signal-card:     #FFFFFF; /* Background card */
}
```

**Aturan pemakaian warna:**
- Tombol utama = `signal-blue-700`, hover = `signal-blue-900`, teks putih.
- Tombol sekunder = putih, border `signal-line`, teks `signal-ink`.
- Tombol bahaya / Reset = putih, border merah muda, teks `signal-danger-600`. Jangan tombol merah penuh kecuali untuk Hapus permanen.
- Badge status = background 100 + teks 600 + dot kecil. Contoh: LUNAS = bg `#DCFCE7` + teks `#16A34A` + dot hijau.
- Jangan pakai warna status untuk hal lain. Hijau HANYA untuk sukses / lunas. Merah HANYA untuk gagal / kadaluarsa.

### 2.2 Tipografi

```css
/* Font: Inter untuk UI, JetBrains Mono untuk kode / resi / log */
--font-sans: "Inter", ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
--font-mono: "JetBrains Mono", ui-monospace, "SF Mono", monospace;
```

| Token | Ukuran / Weight | Dipakai Untuk |
|---|---|---|
| `text-display` | 28px / 800 / -0.02em | Judul halaman Beranda: "Halo, Destyan" |
| `text-h1` | 22px / 700 | Judul halaman (Bayar, e-TBPKP, Lacak) |
| `text-h2` | 18px / 700 | Judul card / section |
| `text-h3` | 16px / 600 | Sub-judul card |
| `text-body` | 15px / 400 / 1.5 | Teks isi, deskripsi |
| `text-body-bold` | 15px / 600 | Label penting, total tagihan |
| `text-small` | 13px / 400 | Caption, helper text |
| `text-caption` | 12px / 500 / uppercase / tracking 0.05em | Label atas card: "NOMOR TRANSAKSI" |
| `text-money` | 24px / 800 / tabular-nums | Total tagihan, nominal besar |
| `text-mono` | 13px / 500 / mono | No. Resi, Kode Bayar, ID Transaksi, Webhook Log |
| `text-badge` | 12px / 700 / uppercase | Isi badge: LUNAS, MENUNGGU |

**Aturan:**
- Judul tidak boleh lebih dari 2 baris. Jika panjang, potong dengan `truncate`.
- Nominal uang selalu `tabular-nums` + format `Rp 258.500` (titik, bukan koma).
- NIK / plat yang disensor pakai font mono: `B 62** VUJ`.

### 2.3 Spacing, Radius, Shadow

```css
/* Spacing */
--space-page: 16px;      /* Padding kiri-kanan halaman di HP */
--space-card: 16px;      /* Padding dalam card */
--space-section: 20px;   /* Jarak antar section */
--space-stack: 12px;     /* Jarak antar card bertumpuk */

/* Radius */
--radius-card: 16px;     /* Card utama */
--radius-button: 12px;   /* Tombol */
--radius-badge: 999px;   /* Badge status (pill) */
--radius-input: 12px;    /* Input, select */
--radius-qr: 16px;       /* Kotak QR */

/* Shadow */
--shadow-card: 0 1px 3px rgba(15, 23, 42, 0.06), 0 4px 12px rgba(15, 23, 42, 0.06);
--shadow-card-hover: 0 4px 8px rgba(15, 23, 42, 0.08), 0 8px 24px rgba(15, 23, 42, 0.08);
--shadow-button: 0 1px 2px rgba(11, 61, 145, 0.3);
--shadow-modal: 0 20px 50px rgba(15, 23, 42, 0.25);
```

**Aturan:**
- Card selalu `bg-white + border 1px signal-line + radius 16px + shadow-card`.
- Jangan pakai shadow hitam pekat. Shadow SIGNAL+ selalu lembut dan kebiruan.
- Jarak antar tombol minimal 8px. Tombol tidak boleh menempel.

---

## Bab 3 — Layout Global (Wajib Persis)

### 3.1 Frame HP (Desktop) + Fullscreen (HP)

```text
DESKTOP (≥ 768px):
┌────────────────────────────────────────────┐
│  Background: #E2E8F0 dengan pola halus    │
│      ┌──────────────────────────┐          │
│      │  SIGNAL+ (430px, tengah) │          │
│      │  Rounded 28px, shadow    │          │
│      │  Tinggi max 850px        │          │
│      └──────────────────────────┘          │
└────────────────────────────────────────────┘

HP (< 768px):
┌──────────────────┐
│ SIGNAL+ fullscreen, tanpa frame │
└──────────────────┘
```

- Lebar konten maksimal **430px**. Jangan buat konten melebar 800px di desktop — itu merusak kesan app HP.
- Tinggi frame desktop maksimal 850px, dengan scroll di dalam frame, bukan scroll halaman luar.

### 3.2 Header

```text
┌──────────────────────────────────┐
│ [Logo SIGNAL+]  SIGNAL+   [🔔] [MODE RISET] │
│ ── garis emas 3px ────────────── │
└──────────────────────────────────┘
```

- Background: `signal-blue-700` (#0B3D91), teks putih.
- Tinggi: 60px.
- Logo: kotak putih rounded 8px dengan tulisan "S+" biru + teks "SIGNAL+" bold + caption kecil "Samsat Digital Nasional Plus".
- Garis emas 3px di bawah header (`signal-gold-500`).
- Tombol MODE RISET: background putih 15% transparan, border putih 30%, teks putih 12px bold. Saat Mode Riset aktif: background emas, teks biru tua.
- Ikon lonceng: dengan dot merah jika ada notif baru.

### 3.3 Bottom Nav (Wajib 5 Tab)

```text
┌──────────────────────────────────────────────┐
│ [🏠 Beranda] [💳 Bayar] [📄 e-TBPKP] [🚚 Lacak] [🔬 Riset] │
└──────────────────────────────────────────────┘
```

- Background putih, border atas `signal-line`, tinggi 68px + safe-area iPhone.
- Tab aktif: ikon + label biru `#0B3D91`, dengan dot / garis 3px di atasnya.
- Tab tidak aktif: ikon + label abu `#94A3B8`.
- Tab Bayar: jika ada tagihan belum lunas, tampilkan dot merah kecil di atas ikon.
- Tab Riset: background sedikit emas muda saat Mode Riset aktif.

### 3.4 Struktur Halaman Standar

```text
[Header]
[Padding 16px]
  [Judul halaman 22px bold + deskripsi 13px abu]
  [Alert / Banner jika ada — misal "Dulu 2x24 jam, sekarang <3 detik"]
  [Card utama]
  [Card kedua]
  [Tombol utama — sticky di bawah, full width, tinggi 52px]
[Bottom Nav]
```

- Tombol utama sticky di bawah (di atas Bottom Nav), bukan melayang di tengah halaman.
- Jangan letakkan tombol penting di atas halaman yang harus di-scroll jauh untuk menemukannya.

---

## Bab 4 — Komponen (Spesifikasi Pixel + Contoh State)

### 4.1 Tombol

| Varian | Style | Dipakai Untuk |
|---|---|---|
| **Primary** | bg `#0B3D91`, teks putih, radius 12px, tinggi 52px, font 15px/600, shadow-button | BAYAR, LIHAT e-TBPKP, SIMULASIKAN |
| **Primary Gold** | bg `#C9A227`, teks `#0A2A5E`, radius 12px, tinggi 52px | MODE RISET, RESET SIMULASI (agar menonjol di demo) |
| **Secondary** | bg putih, border `#E2E8F0`, teks `#0F172A` | Batal, Kembali, Ganti Opsi |
| **Danger Ghost** | bg `#FEE2E2`, teks `#DC2626`, border `#FECACA` | Hapus, Tolak, Kadaluarsa |
| **Disabled** | bg `#E2E8F0`, teks `#94A3B8`, tanpa shadow | Saat loading / form belum lengkap |

**State:**
- `hover`: naik 1px + shadow-card-hover.
- `active`: turun 1px, shadow hilang.
- `loading`: tampilkan spinner + teks "Memproses..." + tombol disabled. Jangan biarkan user klik 2x tanpa feedback.
- `focus`: outline 2px `#2563EB` + offset 2px (aksesibilitas).

### 4.2 Card Kendaraan

```text
┌────────────────────────────────────────┐
│ HONDA BEAT 2022              [LUNAS ✅] │
│ B 6286 VUJ                              │
│ STNK berlaku sampai 31 Des 2026        │
│ ████████████████░░░░  Progress 3/4     │
│ [Bayar Sekarang] [Lihat e-TBPKP]       │
└────────────────────────────────────────┘
```

- Plat: font 20px / 800 / mono, tracking lebar, background `#0F172A`, teks putih, padding 8px 12px, radius 8px. Terlihat seperti plat asli.
- Progress 4 langkah: garis + dot. Langkah selesai = dot hijau + garis hijau. Langkah aktif = dot biru + garis biru. Langkah belum = dot abu.
- Badge status di kanan atas, pill, 12px bold.

### 4.3 Badge Status (Satu-satunya Cara Tampil Status)

```text
LUNAS            → bg #DCFCE7, teks #16A34A, dot ● hijau
MENUNGGU         → bg #FEF9C3, teks #92400E (coklat tua, bukan kuning terang), dot ● kuning
DIPROSES         → bg #E0F2FE, teks #0284C7, dot ● biru
DALAM PERJALANAN → bg #E0F2FE, teks #0284C7
GAGAL / KADALUARSA → bg #FEE2E2, teks #DC2626
DUPLIKAT DITOLAK → bg #FEE2E2, teks #DC2626, ikon ⛔
VERIFIKASI BERHASIL → bg #DCFCE7, teks #16A34A, ikon ✅
```

- Badge selalu huruf kapital, padding 4px 10px, radius 999px.
- Jangan tulis status hanya dengan warna. Selalu ada teks + ikon / dot. Untuk yang buta warna.

### 4.4 BillSummary — Ringkasan Tagihan

```text
┌────────────────────────────────────────┐
│ RINGKASAN TAGIHAN                      │
│ PKB                  Rp 121.000        │
│ Opsen PKB             Rp 80.000        │
│ SWDKLLJ               Rp 35.000        │
│ Ongkir (SKH)          Rp 22.500        │
│ ───────────────────────────────        │
│ TOTAL                 Rp 258.500  ← 24px bold biru │
└────────────────────────────────────────┘
```

- Baris: label kiri abu 14px, nilai kanan mono 14px.
- Total: garis atas 2px, label 14px bold, nilai 24px / 800 / biru tua.
- Saat ganti kurir, total berubah dengan animasi `count-up` 300ms + highlight kuning sesaat. Ini penting untuk demo.

### 4.5 PaymentMethodGrid

```text
┌─────────┬─────────┬─────────┐
│ [QRIS]  │ [BRIVA] │ [DANA]  │  ← Card 3 kolom
│         │         │ [AKTIF] │
├─────────┼─────────┼─────────┤
│ [GoPay] │ [OVO]   │ [Shopee]│
└─────────┴─────────┴─────────┘
```

- Card: bg putih, border `#E2E8F0`, radius 12px, tinggi 72px, ikon 28px + label 12px.
- Aktif: border 2px `#0B3D91` + background `#EFF6FF` + ceklis biru di pojok kanan atas + shadow-card.
- Tidak aktif: border 1px, teks abu.
- DANA harus paling menonjol di demo: beri label kecil "CONTOH REALTIME" di atas card DANA (badge emas).

### 4.6 DeliveryOptionCard (Radio Card)

```text
┌────────────────────────────────────────┐
│ (•) Ambil di Samsat — GRATIS — Hari ini │
│ ( ) Pos SKH — Rp 22.500 — 2-3 hari     │
│ ( ) Pos Express — Rp 29.500 — 1-2 hari │
│ (•) Same Day — Rp 45.000 — 3-6 jam [BARU] │
└────────────────────────────────────────┘
```

- Radio di kiri, nama + harga + estimasi di tengah, badge BARU emas di kanan untuk Same Day.
- Aktif: border biru 2px + bg biru muda + radio terisi biru.
- Harga: mono 14px bold. Estimasi: 12px abu + ikon jam.

### 4.7 e-TBPKP Card + QR

```text
┌────────────────────────────────────────┐
│ e-TBPKP SEMENTARA        [SAH ✅]      │
│ ┌──────────────────────┐               │
│ │                      │               │
│ │        [QR BESAR]    │  180x180px    │
│ │                      │               │
│ └──────────────────────┘               │
│ No. e-TBPKP: ETB-2026-XXXX             │
│ Plat: B 6286 VUJ | Berlaku s/d 18 Sep  │
│ [████████░░] 13 hari lagi               │
│ [Tunjukkan ke Petugas] [Unduh PDF]     │
└────────────────────────────────────────┘
```

- QR: ukuran minimal 180x180px, background putih, padding 12px, border 1px, radius 16px. Jangan kecil — petugas harus bisa scan dari jauh.
- Countdown: progress bar emas + teks "Berlaku 13 hari lagi — sampai 18 Sep 2026".
- Tombol Tunjukkan ke Petugas: primary biru, fullscreen QR saat diklik.

### 4.8 OfficerMode — Mode Petugas

- Fullscreen hitam 80% transparan, QR putih besar di tengah (260x260px).
- Di bawah QR: plat + nama + status LUNAS + countdown.
- Tombol: [Simulasi Scan Petugas] (emas) + [Tutup] (putih).
- Hasil scan: card hijau besar "VERIFIKASI BERHASIL" + centang besar, atau card merah "GAGAL: QR tidak valid / kadaluarsa".

### 4.9 TrackingTimeline

```text
● Diproses di Samsat — 04 Sep, 10:00 ✅
│
● Dicetak & Dikemas — 04 Sep, 11:30 ✅
│
◉ Diserahkan ke Kurir — 04 Sep, 12:00 ← AKTIF, berdenyut
│
○ Dalam Perjalanan — Menunggu
│
○ Tiba di Rumah — Estimasi 06 Sep
```

- Garis vertikal 2px: hijau untuk selesai, biru untuk aktif, abu untuk menunggu.
- Dot: 16px. Selesai = hijau + ceklis. Aktif = biru + animasi denyut (pulse). Menunggu = putih + border abu.
- Setiap event: judul 15px bold + waktu 13px abu + keterangan 13px.
- Event terbaru harus selalu di atas atau ditandai "TERBARU".

### 4.10 MiniMap

- Kotak 16:9, radius 16px, border.
- Garis rute: Samsat (pin biru) → Rumah (pin hijau), garis putus-putus biru.
- Pin kurir: pin emas bergerak saat simulasi.
- Di bawah peta: "Terakhir update: baru saja (Realtime via Firestore)" + tombol Simulasikan Pergerakan Kurir.

### 4.11 Webhook Log Panel

```text
┌────────────────────────────────────────┐
│ WEBHOOK LOG — Realtime      [Filter ▾] │
│ ✅ 10:00:12 — SUKSES — order 2026...  │
│ ⛔ 10:00:14 — DUPLIKAT DITOLAK — Idem...│
│ 🔁 10:01:00 — RETRY 1 GAGAL → RETRY 2 SUKSES │
└────────────────────────────────────────┘
```

- Background: `#0F172A` (hitam kebiruan) + teks mono 12px hijau muda / putih. Terlihat seperti terminal, agar dosen langsung paham ini log teknis.
- Baris sukses = ikon hijau + teks putih. Duplikat = ikon merah + teks merah muda. Retry = ikon kuning.
- Harus ada waktu `HH:MM:SS` + `order_id` yang terpotong + `idempotencyKey`.
- Filter: Semua / Sukses / Duplikat / Gagal.

### 4.12 ResearchPanel — Mode Riset

- Panel melayang di atas konten, background putih, border emas 2px, radius 16px, shadow-modal.
- Header: "MODE RISET — Simulasi Bisa Diulang" + badge "5 SKENARIO" emas.
- 5 tombol skenario: grid 2 kolom + 1, masing-masing card kecil dengan nomor, nama, deskripsi 12px.
- Tombol RESET SIMULASI: emas penuh, tinggi 52px, ikon 🔄, teks "RESET SIMULASI".
- Metrik: 4 card kecil: Time-to-Lunas, Duplikat Ditolak, Event Tracking, Verifikasi Sukses.
- Checklist: checkbox + progress bar + %.

### 4.13 Input, Select, Form

- Input: tinggi 48px, radius 12px, border 1px `#E2E8F0`, padding 12px 16px, font 15px.
- Focus: border `#2563EB` 2px + ring biru muda.
- Error: border `#DC2626` + teks error merah 13px di bawah + ikon ⚠️.
- Label: 13px / 600 / abu tua, di atas input.
- Placeholder: `#94A3B8`.

### 4.14 Toast & Empty State & Loading

- **Toast sukses:** bg `#16A34A`, teks putih, ikon ✅, muncul di atas (di dalam frame HP), auto hilang 3 detik.
  - Contoh: "Status diperbarui via Webhook — tidak perlu tunggu 2x24 jam."
- **Toast error:** bg `#DC2626`, teks putih, ikon ⛔.
- **Empty state:** ikon besar abu 48px + judul 16px + deskripsi 13px + tombol aksi. Jangan halaman kosong putih.
- **Loading:** skeleton card (abu muda berdenyut) + spinner biru. Jangan spinner saja tanpa teks.

---

## Bab 5 — File Konfigurasi yang Harus Dibuat Antigravity

### 5.1 `tailwind.config.ts` (Copy-Paste)

```typescript
import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx}", "./app/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        signal: {
          blue: {
            900: "#0A2A5E",
            700: "#0B3D91",
            500: "#2563EB",
            100: "#DBEAFE",
            50: "#EFF6FF",
          },
          gold: {
            500: "#C9A227",
            100: "#FEF9C3",
          },
          success: { 600: "#16A34A", 100: "#DCFCE7" },
          warning: { 500: "#EAB308", 100: "#FEF9C3" },
          danger: { 600: "#DC2626", 100: "#FEE2E2" },
          info: { 600: "#0284C7", 100: "#E0F2FE" },
          ink: "#0F172A",
          inkSoft: "#475569",
          inkFaint: "#94A3B8",
          line: "#E2E8F0",
          bg: "#F1F5F9",
          card: "#FFFFFF",
        },
      },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "ui-monospace", "monospace"],
      },
      borderRadius: {
        card: "16px",
        button: "12px",
        badge: "999px",
        input: "12px",
        qr: "16px",
      },
      boxShadow: {
        card: "0 1px 3px rgba(15,23,42,0.06), 0 4px 12px rgba(15,23,42,0.06)",
        "card-hover": "0 4px 8px rgba(15,23,42,0.08), 0 8px 24px rgba(15,23,42,0.08)",
        button: "0 1px 2px rgba(11,61,145,0.3)",
        modal: "0 20px 50px rgba(15,23,42,0.25)",
      },
      maxWidth: {
        phone: "430px",
      },
    },
  },
  plugins: [],
};

export default config;
```

### 5.2 `src/app/globals.css` (Potongan Wajib)

```css
@tailwind base;
@tailwind components;
@tailwind utilities;

:root {
  --signal-blue-700: #0B3D91;
  --signal-gold-500: #C9A227;
  --signal-bg: #F1F5F9;
  --signal-line: #E2E8F0;
}

html, body {
  background: #E2E8F0;
  font-family: Inter, ui-sans-serif, system-ui, sans-serif;
  color: #0F172A;
  -webkit-font-smoothing: antialiased;
}

/* Frame HP di desktop — lihat PhoneFrame.tsx */
.phone-frame {
  max-width: 430px;
  margin: 0 auto;
  background: #F1F5F9;
  min-height: 100vh;
}
@media (min-width: 768px) {
  .phone-frame {
    margin: 24px auto;
    border-radius: 28px;
    box-shadow: 0 20px 60px rgba(15, 23, 42, 0.25);
    min-height: 850px;
    max-height: 850px;
    overflow-y: auto;
    border: 8px solid #0F172A;
  }
}

/* Plat nomor */
.plate {
  font-family: "JetBrains Mono", monospace;
  font-weight: 800;
  letter-spacing: 0.08em;
  background: #0F172A;
  color: #fff;
  padding: 8px 12px;
  border-radius: 8px;
  display: inline-block;
}

/* Animasi denyut untuk tracking aktif */
@keyframes pulse-dot {
  0% { box-shadow: 0 0 0 0 rgba(37, 99, 235, 0.4); }
  70% { box-shadow: 0 0 0 8px rgba(37, 99, 235, 0); }
  100% { box-shadow: 0 0 0 0 rgba(37, 99, 235, 0); }
}
.pulse-dot { animation: pulse-dot 1.6s infinite; }

/* Animasi highlight total saat ganti kurir */
@keyframes flash-total {
  0% { background: #FEF9C3; }
  100% { background: transparent; }
}
.flash-total { animation: flash-total 0.8s ease-out; }

/* Skeleton loading */
.skeleton {
  background: linear-gradient(90deg, #E2E8F0 25%, #F1F5F9 50%, #E2E8F0 75%);
  background-size: 200% 100%;
  animation: skeleton 1.2s infinite;
}
@keyframes skeleton {
  0% { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}
```

### 5.3 `next.config.js` — Security Headers (Jangan Dihapus)

```javascript
/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
        ],
      },
    ];
  },
};

module.exports = nextConfig;
```

---

## Bab 6 — Contoh Teks UI (Copywriting — Bahasa Indonesia)

> **Antigravity harus pakai teks ini persis, jangan terjemahkan ke Inggris.**

| Tempat | Teks |
|---|---|
| Beranda — Sapaan | "Halo, Destyan 👋" |
| Beranda — Sub | "Pajak kendaraanmu aman. Bayar sekali, langsung LUNAS." |
| Banner Perbaikan | "Dulu: status 2x24 jam & pra collecting terus. Sekarang: Webhook realtime <3 detik." |
| Tombol Bayar | "BAYAR Rp 258.500" |
| Setelah LUNAS | "Pembayaran Berhasil! Status diperbarui via Webhook — tidak perlu tunggu 2x24 jam." |
| e-TBPKP — Judul | "e-TBPKP Sementara" |
| e-TBPKP — Sub | "SAH UNTUK RAZIA & URUSAN MENDADAK — Berlaku 14 hari" |
| Lacak — Judul | "Lacak TBPKP Fisik" |
| Lacak — Update | "Terakhir update: baru saja (Realtime via Firestore)" |
| Duplikat | "DUPLIKAT DITOLAK — Idempotency Key sudah diproses, tidak ada double charge." |
| Webhook Gagal | "Webhook gagal, mencoba lagi... (Retry 1/3)" |
| Mode Riset — Judul | "MODE RISET — Simulasi Bisa Diulang" |
| Reset | "RESET SIMULASI" |
| Verifikasi Sukses | "VERIFIKASI BERHASIL: LUNAS, Berlaku 14 hari" |
| Verifikasi Gagal | "GAGAL: QR tidak valid / kadaluarsa" |
| Empty State | "Belum ada tagihan. Kendaraanmu sudah lunas semua. 🎉" |
| Footer | "SIGNAL+ — Prototype edukasi IT Governance. Bukan aplikasi resmi pemerintah." |

---

## Bab 7 — Checklist Style Sebelum Demo (Antigravity Harus Lolos Semua)

- [ ] Semua halaman max-width 430px, frame HP di desktop.
- [ ] Header biru `#0B3D91` + garis emas 3px di semua halaman.
- [ ] Bottom Nav 5 tab, tab aktif biru + garis atas.
- [ ] Badge LUNAS hijau, MENUNGGU kuning, GAGAL merah — konsisten di semua halaman.
- [ ] Tombol utama tinggi 52px, radius 12px, biru `#0B3D91`.
- [ ] Plat nomor pakai style `.plate` (hitam, mono, bold).
- [ ] QR minimal 180px, tidak kecil.
- [ ] Webhook Log background hitam + teks mono.
- [ ] Total tagihan 24px bold biru, berubah dengan animasi saat ganti kurir.
- [ ] Tidak ada teks Inggris di UI utama (kecuali Webhook Log).
- [ ] Tidak ada gradient ungu-pink / neon.
- [ ] Semua gambar punya `alt`, semua tombol punya `aria-label`.
- [ ] Loading pakai skeleton, bukan halaman putih.
- [ ] Footer edukasi ada di Beranda: "Prototype edukasi IT Governance."

---

## Bab 8 — Prompt Tempel ke Antigravity (Pakai 3 File)

```
Bangun SIGNAL+ sesuai PRD_SIGNAL_Plus.md + SETUP_SIGNAL_Plus.md + STYLE_SIGNAL_Plus.md.
Ikuti STYLE 100%: warna #0B3D91 + emas #C9A227, font Inter + JetBrains Mono, radius card 16px, tombol 52px biru, frame HP 430px, header biru + garis emas, bottom nav 5 tab, badge LUNAS hijau / MENUNGGU kuning / GAGAL merah.
Jangan ganti token warna / font / radius tanpa izin. Pakai tailwind.config.ts dan globals.css dari STYLE Bab 5.
Mulai dari Milestone 1 PRD, lanjut sampai Milestone 6. Setelah tiap milestone, tampilkan screenshot / cara test-nya.
```

---

*Akhir STYLE — SIGNAL+*
*File ini pendamping PRD + SETUP. Ketiganya dipakai bersama untuk membangun di Antigravity.*
*Prototype ini simulasi edukasi, bukan aplikasi resmi pemerintah.*


---

# PENUTUP — Checklist Terakhir Sebelum Demo ke Dosen

- [ ] `.env.local` terisi, `.env.example` tanpa nilai asli
- [ ] Login jalan (2 akun: warga A + warga B)
- [ ] Bayar DANA Sandbox -> LUNAS <5 detik tanpa refresh
- [ ] Bayar 2x -> DUPLIKAT DITOLAK, tidak double charge
- [ ] QR e-TBPKP bisa diverifikasi di `/verify/[token]`, kadaluarsa 14 hari
- [ ] Tracking 5 tahap jalan, realtime
- [ ] Ganti kurir mengubah total otomatis
- [ ] Mode Riset: 5 skenario jalan, Reset kembali ke awal
- [ ] PWA bisa Add to Home Screen di HP Android
- [ ] Style: header biru + garis emas, frame HP 430px, badge LUNAS hijau, tombol 52px biru
- [ ] Tidak ada secret di frontend

*Akhir Dokumen Lengkap SIGNAL+ — PRD + SETUP + STYLE dalam 1 file.*
