/**
 * The site's language.
 *
 * Spanish is the site, not a translation of it: it is served at the root with
 * no URL prefix, and there is no `/es/`. English is a later phase and will be
 * a parallel route tree under `/en/`, not a `[lang]` segment — the Next
 * internationalisation guide's `[lang]` pattern cannot express routes whose
 * own segment names differ by language (`/cartas/[set]` against
 * `/en/cards/[set]`), and a proxy rewrite would take 774 prerendered pages
 * off static rendering to do it.
 *
 * So this file is small on purpose. It is the one place that knows the site
 * speaks Spanish, which is what makes adding a second locale a change to a
 * handful of files rather than a search for the string "es".
 */

export const LOCALES = ["es"] as const;

export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "es";

/** The `lang` attribute on <html>. Drives screen-reader pronunciation. */
export const HTML_LANG: string = "es";

/**
 * Deliberately no `og:locale`.
 *
 * OpenGraph wants `language_TERRITORY`, so every value available —`es_ES`,
 * `es_MX`, `es_AR` — claims one country. The copy is written as neutral
 * Spanish for Mexico, Spain, Argentina, Colombia and the US, so naming a
 * territory would be a false signal about who the page is for. Omitting the
 * tag says nothing, which is accurate.
 */
export const OG_LOCALE: string | null = null;

/**
 * Spanish date formatting, for anything a reader sees.
 *
 * `es` rather than `es-ES`: the long form differs by country ("5 de diciembre
 * de 2026" is common to all, but `es-ES` lowercases the month where some
 * locales do not), and the neutral tag keeps one rendering everywhere.
 */
export const DATE_LOCALE = "es";

/**
 * Spanish number formatting, for any figure a reader sees.
 *
 * Not cosmetic. Spanish groups thousands with a full stop, and does not group
 * a four-digit number at all: `1,000 Gamerscore` has to read `1000`, and
 * `12,345` has to read `12.345`. Writing the English grouping inside a Spanish
 * sentence is the same class of mistake `formatDate` fixed.
 *
 * Money is left out on purpose. The `$` figures on this site are the amounts
 * the game's own menus show, with their own grouping, so they are quotations
 * rather than numbers we format.
 */
export const NUMBER_LOCALE = "es";

export function formatCount(value: number): string {
  return value.toLocaleString(NUMBER_LOCALE);
}
