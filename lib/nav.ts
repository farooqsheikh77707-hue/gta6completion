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

export const NAV_SECTIONS: readonly NavSection[] = [
  {
    id: "overview",
    href: "/",
    label: "Overview",
    children: [],
  },
  {
    id: "tracker",
    href: "/gta-6-100-percent-completion",
    label: "100% Tracker",
    children: [
      { href: "/gta-6-100-percent-completion", label: "Official 100%" },
      { href: "/catalogue", label: "Atlas catalogue" },
      { href: "/trophies", label: "Trophies" },
      { href: "/missables", label: "Missables" },
    ],
  },
  {
    id: "database",
    // No /database hub exists yet; the catalogue is the broadest real page.
    // A hub is M4 work, and inventing one now would be an empty page.
    href: "/catalogue",
    label: "Database",
    children: [
      { href: "/catalogue", label: "Catalogue" },
      // The 558 named vehicles, as opposed to the counts the catalogue
      // category tracks. Two different questions, two pages.
      { href: "/vehicles", label: "Vehicles" },
      { href: "/collectibles", label: "Collectibles" },
      // The 480 individual cards, as opposed to the eighteen sets the
      // collectibles category tracks. Two different questions, two pages.
      { href: "/cards", label: "Collectible cards" },
      { href: "/activities", label: "Activities" },
      { href: "/trophies", label: "Trophies" },
    ],
  },
  {
    id: "missions",
    href: "/missions",
    label: "Missions",
    children: [],
  },
  {
    id: "map",
    href: "/map",
    label: "Map",
    children: [
      { href: "/map", label: "Interactive map" },
      { href: "/regions", label: "Regions of Leonida" },
    ],
  },
  {
    id: "guides",
    href: "/how-it-works",
    label: "Guides",
    children: [
      { href: "/stuck-at-99", label: "Stuck at 99%?" },
      { href: "/true-completion", label: "Two different numbers" },
      { href: "/what-next", label: "What next?" },
      { href: "/overlay-setup", label: "Stream overlay" },
      { href: "/how-it-works", label: "How it works" },
    ],
  },
] as const;

/**
 * Which section a path belongs to.
 *
 * Matched on the longest path that fits, so `/requirements/card-sets` lands on
 * the tracker and `/catalogue/vehicles` on the database. `/` is special-cased:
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
      // makes /catalogue resolve to Database rather than depending on the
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
  if (bestId === null && isUnder(path, "/requirements")) return "tracker";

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
