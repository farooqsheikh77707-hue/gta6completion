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
 * Vercel Web Analytics: page views counted without cookies or an identifier.
 *
 * Added December 2026 because Google Tag Manager runs with consent denied by
 * default, so GA4 sees most visits only as anonymous pings and its visitor
 * counts are partial. Vercel's script sets no cookie and stores nothing on the
 * device, so it needs no consent and counts every visit the same way.
 *
 * Keyed on `VERCEL`, which Vercel sets on every build it runs. The script is
 * served from the deployment's own path, which only exists on Vercel, so a
 * build anywhere else must not load it. The privacy page reads this too.
 */
export const VERCEL_ANALYTICS_ENABLED = process.env.VERCEL === "1";

/**
 * Google Tag Manager — the one thing on this site that sets a cookie.
 *
 * Hardcoded rather than read from an env var, for the reason the Search Console
 * token in app/layout.tsx is: the container id is public by design, and an env
 * var that goes missing in production fails silently. Measurement that quietly
 * stopped three weeks ago is worse than measurement that was never switched on,
 * because nothing tells you which of the two you have.
 *
 * Unlike Plausible this is NOT cookieless, so it is gated twice over:
 *
 *   - It only loads in a production build, so `next dev` never reports your own
 *     clicking-about as traffic.
 *   - It never loads on a Vercel preview deployment. Preview builds are
 *     NODE_ENV=production too, so without this check every branch you push
 *     would file itself under the live property. Self-hosted builds, where
 *     NEXT_PUBLIC_VERCEL_ENV is unset, still load it — the rule is "unless we
 *     know this is a preview", not "only if we know this is production".
 *
 * And at runtime it is gated a third time, by the reader: lib/consent.ts sets
 * every Consent Mode signal to denied before gtm.js executes, so the container
 * loads but can store nothing until somebody says yes. See components/
 * ConsentBanner.tsx.
 */
// Annotated `string` rather than left to infer the literal. Without it the
// emptiness check below is a comparison TypeScript knows can never be true,
// and the whole point of the check is that this constant can be blanked to
// switch measurement off without touching anything else.
export const GTM_CONTAINER_ID: string = "GTM-P8T3P3WK";

const VERCEL_ENV = process.env.NEXT_PUBLIC_VERCEL_ENV?.trim() ?? "";

export const GTM_ENABLED =
  GTM_CONTAINER_ID !== "" &&
  process.env.NODE_ENV === "production" &&
  VERCEL_ENV !== "preview";

/**
 * Whether anything on the page can set a cookie once permission is given.
 *
 * The legal pages read this rather than GTM_ENABLED directly, so that adding a
 * second cookie-setting vendor later is one change here instead of a new
 * branch in four paragraphs of Spanish.
 */
export const COOKIES_POSSIBLE = GTM_ENABLED || ADS_ENABLED;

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
export const LEGAL_UPDATED = "2026-12-09";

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
  /*
   * The required disclaimer used to live here, in English, and is now the
   * single Spanish copy in `content/es/ui.json` as `footer.disclaimer`. It was
   * duplicated across both for exactly as long as the legal pages were still
   * English; with those translated there is one statement in one place again,
   * which is the only arrangement where a change to the wording cannot leave
   * half the site saying something else.
   */
} as const;

export function absoluteUrl(path: string): string {
  const suffix = path.startsWith("/") ? path : `/${path}`;
  return `${siteConfig.baseUrl}${suffix === "/" ? "" : suffix}`;
}
