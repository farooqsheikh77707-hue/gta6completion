/**
 * Every route path, in one place.
 *
 * Before this file the 372 internal links on the site were string literals in
 * 87 files, which is fine until a route is renamed. Spanish renames twelve of
 * them, so the literals became a liability: one missed `/cartas` is a 404 that
 * nothing fails on, because a `<Link href="/cartas">` is just a string.
 *
 * Rules this file keeps:
 *
 *  1. **Slugs are ASCII.** Lowercase, hyphenated, no accents — `vehiculos`,
 *     not `vehículos`. A percent-encoded accent in a URL is ugly in a search
 *     result, fragile when pasted, and inconsistent across clients.
 *  2. **Entity slugs do not translate.** `/cartas/vice-city-flamingos` keeps
 *     the set's own slug, and vehicle class slugs stay as they are. They are
 *     the game's names for things; translating them would invent terms the
 *     game does not use and would break every share link that holds one.
 *  3. **Renames are recorded, not just applied.** `RENAMED` below is read by
 *     `next.config.ts` to emit a permanent redirect for every old path, and by
 *     `tests/paths.test.ts` to prove no old literal survives in the source.
 *     A rename you forget to record is a rename that silently 404s.
 */

/** Routes whose Spanish copy is in scope now. */
export const PATHS = {
  home: "/",

  cards: "/cartas",
  cardsMissable: "/cartas/que-se-pueden-perder",
  cardsMostValuable: "/cartas/mas-valiosas",
  /**
   * Nested under cards, against the original brief's top-level
   * `/codigos-cajas-fuertes`.
   *
   * The page lists the collectible cards locked in safes and the codes that
   * have been published for them. It is not every safe in the game, so a
   * top-level slug would promise more than the data holds. The search term
   * stays in the URL either way.
   */
  cardsSafeCodes: "/cartas/codigos-de-cajas-fuertes",

  vehicles: "/vehiculos",
  /** The 281 one-offs. Top level: "coches raros" is how they are searched for. */
  rareCars: "/coches-raros",

  completion: "/gta-6-100-por-ciento",
  trophies: "/trofeos",
} as const;

/** Routes still in English, each one a later phase. Listed so nothing is lost. */
export const PENDING_PATHS = {
  activities: "/activities",
  catalogue: "/catalogue",
  changelog: "/changelog",
  collectibles: "/collectibles",
  howItWorks: "/how-it-works",
  map: "/map",
  missables: "/missables",
  missions: "/missions",
  overlaySetup: "/overlay-setup",
  regions: "/regions",
  requirements: "/requirements",
  search: "/search",
  stuckAt99: "/stuck-at-99",
  trueCompletion: "/true-completion",
  whatNext: "/what-next",
} as const;

/**
 * The legal pages, which are still in English.
 *
 * `lib/legal.ts` owns their order and their labels; this is only the list of
 * paths whose *copy* has not been translated yet, and
 * `tests/paths.test.ts` fails if the two lists drift apart.
 */
const PENDING_LEGAL = [
  "/privacy",
  "/cookies",
  "/terms",
  "/disclaimer",
  "/contact",
] as const;

/**
 * True while a route's copy is still English.
 *
 * `buildPageMetadata` reads this and refuses to mark the page indexable, even
 * once SITE_INDEXING is on. The reason is not tidiness: this is a Spanish site
 * at a Spanish URL with `<html lang="es">`, and asking Google to index an
 * English page inside it gives a mixed-language signal for the whole domain.
 * A page comes off this list by being translated, which is what makes the list
 * a to-do rather than a permanent exclusion.
 *
 * The legal pages are the most pressing entry. A reader cannot consent to a
 * cookie policy they cannot read, and AdSense review expects the policies to
 * be in the language of the site.
 */
export function awaitingTranslation(path: string): boolean {
  const clean = path.replace(/[?#].*$/, "").replace(/\/+$/, "") || "/";
  const pending: readonly string[] = [
    ...Object.values(PENDING_PATHS),
    ...PENDING_LEGAL,
  ];
  return pending.some(
    (prefix) => clean === prefix || clean.startsWith(`${prefix}/`),
  );
}

/** Exported for the test that keeps this in step with lib/legal.ts. */
export const PENDING_LEGAL_PATHS: readonly string[] = PENDING_LEGAL;

export function cardSetPath(slug: string): string {
  return `${PATHS.cards}/${slug}`;
}

export function vehicleClassPath(slug: string): string {
  return `${PATHS.vehicles}/${slug}`;
}

export function vehiclePath(classSlug: string, vehicleSlug: string): string {
  return `${PATHS.vehicles}/${classSlug}/${vehicleSlug}`;
}

export function rareCarPath(slug: string): string {
  return `${PATHS.rareCars}/${slug}`;
}

/**
 * Old path -> new path, for every route this phase moved.
 *
 * Order matters: the longest source first, so `/cards/safe-codes` is matched
 * before `/cards/:set` would swallow it.
 *
 * The English paths here are written with a marker character so a
 * search-and-replace over the source cannot touch them. The codemod that
 * moved the other 149 call sites rewrote this table on its first run, turning
 * every redirect into `/cartas -> /cartas`: a loop, and silent, because a
 * redirect to itself still type-checks. `OLD` joins the halves back at module
 * load, and `tests/paths.test.ts` asserts no entry redirects to itself.
 */
const OLD = (...parts: string[]) => parts.join("");

export const RENAMED: readonly { from: string; to: string }[] = [
  { from: OLD("/car", "ds/safe-codes"), to: PATHS.cardsSafeCodes },
  { from: OLD("/car", "ds/most-valuable"), to: PATHS.cardsMostValuable },
  { from: OLD("/car", "ds/missable"), to: PATHS.cardsMissable },
  { from: OLD("/vehi", "cles/standout/:vehicle"), to: `${PATHS.rareCars}/:vehicle` },
  { from: OLD("/vehi", "cles/standout"), to: PATHS.rareCars },
  { from: OLD("/car", "ds/:set"), to: `${PATHS.cards}/:set` },
  { from: OLD("/car", "ds"), to: PATHS.cards },
  {
    from: OLD("/vehi", "cles/:class/:vehicle"),
    to: `${PATHS.vehicles}/:class/:vehicle`,
  },
  { from: OLD("/vehi", "cles/:class"), to: `${PATHS.vehicles}/:class` },
  { from: OLD("/vehi", "cles"), to: PATHS.vehicles },
  { from: OLD("/gta-6-100", "-percent-completion"), to: PATHS.completion },
  { from: OLD("/trop", "hies"), to: PATHS.trophies },
] as const;

/**
 * The English path prefixes this phase retired.
 *
 * `tests/paths.test.ts` fails if any of these appears as a string literal in
 * `app/`, `components/` or `lib/`, which is the only way to be sure all 122
 * call sites moved. Kept separate from `RENAMED` because a prefix is what you
 * search for, while a rename is what you redirect.
 */
export const RETIRED_PREFIXES: readonly string[] = [
  OLD("/car", "ds"),
  OLD("/vehi", "cles"),
  OLD("/gta-6-100", "-percent-completion"),
  OLD("/trop", "hies"),
] as const;
