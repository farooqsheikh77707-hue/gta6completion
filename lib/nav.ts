/**
 * The navigation model, as plain data so it can be tested without React.
 *
 * Before M2 this was 13 flat items in a horizontally scrolling row, which on
 * desktop was a cramped single line and on mobile a scroller with no hint
 * that anything lay off to the right. The hierarchy below is six primary
 * sections, each with its own secondary row.
 *
 * Two rules this file exists to protect:
 *
 *  1. No route may lose its entry point. Every page that was reachable from
 *     the old nav is still reachable here, which `tests/nav.test.ts` asserts
 *     against an explicit list rather than trusting a reading of this file.
 *  2. A database section appears only when it has records. Characters,
 *     weapons, animals, locations, businesses and secrets are deliberately
 *     absent: the dataset holds totals for some of them and no individual
 *     records for any, and a nav entry promising a database that does not
 *     exist is worse than no entry. See docs/ui-ux/current-state-audit.md §5.
 *
 *     Vehicles were on that list until 277 base models and 281 standout
 *     one-offs arrived with names and sources behind each. The rule did not
 *     change; the data did.
 */

import { PATHS } from "./paths";
import { ui } from "./ui";

export type NavLink = {
  href: string;
  label: string;
};

export type NavSection = {
  id: string;
  /** Where the primary item itself goes. Always a real page. */
  href: string;
  label: string;
  /** Shown as the secondary row when this section is current. */
  children: readonly NavLink[];
};

const { sections, links } = ui.nav;

export const NAV_SECTIONS: readonly NavSection[] = [
  {
    id: "overview",
    href: PATHS.home,
    label: sections.overview,
    children: [],
  },
  {
    id: "tracker",
    href: PATHS.completion,
    label: sections.tracker,
    children: [
      { href: PATHS.completion, label: links.official100 },
      { href: PATHS.catalogue, label: links.catalogue },
      { href: PATHS.trophies, label: links.trophies },
      { href: PATHS.missables, label: links.missables },
    ],
  },
  {
    id: "database",
    // No /database hub exists yet; the catalogue is the broadest real page.
    // A hub is M4 work, and inventing one now would be an empty page.
    href: PATHS.catalogue,
    label: sections.database,
    children: [
      { href: PATHS.catalogue, label: links.catalogueShort },
      // The 558 named vehicles, as opposed to the counts the catalogue
      // category tracks. Two different questions, two pages.
      { href: PATHS.vehicles, label: links.vehicles },
      // The 281 one-offs. They were a child page of /vehiculos until Spanish
      // moved them to their own top-level route, and a top-level route with
      // 281 pages under it belongs in the nav rather than only in body links.
      { href: PATHS.rareCars, label: links.rareCars },
      { href: PATHS.collectibles, label: links.collectibles },
      // The 480 individual cards, as opposed to the eighteen sets the
      // collectibles category tracks. Two different questions, two pages.
      { href: PATHS.cards, label: links.cards },
      { href: PATHS.activities, label: links.activities },
      { href: PATHS.trophies, label: links.trophies },
    ],
  },
  {
    id: "missions",
    href: PATHS.missions,
    label: sections.missions,
    children: [],
  },
  {
    id: "map",
    href: PATHS.map,
    label: sections.map,
    children: [
      { href: PATHS.map, label: links.map },
      { href: PATHS.regions, label: links.regions },
    ],
  },
  {
    id: "guides",
    href: PATHS.howItWorks,
    label: sections.guides,
    children: [
      // The dated writing, first: it is what changes from one visit to the
      // next, so it is what a returning reader is looking for here.
      { href: PATHS.guides, label: links.guides },
      { href: PATHS.news, label: links.news },
      { href: PATHS.stuckAt99, label: links.stuckAt99 },
      { href: PATHS.trueCompletion, label: links.trueCompletion },
      { href: PATHS.whatNext, label: links.whatNext },
      { href: PATHS.overlaySetup, label: links.overlaySetup },
      { href: PATHS.howItWorks, label: links.howItWorks },
    ],
  },
] as const;

/**
 * Which section a path belongs to.
 *
 * Matched on the longest path that fits, so `/requisitos/card-sets` lands on
 * the tracker and `/catalogo/vehicles` on the database. `/` is special-cased:
 * as a prefix it matches everything.
 */
export function activeSectionId(pathname: string): string | null {
  const path = normalise(pathname);

  if (path === "/") return "overview";

  let bestId: string | null = null;
  let bestScore = 0;

  for (const section of NAV_SECTIONS) {
    const candidates = [section.href, ...section.children.map((c) => c.href)];

    for (const candidate of candidates) {
      if (candidate === "/") continue;
      if (!isUnder(path, candidate)) continue;

      // Longest match wins. Two sections can list the same page — trophies
      // are both a completion system and a database — so a section whose own
      // href is this page outranks one that merely cross-links to it. That
      // makes /catalogo resolve to Database rather than depending on the
      // order of this array.
      const score = candidate.length * 2 + (candidate === section.href ? 1 : 0);

      if (score > bestScore) {
        bestScore = score;
        bestId = section.id;
      }
    }
  }

  // Requirement detail pages belong to the tracker, and share the prefix of
  // nothing in the nav.
  if (bestId === null && isUnder(path, "/requisitos")) return "tracker";

  return bestId;
}

/** True when `href` is the page being viewed, or an ancestor of it. */
export function isActiveLink(pathname: string, href: string): boolean {
  const path = normalise(pathname);
  if (href === "/") return path === "/";
  return isUnder(path, href);
}

function isUnder(path: string, base: string): boolean {
  return path === base || path.startsWith(`${base}/`);
}

/** Trailing slashes and empty strings both mean the homepage. */
function normalise(pathname: string): string {
  if (!pathname || pathname === "") return "/";
  const trimmed = pathname.replace(/\/+$/, "");
  return trimmed === "" ? "/" : trimmed;
}
