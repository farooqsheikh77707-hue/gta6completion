import type { NextConfig } from "next";

import { RENAMED } from "./lib/paths";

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

  /**
   * The English paths this phase retired.
   *
   * Nothing is indexed yet, so this is not about preserving ranking — it is
   * about links that already exist: the preview deployment has been shared,
   * and a 404 on a URL somebody saved is a worse first impression than a
   * redirect. Generated from `RENAMED` rather than written out, so a route
   * renamed later cannot be redirected to the wrong place or forgotten.
   *
   * `permanent: true` (308) because these moves are permanent. Order is taken
   * from `RENAMED`, longest source first, since Next stops at the first match
   * and `/cards/:set` would otherwise swallow `/cards/safe-codes`.
   */
  async redirects() {
    return RENAMED.map(({ from, to }) => ({
      source: from,
      destination: to,
      permanent: true,
    }));
  },
};

export default nextConfig;
