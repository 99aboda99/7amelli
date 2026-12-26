import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.hameli.downloader",
  appName: "Hameli",
  webDir: "dist",
  server: {
    androidScheme: "https",
  },
};

export default config;
