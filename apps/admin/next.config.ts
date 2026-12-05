import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Общий пакет с типами и валидацией лежит в монорепо как исходники TypeScript.
  transpilePackages: ["@repo/shared"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
