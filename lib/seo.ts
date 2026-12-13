import type { Metadata } from "next";
import { displayName } from "./display-name";
import { fill, ui } from "./ui";

import { DATE_LOCALE, HTML_LANG } from "./locale";
import { awaitingTranslation, PATHS } from "./paths";
import { absoluteUrl, SITE_INDEXING_ENABLED, siteConfig } from "./site-config";
import {
  faqId,
  GAME_ID,
  standaloneBreadcrumbJsonLd,
  WEBSITE_ID,
  webPageId,
} from "./structured-data";
import type { BreadcrumbTrail } from "./structured-data";
import type { TrackedGroup } from "./types";
import { missionName } from "./mission-names";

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
  /** Route path, e.g. "/coleccionables". */
  path: string;
  /** Whether this page's content passes the threshold in lib/indexable.ts. */
  indexable: boolean;
  /**
   * A card drawn for this page alone, in place of the site-wide one.
   *
   * Built from `vehicleCardImage` and friends — never a photograph. We have
   * no licence to publish Rockstar's artwork or another site's screenshots,
   * and we have not played the game, so there is nothing of our own to
   * photograph. What there is, is our own data, which a generated card can
   * carry.
   */
  image?: ShareImage;
};

export type ShareImage = {
  url: string;
  width: number;
  height: number;
  alt: string;
};

/**
 * Google truncates a description around 155–160 characters on mobile, so
 * anything past that is written for nobody. Several pages take their
 * description from a category blurb, which is written to be read on the page
 * and is often longer, so the clip happens here rather than being a rule each
 * page has to remember.
 *
 * It ends on a sentence where it can, and on a word otherwise: a description
 * cut mid-word reads as broken, and that is what people judge the page by.
 */
export const DESCRIPTION_LIMIT = 160;

export function clipDescription(
  description: string,
  limit: number = DESCRIPTION_LIMIT,
): string {
  const text = description.trim().replace(/\s+/g, " ");
  if (text.length <= limit) return text;

  const head = text.slice(0, limit);

  // Prefer a sentence end, but only if it leaves a description worth having.
  const sentenceEnd = Math.max(
    head.lastIndexOf(". "),
    head.lastIndexOf("? "),
    head.lastIndexOf("! "),
  );
  if (sentenceEnd >= limit * 0.6) return head.slice(0, sentenceEnd + 1);

  const wordEnd = head.lastIndexOf(" ");
  return `${head.slice(0, wordEnd > 0 ? wordEnd : limit).trimEnd()}…`;
}

/**
 * The site-wide share card, drawn by app/opengraph-image.tsx from our own
 * tokens — no third-party artwork. Still the default for every page that has
 * nothing more specific to say.
 *
 * Pages that do have something specific pass `image` instead. The 558 vehicle
 * pages were the reason that became worth doing: a link to one car and a link
 * to another are not the same thing, and sharing both produced the same
 * picture.
 */
const SHARE_IMAGE: ShareImage = {
  url: absoluteUrl("/opengraph-image"),
  width: 1200,
  height: 630,
  alt: ui.share.defaultImageAlt,
};

/**
 * A card for one vehicle, drawn by /api/og from the same data the page shows.
 *
 * Not a photograph of the car, and the alt text does not pretend otherwise.
 * There is no photograph we may publish: Take-Two's policy covers
 * non-commercial fan use with takedown rights reserved, lifting another
 * site's screenshots is the thing our own footer promises we do not do, and
 * we have not played the game. So the card carries what we do have — the
 * name, what it is, and where it has been reported.
 */
export function vehicleCardImage(
  kind: "base" | "standout",
  slug: string,
  name: string,
): ShareImage {
  return {
    url: absoluteUrl(`/api/og?vehicle=${kind}/${encodeURIComponent(slug)}`),
    width: 1200,
    height: 630,
    alt: fill(ui.share.vehicleImageAlt, { name }),
  };
}

export function buildPageMetadata({
  title,
  description,
  path,
  indexable,
  image = SHARE_IMAGE,
}: PageMetaInput): Metadata {
  // The whole-site switch wins: nothing is indexed until it is flipped on.
  // A page whose copy is still English cannot be indexed on a Spanish site at
  // all — see awaitingTranslation() for why that is a correctness rule and not
  // a preference.
  const index =
    SITE_INDEXING_ENABLED && indexable && !awaitingTranslation(path);
  const clipped = clipDescription(description);

  return {
    title,
    description: clipped,
    alternates: { canonical: absoluteUrl(path) },
    robots: { index, follow: true },
    openGraph: {
      title,
      description: clipped,
      url: absoluteUrl(path),
      siteName: siteConfig.brand,
      type: "website",
      images: [image],
    },
    // Both the image and the card type are named explicitly. Next's
    // file-based opengraph-image convention injects og:image on its own only
    // when a page does not declare `openGraph` at all — and every page here
    // does, so relying on the convention silently produced no og:image.
    // Verified in the built HTML, not assumed.
    twitter: {
      card: "summary_large_image",
      title,
      description: clipped,
      images: [image],
    },
  };
}

