import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@prisma/client", "prisma", "node-edge-tts", "ws"],
};

export default nextConfig;
