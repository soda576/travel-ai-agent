import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

declare const process: { env: Record<string, string | undefined> };

const explicitEnvFile = process.env.TRAVEL_ENV_FILE;
const explicitEnvDir = explicitEnvFile?.replace(/[\\/]([^\\/]+)$/, "") || undefined;

export default defineConfig({
  envDir: explicitEnvDir,
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("@supabase")) return "supabase";
          if (id.includes("react-router-dom")) return "router";
          return undefined;
        },
      },
    },
  },
});