/**
 * FAQPage structured data.
 *
 * Google only honours this when the markup matches the visible questions and
 * answers, so callers must build both from one array rather than writing the
 * copy twice. The answer is plain text on purpose: any link in the rendered
 * version is extra, not part of the answer.
 *
 * It no longer earns a rich result. Google stopped showing FAQ rich results in
 * Search on 7 May 2026, and is removing the Search Console report behind them.
 * This stays for two reasons that survive that change: the type is still valid
 * and still parsed as a description of the page's content, and an answer
 * engine quoting the site is reading exactly this shape. What it must not do
 * is be mistaken for a ranking feature, so: it is not one.
 *
 * `inLanguage` is new. The questions are Spanish and nothing in the markup
 * said so, which for a page whose whole value is its answers is the one
 * property worth having.
 *
 * `path` is how this block stops being an island. Without it the FAQ was a
 * free-floating document: 615 pages each served one, and not one of them said
 * which page it belonged to. With it, the node gets a stable `@id` and an
 * `isPartOf` pointing at the page's own `WebPage`, which is the join. It stays
 * optional because `Faq` has callers on pages that do not yet pass a path, and
 * an FAQ with no `@id` is worse than this one but not invalid.
 */
export function faqJsonLd(
  entries: readonly { q: string; a: string }[],
  path?: string,
) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    ...(path === undefined
      ? {}
      : { "@id": faqId(path), isPartOf: { "@id": webPageId(path) } }),
    inLanguage: HTML_LANG,
    mainEntity: entries.map((entry) => ({
      "@type": "Question",
      name: entry.q,
      acceptedAnswer: { "@type": "Answer", text: entry.a },
    })),
  };
}

/**
 * The home page title, naming the three things the site is.
 *
 * It used to be "GTA 6 100% Completion Tracker & Checklist (Nov 2026)" —
 * one job, plus a freshness signal. The content audit's reading is that the
 * homepage should carry the brand and the full utility rather than compete
 * for a single keyword that the dedicated pages target better: /mapa owns
 * "GTA 6 map", /cartas owns the card queries, and the requirement pages own
 * the 100% long tail. So the homepage names tracker, map and database
 * together.
 *
 * The Spanish is 63 characters, against a budget of 65, so the "(nov 2026)"
 * suffix still does not fit — it would add 11. That is a real loss of a
 * freshness cue and the reason `showUpdatedInHomeTitle` is off rather than
 * deleted: shorten the base title and the date comes back. The date still
 * appears in the page's own "last verified" line and in the sitemap's
 * lastmod, which is where crawlers actually read it.
 *
 * "mapa interactivo" is the Spanish phrasing the results use — both GTABase
 * and VidaExtra lead their GTA 6 map pages with it — and it is the one term
 * the homepage can win that the dedicated pages are not already targeting.
 * The en dash became a colon: Spanish results punctuate titles that way, and
 * it buys two characters.
 */
export function homeTitle(updatedAt: string): string {
  const base =
    "GTA 6 Completion Atlas: mapa interactivo y seguimiento del 100%";
  if (!siteConfig.showUpdatedInHomeTitle) return base;

  const parsed = new Date(`${updatedAt}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return base;

  const month = parsed.toLocaleDateString(DATE_LOCALE, {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });

  return `${base} (${month})`;
}

export function formatDate(isoDate: string): string {
  const parsed = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return isoDate;

  return parsed.toLocaleDateString(DATE_LOCALE, {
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
    "@id": `${absoluteUrl(PATHS.home)}/#tracker`,
    name: `${siteConfig.brand}: seguimiento del 100% de GTA 6`,
    url: absoluteUrl(PATHS.home),
    applicationCategory: "UtilitiesApplication",
    operatingSystem: "Any",
    browserRequirements: "Requires JavaScript",
    description,
    inLanguage: HTML_LANG,
    /*
     * The three references that make this part of the graph rather than a
     * fourth loose object on the home page: the tool belongs to the site, it
     * is about the game, and it is the thing the home page is primarily for.
     */
    isPartOf: { "@id": WEBSITE_ID },
    about: { "@id": GAME_ID },
    mainEntityOfPage: { "@id": webPageId(PATHS.home) },
    isAccessibleForFree: true,
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
    },
  };
}

/**
 * Breadcrumbs for anything below the home page.
 *
 * Now a thin delegation to `lib/structured-data.ts`, which is where the trail
 * is actually built. Two things were wrong with the version this replaces, and
 * only one of them was cosmetic.
 *
 * The first crumb was the literal `"Home"`. That is English, on every page of
 * a Spanish site, inside the single piece of markup whose entire purpose is to
 * supply text a search engine may print — so it was both the most visible
 * English left on the site and the hardest to notice, because no page renders
 * it and no scanner reads JSON-LD.
 *
 * The second: it emitted a `BreadcrumbList` with no `@id`, so the breadcrumb
 * and the page it described were two unrelated objects.
 *
 * The `@id` needs the page's own path, and the signature did not have one —
 * but it does not need a new argument either. A breadcrumb ends at the page it
 * belongs to, which is true of all 25 call sites and is what a breadcrumb
 * means. So the path is read off the last crumb rather than passed in beside
 * it, where the two could disagree.
 */
export function breadcrumbJsonLd(
  trail: BreadcrumbTrail,
): Record<string, unknown> | null {
  if (trail.length === 0) return null;
  return standaloneBreadcrumbJsonLd(trail[trail.length - 1].path, trail);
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
    .map((item) => displayName(missionName(item)));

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

/**
 * ItemList structured data from names the caller has already prepared.
 *
 * Cards are not tracked items, so they have no `TrackedGroup` to pass to
 * `itemListJsonLd`. The caller is responsible for having applied the same
 * spoiler rule the visible page applies — which for cards means using the
 * spoiler-free wording, never omitting the card, since a collectibles page
 * that silently drops an entry is worse than one that softens a sentence.
 */
export function nameListJsonLd(
  name: string,
  path: string,
  names: readonly string[],
): Record<string, unknown> | null {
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
