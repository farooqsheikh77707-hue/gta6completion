import type { MetadataRoute } from "next";

import { absoluteUrl } from "@/lib/site-config";

/**
 * Nothing is ever disallowed here.
 *
 * Pages that have not earned indexing carry a `noindex` meta tag, and Google
 * can only act on that if it is allowed to crawl the page and read it. The
 * one exception is /share, which is phase 1, read-only and noindexed for the
 * same reason — by meta tag, not by a crawl block.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/" }],
    sitemap: absoluteUrl("/sitemap.xml"),
    host: absoluteUrl("/"),
  };
}
