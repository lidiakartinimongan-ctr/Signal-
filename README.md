# SIGNAL+ — Samsat Digital Nasional Plus (Versi Terbarukan)

Aplikasi layanan pajak kendaraan bermotor terintegrasi (**Next.js 14 + TypeScript + Tailwind CSS + Firebase + Midtrans Sandbox + PWA + Capacitor**) dengan alur timbal balik dua arah antara **Wajib Pajak (User)** dan **Petugas/Admin Samsat**.

---

## Alur & Fitur Utama

1. **Pengisian Data & DS (`/pengajuan`)**:
   - Wajib pajak mengisi **Data Diri** (Nama, NIK 16 digit tersensor otomatis, No. HP, Alamat Domisili), **Data Kendaraan/STNK** (Plat Nomor, 5 digit terakhir No. Rangka, Merk, Jenis, Tahun, Masa Berlaku STNK, Wilayah Samsat), **Alamat Pengiriman TBPKP**, serta **Pernyataan & Tanda Tangan Digital (DS)**.
   - Mendukung multi-kendaraan dan revisi data apabila diminta oleh Admin Samsat.
2. **Portal Admin Samsat (`/admin`) — Timbal Balik Dua Arah**:
   - **Verifikasi DS & Penetapan Tagihan**: Petugas memeriksa pengajuan masuk, menetapkan/mengonfirmasi nominal **PKB, Opsen PKB, SWDKLLJ**, lalu menyetujui (`SIAP_BAYAR`) atau meminta revisi (`PERLU_REVISI`) disertai catatan ke user.
   - **Proses Cetak & Pengiriman TBPKP**: Setelah pembayaran lunas, Admin memperbarui tahapan pengiriman (`DIPROSES` → `DICETAK` → `DISERAHKAN_KURIR` → `DALAM_PERJALANAN` → `TIBA`) lengkap dengan **Nomor Resi Resmi** yang langsung tampil realtime di halaman `/lacak` user.
   - **Tiket CS Dua Arah & Verifikasi QR JWT**: Admin membalas pertanyaan/keluhan wajib pajak dan dapat memverifikasi token QR e-TBPKP.
3. **Pembayaran Midtrans Sandbox (`/bayar`)**:
   - Terhubung ke **Midtrans Snap Sandbox** (`QRIS`, `BRIVA`, `DANA`, `GoPay`, `OVO`, `ShopeePay`) dengan pilihan kurir (`Ambil di Samsat`, `Pos SKH`, `Pos Express`, `Same Day`).
   - Dilengkapi **Webhook Receiver** (`/api/webhook/midtrans` dengan verifikasi `SHA512` & anti-replay), **Sinkronisasi Status Midtrans Aktif** (`/api/payment/sync-status` agar transaksi Sandbox di `localhost` langsung terkonfirmasi `LUNAS`), dan **Idempotency Key** anti *double charge*.
4. **e-TBPKP Sementara (`/etbpkp` & `/verify/[token]`)**:
   - Terbit otomatis saat `LUNAS`, bertanda tangan **JWT `HS256`** berlaku 14 hari, mendukung Unduh PDF (`jspdf`) dan Mode Petugas.
5. **Pusat Bantuan & Tiket CS (`/bantuan`)**:
   - Wajib pajak dapat membuka tiket dan bertukar pesan dua arah dengan Admin Samsat secara realtime.

---

## Cara Menjalankan

```bash
npm install
cp .env.example .env.local
# Isi kredensial Firebase (Web + Admin SDK) & Midtrans Sandbox di .env.local
npm run dev
```

### Menetapkan Akun Admin / Petugas Samsat
Akun dengan email `petugas@samsat.signalplus.id` atau email yang didaftarkan di `STAFF_EMAILS` / `NEXT_PUBLIC_STAFF_EMAILS` (atau memiliki Custom Claim `role: "admin" | "samsat" | "cs"`) akan otomatis memperoleh akses ke Portal Admin (`/admin`).

### Pengujian
```bash
npm run typecheck
npm run lint
npm run test
```
