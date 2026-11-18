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
 * The brand deliberately avoids "Rockstar" and the official logo. "GTA 6" is
 * used descriptively in page titles only, never as the brand.
 * Changing this one string rebrands the site.
 */
export const siteConfig = {
  brand: "Completion Atlas",
  baseUrl: resolveBaseUrl(),
  /**
   * Keep "(Updated <date>)" in the home page title while content changes
   * daily; set to false once updates slow down.
   */
  showUpdatedInHomeTitle: true,
  disclaimer:
    "Unofficial fan-made tool. Not affiliated with or endorsed by Rockstar Games or Take-Two Interactive.",
} as const;

export function absoluteUrl(path: string): string {
  const suffix = path.startsWith("/") ? path : `/${path}`;
  return `${siteConfig.baseUrl}${suffix === "/" ? "" : suffix}`;
}
