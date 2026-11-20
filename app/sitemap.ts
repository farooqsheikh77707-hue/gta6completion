import type { MetadataRoute } from "next";

import {
  getActivityGroups,
  getCollectibleGroups,
  getManifest,
  getMissionGroups,
  getRequirementGroups,
  getTrophies,
} from "@/lib/content";
import {
  aggregateIsIndexable,
  groupIsIndexable,
  hubIsIndexable,
  missionsPageIsIndexable,
  requirementsPageIsIndexable,
  trophiesPageIsIndexable,
} from "@/lib/indexable";
import { absoluteUrl, SITE_INDEXING_ENABLED } from "@/lib/site-config";

/**
 * Only pages that pass the indexing threshold are listed. Pages that do not
 * carry a noindex tag instead, and are never blocked in robots.txt.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  if (!SITE_INDEXING_ENABLED) return [];

  const manifest = getManifest();
  const lastModified = new Date(`${manifest.updatedAt}T00:00:00Z`);

  const collectibles = getCollectibleGroups();

  const entries: Array<{ path: string; indexable: boolean; priority: number }> =
    [
      { path: "/", indexable: true, priority: 1 },
      // Original explanatory writing, so it does not depend on item counts.
      { path: "/how-it-works", indexable: true, priority: 0.5 },
      {
        path: "/gta-6-100-percent-completion",
        indexable: requirementsPageIsIndexable(getRequirementGroups())
          .indexable,
        priority: 0.95,
      },
      {
        path: "/trophies",
        indexable: trophiesPageIsIndexable(getTrophies()).indexable,
        priority: 0.8,
      },
      {
        path: "/missions",
        indexable: missionsPageIsIndexable(getMissionGroups()).indexable,
        priority: 0.9,
      },
      {
        path: "/collectibles",
        indexable: hubIsIndexable(collectibles).indexable,
        priority: 0.9,
      },
      {
        path: "/activities",
        indexable: aggregateIsIndexable(getActivityGroups()).indexable,
        priority: 0.8,
      },
      ...collectibles.map((group) => ({
        path: `/collectibles/${group.slug}`,
        indexable: groupIsIndexable(group).indexable,
        priority: 0.7,
      })),
    ];

  return entries
    .filter((entry) => entry.indexable)
    .map((entry) => ({
      url: absoluteUrl(entry.path),
      lastModified,
      changeFrequency: "daily" as const,
      priority: entry.priority,
    }));
}
