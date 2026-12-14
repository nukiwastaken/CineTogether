import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "node:path";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), ["NEXT_PUBLIC_FIREBASE_", "NEXT_PUBLIC_SUPABASE_URL"]);
  return {
    define: {
      "process.env.NEXT_PUBLIC_SUPABASE_URL": JSON.stringify(env.NEXT_PUBLIC_SUPABASE_URL ?? ""),
      // Pass only the build mode to React, never the path or its contents.
      "process.env.CINETOGETHER_FAMILY": JSON.stringify(process.env.CINETOGETHER_FAMILY_KEY_FILE ? "1" : "0"),
      "process.env.CINETOGETHER_WINDOWS": JSON.stringify(process.env.TAURI_ENV_PLATFORM ? process.env.TAURI_ENV_PLATFORM === "windows" : process.platform === "win32"),
      ...Object.fromEntries(
        ["API_KEY", "AUTH_DOMAIN", "PROJECT_ID", "APP_ID", "STORAGE_BUCKET", "USE_EMULATORS"].map((key) => {
          const name = `NEXT_PUBLIC_FIREBASE_${key}`;
          return [`process.env.${name}`, JSON.stringify(env[name] ?? "")];
        }),
      ),
    },
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: [
        { find: "next/link", replacement: path.resolve("src/desktop/link.tsx") },
        { find: "next/navigation", replacement: path.resolve("src/desktop/navigation.ts") },
        { find: "@/lib/tmdb-transport", replacement: path.resolve("src/desktop/tmdb-transport.ts") },
        { find: "@/lib/wikidata-transport", replacement: path.resolve("src/desktop/wikidata-transport.ts") },
        { find: "@", replacement: path.resolve("src") },
      ],
    },
    clearScreen: false,
    server: { port: 1420, strictPort: true, host: "127.0.0.1" },
    build: { outDir: "dist", target: "safari15" },
  };
});
