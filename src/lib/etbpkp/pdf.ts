"use client";

import { jsPDF } from "jspdf";
import { formatRupiah } from "@/lib/utils/formatRupiah";
import type { Transaction } from "@/types/transaction";

export function downloadEtbpkpPdf(tx: Transaction) {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });

  // Header Samsat Biru
  doc.setFillColor(11, 61, 145);
  doc.rect(0, 0, 210, 34, "F");
  doc.setFillColor(201, 162, 39);
  doc.rect(0, 34, 210, 2.5, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text("SIGNAL+ — e-TBPKP SEMENTARA", 16, 16);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text("Tanda Bukti Pelunasan Kewajiban Pembayaran (Simulasi Edukasi IT Governance)", 16, 24);

  // Status Sah
  doc.setFillColor(220, 252, 231);
  doc.roundedRect(16, 44, 178, 16, 3, 3, "F");
  doc.setTextColor(22, 163, 74);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("STATUS: LUNAS — SAH UNTUK RAZIA & URUSAN MENDADAK (14 HARI)", 22, 54);

  // Detail Table
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(11);
  const rows: Array<[string, string]> = [
    ["Nomor e-TBPKP", tx.eTbpkp?.number || "-"],
    ["Nomor Transaksi", tx.id],
    ["Nama Wajib Pajak", tx.ownerName],
    ["Nomor Polisi", tx.plate],
    ["Kendaraan", tx.vehicleBrand],
    ["Metode Pembayaran", `${tx.payment.method} (${tx.payment.provider.toUpperCase()})`],
    ["Total Dibayar", formatRupiah(tx.bill.total)],
    ["Kurir Pengiriman", `${tx.delivery.courier} (${tx.delivery.option})`],
    ["Nomor Resi", tx.delivery.resi],
    [
      "Berlaku Sampai",
      tx.eTbpkp
        ? new Date(tx.eTbpkp.expiresAt).toLocaleDateString("id-ID", {
            day: "2-digit",
            month: "long",
            year: "numeric",
          })
        : "-",
    ],
  ];

  let y = 72;
  rows.forEach(([label, val]) => {
    doc.setFont("helvetica", "bold");
    doc.text(label, 16, y);
    doc.setFont("helvetica", "normal");
    doc.text(`: ${val}`, 72, y);
    y += 9;
  });

  doc.setDrawColor(226, 232, 240);
  doc.line(16, y + 4, 194, y + 4);

  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(
    "Dokumen ini ditandatangani secara digital (JWT HS256) oleh prototype SIGNAL+.",
    16,
    y + 12
  );
  doc.text(
    "Prototype edukasi IT Governance — bukan dokumen resmi pemerintah.",
    16,
    y + 18
  );

  doc.save(`e-TBPKP-${tx.plate.replace(/\s+/g, "-")}-${tx.id}.pdf`);
}
