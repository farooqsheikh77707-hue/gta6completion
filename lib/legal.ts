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

import { PATHS } from "./paths";
import { ui } from "./ui";

export type LegalPage = {
  path: string;
  /** Footer and cross-link label. Short: it sits in a narrow column. */
  label: string;
};

export const LEGAL_PAGES: readonly LegalPage[] = [
  { path: PATHS.privacy, label: ui.legal.privacy },
  { path: PATHS.cookies, label: ui.legal.cookies },
  { path: PATHS.terms, label: ui.legal.terms },
  { path: PATHS.disclaimer, label: ui.legal.disclaimer },
  { path: PATHS.contact, label: ui.legal.contact },
] as const;
