import type { Metadata } from "next";

import { absoluteUrl, SITE_INDEXING_ENABLED, siteConfig } from "./site-config";
import type { TrackedGroup } from "./types";

/**
 * Indexing rules, in one place.
 *
 * A page that has not earned indexing gets a `noindex` meta tag and is kept
 * out of the sitemap, but stays crawlable. robots.txt never blocks anything:
 * a blocked page is one whose noindex Google can never read.
 */

export type PageMetaInput = {
  title: string;
  description: string;
  /** Route path, e.g. "/collectibles". */
  path: string;
  /** Whether this page's content passes the threshold in lib/indexable.ts. */
  indexable: boolean;
};

export function buildPageMetadata({
  title,
  description,
  path,
  indexable,
}: PageMetaInput): Metadata {
  // The whole-site switch wins: nothing is indexed until it is flipped on.
  const index = SITE_INDEXING_ENABLED && indexable;

  return {
    title,
    description,
    alternates: { canonical: absoluteUrl(path) },
    robots: { index, follow: true },
    openGraph: {
      title,
      description,
      url: absoluteUrl(path),
      siteName: siteConfig.brand,
      type: "website",
    },
  };
}

/** Home page title keeps "(Updated <date>)" while content changes daily. */
export function homeTitle(updatedAt: string): string {
  const base = "GTA 6 100% Completion Tracker & Checklist";
  if (!siteConfig.showUpdatedInHomeTitle) return base;
  return `${base} (Updated ${formatDate(updatedAt)})`;
}

export function formatDate(isoDate: string): string {
  const parsed = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return isoDate;

  return parsed.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

/**
 * The tracker itself: a free, browser-based tool with no account. Only claimed
 * on the home page, and only states things that are actually true of it.
 */
export function webApplicationJsonLd(
  description: string,
): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: `${siteConfig.brand} — GTA 6 100% Completion Tracker`,
    url: absoluteUrl("/"),
    applicationCategory: "UtilitiesApplication",
    operatingSystem: "Any",
    browserRequirements: "Requires JavaScript",
    description,
    isAccessibleForFree: true,
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
    },
  };
}

/** Breadcrumbs for anything below the home page. */
export function breadcrumbJsonLd(
  trail: ReadonlyArray<{ name: string; path: string }>,
): Record<string, unknown> | null {
  if (trail.length === 0) return null;

  const crumbs = [{ name: "Home", path: "/" }, ...trail];

  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((crumb, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: crumb.name,
      item: absoluteUrl(crumb.path),
    })),
  };
}

/**
 * ItemList structured data for a checklist page.
 *
 * Spoiler items are left out on purpose: the visible page hides their names,
 * so putting them in a search snippet would break the same promise.
 */
export function itemListJsonLd(
  name: string,
  path: string,
  groups: readonly TrackedGroup[],
): Record<string, unknown> | null {
  const names = groups
    .flatMap((group) => group.items)
    .filter((item) => item.status === "active" && !item.spoiler)
    .map((item) => item.name);

  if (names.length === 0) return null;

  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name,
    url: absoluteUrl(path),
    numberOfItems: names.length,
    itemListElement: names.map((itemName, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: itemName,
    })),
  };
}
