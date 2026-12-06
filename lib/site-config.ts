/**
 * Single place for brand, URL and SEO switches. Client-safe (no node imports).
 */

function resolveBaseUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (explicit) return explicit.replace(/\/+$/, "");

  const vercel = process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercel) return `https://${vercel.replace(/\/+$/, "")}`;

  return "http://localhost:3000";
}

/**
 * Whole-site noindex, on until it is explicitly switched off.
 * Set SITE_INDEXING=on in the Vercel production environment to go live.
 * Anything other than the exact string "on" keeps the site out of the index.
 */
export const SITE_INDEXING_ENABLED = process.env.SITE_INDEXING === "on";

/**
 * Whether ad serving is actually switched on.
 *
 * The legal pages read this so they describe the site as it is. Google's
 * AdSense policies require the advertising and cookie disclosures to be
 * published before ads run, but a policy written in the present tense while no
 * ad has ever loaded is a false statement of fact on a page whose only job is
 * to be true. So the disclosures are always present and the tense follows this
 * flag: what Google will do once ads are on, or what it is doing now.
 *
 * Set NEXT_PUBLIC_ADSENSE_CLIENT to the publisher id (ca-pub-…) when ads go
 * live. Nothing else in the site reads it yet — turning ads on is a separate
 * job from describing them honestly.
 */
export const ADSENSE_CLIENT =
  process.env.NEXT_PUBLIC_ADSENSE_CLIENT?.trim() ?? "";
export const ADS_ENABLED = ADSENSE_CLIENT !== "";

/**
 * Whether the cookieless analytics script is actually loaded.
 *
 * Same reasoning as ADS_ENABLED: the privacy page has to say what the site
 * does, and app/layout.tsx only injects the Plausible script when this is set.
 * A policy describing a measurement tool that is not on the page is as wrong
 * as one that omits a tool that is.
 */
export const PLAUSIBLE_DOMAIN =
  process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN?.trim() ?? "";
export const ANALYTICS_ENABLED = PLAUSIBLE_DOMAIN !== "";

/**
 * Where a reader can reach a human.
 *
 * AdSense review expects a working contact route, and so does anybody wanting
 * a correction. Deliberately an env var with no default: publishing an address
 * that bounces is worse than saying there is none yet, and the owner's
 * personal address is not something this file gets to decide.
 */
export const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim() ?? "";

/**
 * The law the terms run under, and the name the site publishes as.
 *
 * Both are unset by default because neither can be guessed. A terms page
 * naming the wrong jurisdiction is worse than one that says the detail is
 * still being settled.
 */
export const LEGAL_ENTITY = process.env.NEXT_PUBLIC_LEGAL_ENTITY?.trim() ?? "";
export const LEGAL_JURISDICTION =
  process.env.NEXT_PUBLIC_LEGAL_JURISDICTION?.trim() ?? "";

/** When the legal pages last changed. Bump by hand when you edit them. */
export const LEGAL_UPDATED = "2026-12-05";

/**
 * The brand deliberately avoids "Rockstar" and the official logo. "GTA 6" is
 * used descriptively in page titles only, never as the brand.
 * Changing this one string rebrands the site.
 */
export const siteConfig = {
  brand: "Completion Atlas",
  baseUrl: resolveBaseUrl(),
  /**
   * Whether to append "(<Mon Year>)" to the home page title.
   *
   * Off since the title became "GTA 6 Completion Atlas – 100% Tracker,
   * Interactive Map & Database", which is already the full 65 characters a
   * search result shows. Turning this on would push the date past the cut and
   * take "& Database" with it. Shorten the base title in lib/seo.ts first if
   * the freshness cue is wanted back.
   */
  showUpdatedInHomeTitle: false,
  /**
   * The required disclaimer, in English.
   *
   * There is now a Spanish one too, in `content/es/ui.json` as
   * `footer.disclaimer`, and the footer uses that. This one is still here
   * because the four legal pages that render it are still in English. That is
   * two copies of the same statement, which is one too many: delete this and
   * point those pages at the dictionary as part of translating them. Until
   * then, a change to the wording has to be made in both places.
   */
  disclaimer:
    "Unofficial fan-made tool. Not affiliated with or endorsed by Rockstar Games or Take-Two Interactive.",
} as const;

export function absoluteUrl(path: string): string {
  const suffix = path.startsWith("/") ? path : `/${path}`;
  return `${siteConfig.baseUrl}${suffix === "/" ? "" : suffix}`;
}
