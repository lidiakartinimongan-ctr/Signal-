import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.signalplus.app",
  appName: "SIGNAL+",
  webDir: "out",
  backgroundColor: "#0B3D91",
  server: {
    androidScheme: "https",
    // Saat dev, uncomment untuk live reload:
    // url: 'http://192.168.1.10:3000',
    // cleartext: true,
  },
  android: {
    allowMixedContent: false,
  },
};

export default config;
