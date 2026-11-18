import type { NextConfig } from "next";

/**
 * Standard Vercel deployment — deliberately NOT `output: "export"`.
 * Phase 1 adds /share and /api/og, which must run at request time so that
 * social crawlers (Discord, Reddit, X) receive server-rendered og: tags.
 */
const nextConfig: NextConfig = {
  reactStrictMode: true,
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
