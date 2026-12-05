/**
 * The legal pages, in one list.
 *
 * Four places need to agree on this set: the footer column, the cross-links at
 * the foot of each legal page, the sitemap, and the test that checks a site
 * carrying ads can show a reviewer its policies. When the list lived in each of
 * them, adding a page meant remembering four files, and the one everybody
 * forgets is the sitemap.
 *
 * Order is reading order, not importance: privacy first because it is the one
 * people actually come looking for, contact last because it is the exit.
 */

export type LegalPage = {
  path: string;
  /** Footer and cross-link label. Short: it sits in a narrow column. */
  label: string;
};

export const LEGAL_PAGES: readonly LegalPage[] = [
  { path: "/privacy", label: "Privacy" },
  { path: "/cookies", label: "Cookies" },
  { path: "/terms", label: "Terms of use" },
  { path: "/disclaimer", label: "Disclaimer" },
  { path: "/contact", label: "Contact" },
] as const;
