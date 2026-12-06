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

import { ui } from "./ui";

export type LegalPage = {
  path: string;
  /** Footer and cross-link label. Short: it sits in a narrow column. */
  label: string;
};

/*
 * Labels are Spanish; the pages themselves are not yet.
 *
 * That is a deliberate interim state, not an oversight. The paths are listed
 * in `awaitingTranslation()` in lib/paths.ts, so none of them can be indexed
 * while their copy is English, and a Spanish label on a Spanish site is the
 * right half of the job to do first — the footer has to read as one language.
 * Translating the five page bodies is the next phase's first task.
 */
export const LEGAL_PAGES: readonly LegalPage[] = [
  { path: "/privacy", label: ui.legal.privacy },
  { path: "/cookies", label: ui.legal.cookies },
  { path: "/terms", label: ui.legal.terms },
  { path: "/disclaimer", label: ui.legal.disclaimer },
  { path: "/contact", label: ui.legal.contact },
] as const;
