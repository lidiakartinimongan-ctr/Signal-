/** @type {import('next').NextConfig} */
const isCapacitorExport = process.env.CAPACITOR_EXPORT === "true";

const nextConfig = {
  reactStrictMode: true,
  ...(isCapacitorExport ? { output: "export", images: { unoptimized: true } } : {}),
  async headers() {
    if (isCapacitorExport) return [];
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
          {
            key: "Content-Security-Policy",
            value:
              "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' https://app.sandbox.midtrans.com https://*.midtrans.com https://apis.google.com https://www.gstatic.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob: https:; connect-src 'self' https://*.googleapis.com https://*.firebaseio.com https://*.firebaseapp.com https://*.cloudfunctions.net wss://*.firebaseio.com https://*.midtrans.com https://app.sandbox.midtrans.com https://api.sandbox.midtrans.com https://simulator.sandbox.midtrans.com http://localhost:* http://127.0.0.1:*; frame-src 'self' https://app.sandbox.midtrans.com https://simulator.sandbox.midtrans.com https://*.midtrans.com https://*.firebaseapp.com https://accounts.google.com;",
          },
        ],
      },
    ];
  },
};

module.exports = nextConfig;
