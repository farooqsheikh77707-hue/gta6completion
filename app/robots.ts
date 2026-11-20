import type { MetadataRoute } from "next";

import { SITEMAP_SECTIONS } from "@/lib/sitemap-entries";
import { absoluteUrl } from "@/lib/site-config";

/**
 * Nothing is ever disallowed here.
 *
 * Pages that have not earned indexing carry a `noindex` meta tag, and Google
 * can only act on that if it is allowed to crawl the page and read it. The
 * one exception is /share, which is phase 1, read-only and noindexed for the
 * same reason — by meta tag, not by a crawl block.
 *
 * Both the complete sitemap and the per-type ones are advertised. The protocol
 * allows several Sitemap lines, and the overlap is deliberate: the complete
 * file is the one already submitted, the split files are what make coverage
 * reporting legible per entity type.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/" }],
    sitemap: [
      absoluteUrl("/sitemap.xml"),
      ...SITEMAP_SECTIONS.map((section) =>
        absoluteUrl(`/sitemaps/${section.id}.xml`),
      ),
    ],
    host: absoluteUrl("/"),
  };
}
