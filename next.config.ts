import path from "path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: { unoptimized: true },
  agentRules: false,
  // Рядом с проектом лежит чужой package-lock.json, и Next брал корнем
  // домашнюю папку, поэтому не видел .env.local этой гостиной.
  turbopack: {
    root: path.join(process.cwd()),
  },
};

export default nextConfig;
