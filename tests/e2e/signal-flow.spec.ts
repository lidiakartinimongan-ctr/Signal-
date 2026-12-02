import { expect, test } from "@playwright/test";

test.describe("SIGNAL+ Terbarukan — Keamanan & Alur Utama", () => {
  test("Halaman login & register tampil dengan form autentikasi", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByText("Masuk Akun SIGNAL+")).toBeVisible();
    await expect(page.getByLabel("Email")).toBeVisible();
    await expect(page.getByLabel("Kata Sandi")).toBeVisible();
  });

  test("Endpoint terproteksi menolak akses tanpa Bearer token (401)", async ({ request }) => {
    const txRes = await request.get("/api/transactions");
    expect(txRes.status()).toBe(401);

    const dsRes = await request.post("/api/pengajuan", { data: {} });
    expect(dsRes.status()).toBe(401);

    const adminRes = await request.get("/api/admin/sla");
    expect(adminRes.status()).toBe(401);

    const ticketRes = await request.get("/api/tickets");
    expect(ticketRes.status()).toBe(401);

    const profileRes = await request.patch("/api/profile", { data: {} });
    expect(profileRes.status()).toBe(401);

    const chatRes = await request.get("/api/chat");
    expect(chatRes.status()).toBe(401);

    const presenceRes = await request.get("/api/chat/presence");
    expect(presenceRes.status()).toBe(401);

    const lookupRes = await request.post("/api/cek-kendaraan", { data: {} });
    expect(lookupRes.status()).toBe(401);

    const vehRes = await request.get("/api/vehicles");
    expect(vehRes.status()).toBe(401);
  });

  test("API Webhook Palsu (Signature Salah) Ditolak 401", async ({ request }) => {
    const res = await request.post("/api/webhook/midtrans", {
      data: {
        order_id: "20261201000001",
        status_code: "200",
        gross_amount: "258500",
        transaction_status: "settlement",
        payment_type: "dana",
        signature_key: "forged-invalid-signature-key",
      },
    });
    expect(res.status()).toBe(401);
  });
});
