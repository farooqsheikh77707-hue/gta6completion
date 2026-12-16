import type { MetadataRoute } from "next";

import { getManifest } from "@/lib/content";
import { indexableEntries } from "@/lib/sitemap-entries";
import { absoluteUrl, SITE_INDEXING_ENABLED } from "@/lib/site-config";

/**
 * The complete sitemap, kept at its original URL so the submission in Search
 * Console keeps working. The per-type files under /sitemaps/<type>.xml list
 * the same URLs split up, which is what makes per-type coverage reporting
 * readable; duplication across sitemaps is allowed by the protocol.
 *
 * Only pages that pass their indexing threshold are listed. Pages that have
 * not carry a `noindex` tag instead, and are never blocked in robots.txt.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  if (!SITE_INDEXING_ENABLED) return [];

  const manifest = getManifest();
  const lastModified = new Date(`${manifest.updatedAt}T00:00:00Z`);

  return indexableEntries().map((entry) => ({
    url: absoluteUrl(entry.path),
    lastModified: entry.lastModified
      ? new Date(entry.lastModified)
      : lastModified,
    changeFrequency: "daily" as const,
    priority: entry.priority,
  }));
}
