import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "node:path";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "NEXT_PUBLIC_POCKETBASE_URL");
  return {
    define: {
      "process.env.NEXT_PUBLIC_POCKETBASE_URL": JSON.stringify(env.NEXT_PUBLIC_POCKETBASE_URL),
      "process.env.CINETOGETHER_WINDOWS": JSON.stringify(process.env.TAURI_ENV_PLATFORM ? process.env.TAURI_ENV_PLATFORM === "windows" : process.platform === "win32"),
    },
    plugins: [react(), tailwindcss()],
    resolve: {
      dedupe: ["react", "react-dom"],
      alias: [
        { find: "next/link", replacement: path.resolve("src/desktop/link.tsx") },
        { find: "next/navigation", replacement: path.resolve("src/desktop/navigation.ts") },
        { find: "@/lib/api", replacement: path.resolve("src/desktop/api.ts") },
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
