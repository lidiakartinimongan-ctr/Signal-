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
        sans: ["var(--font-inter)", "Inter", "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["var(--font-jetbrains-mono)", "JetBrains Mono", "ui-monospace", "monospace"],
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
