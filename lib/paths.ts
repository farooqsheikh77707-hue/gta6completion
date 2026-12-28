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
 *  2. **Entity slugs do not translate, with three exceptions.**
 *     `/cartas/vice-city-flamingos` keeps the set's own slug, and vehicle class
 *     slugs stay as they are. They are the game's names for things. The
 *     exceptions, since December 2026, are missions, collectible categories
 *     and catalogue categories, which Spanish players search for by their
 *     Spanish names: those use the slugs frozen in content/es/slugs.json, with
 *     a redirect from each old one (lib/public-slugs.ts).
 *  3. **Renames are recorded, not just applied.** `RENAMED` below is read by
 *     `next.config.ts` to emit a permanent redirect for every old path, and by
 *     `tests/paths.test.ts` to prove no old literal survives in the source.
 *     A rename you forget to record is a rename that silently 404s.
 */

import {
  ENTITY_RENAMES,
  publicCatalogueSlug,
  publicCollectibleSlug,
} from "./public-slugs";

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

  /**
   * The mission list and its walkthroughs, translated in December 2026.
   * Mission slugs use the agreed Spanish name (`/misiones/dia-de-pesca`) since
   * late December 2026; a mission whose Spanish name is still open keeps its
   * English slug. Old slugs redirect. See lib/public-slugs.ts.
   */
  missions: "/misiones",

  completion: "/gta-6-100-por-ciento",
  trophies: "/trofeos",

  /**
   * The map. Renamed with its translation, like every other route here.
   *
   * "mapa" rather than "mapa-interactivo": the extra word is in the title and
   * the h1, where a search result shows it, and a two-word slug buys nothing
   * in the URL. The English path redirects.
   */
  map: "/mapa",

  /*
   * The policy pages. `/cookies` keeps its slug because "cookies" is the word
   * Spanish uses too — translating it to "galletas" would be both wrong and
   * unsearchable.
   */
  privacy: "/privacidad",
  cookies: "/cookies",
  terms: "/terminos",
  disclaimer: "/aviso-legal",
  contact: "/contacto",

  /*
   * The guides and tracker pages that stayed English until December 2026.
   * Each was translated and renamed in the same change; the English paths
   * redirect (see RENAMED). Slugs follow the same rules as above: what a
   * Spanish player would search for, ASCII, no filler words.
   */
  activities: "/actividades",
  catalogue: "/catalogo",
  changelog: "/cambios",
  collectibles: "/coleccionables",
  howItWorks: "/como-funciona",
  missables: "/que-se-puede-perder",
  /** "overlay" is the word Spanish streamers use; "streaming" says for whom. */
  overlaySetup: "/overlay-streaming",
  regions: "/regiones",
  search: "/buscar",
  stuckAt99: "/atascado-en-el-99",
  trueCompletion: "/completado-real",
  whatNext: "/que-hacer-ahora",

  /*
   * Dated writing, added December 2026: step-by-step guides and news, one
   * Markdown file per post in content/posts/. Two folders rather than one
   * /blog because they answer different searches — "trucos gta 6" wants a
   * reference that stays true, "gta 6 pc" wants what happened this week —
   * and the URL says which one a reader is getting.
   */
  guides: "/guias",
  news: "/noticias",
} as const;

/**
 * The parent of the requirement pages. Not in PATHS because it is not a page
 * of its own: there is no /requisitos index, only /requisitos/<slug>. The
 * list of requirements is the 100% hub, so the old bare English path
 * redirects there.
 */
export const REQUIREMENTS_BASE = "/requisitos";

/**
 * Routes still in English, each one a later phase. Listed so nothing is lost.
 *
 * Empty since December 2026, when the last thirteen were translated. Kept,
 * with the gate below, so the next English page added to the site has
 * somewhere to wait without being indexed.
 */
export const PENDING_PATHS: Readonly<Record<string, string>> = {};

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
 * The five policy pages were the first entries here and are now translated,
 * so they have come off the list — which is what coming off the list is for.
 */
export function awaitingTranslation(path: string): boolean {
  const clean = path.replace(/[?#].*$/, "").replace(/\/+$/, "") || "/";
  const pending: readonly string[] = Object.values(PENDING_PATHS);
  return pending.some(
    (prefix) => clean === prefix || clean.startsWith(`${prefix}/`),
  );
}

export function cardSetPath(slug: string): string {
  return `${PATHS.cards}/${slug}`;
}

export function vehicleClassPath(slug: string): string {
  return `${PATHS.vehicles}/${slug}`;
}

export function vehiclePath(classSlug: string, vehicleSlug: string): string {
  return `${PATHS.vehicles}/${classSlug}/${vehicleSlug}`;
}

export function missionPath(slug: string): string {
  return `${PATHS.missions}/${slug}`;
}

export function rareCarPath(slug: string): string {
  return `${PATHS.rareCars}/${slug}`;
}

/**
 * One requirement's page, by slug.
 *
 * `/requirements/${slug}` was written out in seven places across five files.
 * The helper is why translating the route to /requisitos was a one-line change.
 */
export function requirementPath(slug: string): string {
  return `${REQUIREMENTS_BASE}/${slug}`;
}

/**
 * A catalogue category, by slug.
 *
 * Exists because `${PATHS.catalogue}/vehicles` written inline leaves a
 * bare `/vehicles` in the source, which is indistinguishable from the retired
 * English vehicle route — `tests/paths.test.ts` flags it, correctly. Passing
 * the slug without a leading slash keeps the one literal unambiguous.
 */
export function cataloguePath(category: string | null): string {
  return category === null
    ? PATHS.catalogue
    : `${PATHS.catalogue}/${publicCatalogueSlug(category)}`;
}

/**
 * A collectible category's page, by category id (`cocaine-flamingos`).
 *
 * The id stays English in the data; the URL uses the Spanish slug
 * (`/coleccionables/flamencos-de-cocaina`). See lib/public-slugs.ts.
 */
export function collectiblePath(category: string | null): string {
  return category === null
    ? PATHS.collectibles
    : `${PATHS.collectibles}/${publicCollectibleSlug(category)}`;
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

/*
 * One redirect per entity whose slug moved to Spanish in December 2026, from
 * both the old Spanish-route path and the retired English route, so an old
 * link takes one hop rather than two. They come first: Next stops at the
 * first match, and `/missions/:slug` below would otherwise catch them.
 */
const ENTITY_REDIRECTS: { from: string; to: string }[] = [
  ...ENTITY_RENAMES.missions.flatMap(({ from, to }) => [
    { from: `${PATHS.missions}/${from}`, to: `${PATHS.missions}/${to}` },
    { from: `${OLD("/miss", "ions")}/${from}`, to: `${PATHS.missions}/${to}` },
  ]),
  ...ENTITY_RENAMES.collectibles.flatMap(({ from, to }) => [
    { from: `${PATHS.collectibles}/${from}`, to: `${PATHS.collectibles}/${to}` },
    {
      from: `${OLD("/collect", "ibles")}/${from}`,
      to: `${PATHS.collectibles}/${to}`,
    },
  ]),
  ...ENTITY_RENAMES.catalogue.flatMap(({ from, to }) => [
    { from: `${PATHS.catalogue}/${from}`, to: `${PATHS.catalogue}/${to}` },
    { from: `${OLD("/catal", "ogue")}/${from}`, to: `${PATHS.catalogue}/${to}` },
  ]),
];

export const RENAMED: readonly { from: string; to: string }[] = [
  ...ENTITY_REDIRECTS,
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
  { from: OLD("/miss", "ions/:slug"), to: `${PATHS.missions}/:slug` },
  { from: OLD("/miss", "ions"), to: PATHS.missions },
  { from: OLD("/gta-6-100", "-percent-completion"), to: PATHS.completion },
  { from: OLD("/trop", "hies"), to: PATHS.trophies },
  { from: OLD("/ma", "p"), to: PATHS.map },
  { from: OLD("/priv", "acy"), to: PATHS.privacy },
  { from: OLD("/ter", "ms"), to: PATHS.terms },
  { from: OLD("/discl", "aimer"), to: PATHS.disclaimer },
  { from: OLD("/con", "tact"), to: PATHS.contact },
  { from: OLD("/activ", "ities"), to: PATHS.activities },
  { from: OLD("/catal", "ogue/:category"), to: `${PATHS.catalogue}/:category` },
  { from: OLD("/catal", "ogue"), to: PATHS.catalogue },
  { from: OLD("/change", "log"), to: PATHS.changelog },
  {
    from: OLD("/collect", "ibles/:category"),
    to: `${PATHS.collectibles}/:category`,
  },
  { from: OLD("/collect", "ibles"), to: PATHS.collectibles },
  { from: OLD("/how-it", "-works"), to: PATHS.howItWorks },
  { from: OLD("/miss", "ables"), to: PATHS.missables },
  { from: OLD("/overlay", "-setup"), to: PATHS.overlaySetup },
  /*
   * The region photos are still served from public/regions/*.jpg, and Next
   * runs redirects before it looks in public/. The slug pattern has no dot,
   * so it matches a region page and never an image file.
   */
  { from: OLD("/reg", "ions/:slug([a-z0-9-]+)"), to: `${PATHS.regions}/:slug` },
  { from: OLD("/reg", "ions"), to: PATHS.regions },
  { from: OLD("/require", "ments/:slug"), to: `${REQUIREMENTS_BASE}/:slug` },
  { from: OLD("/require", "ments"), to: PATHS.completion },
  { from: OLD("/sea", "rch"), to: PATHS.search },
  { from: OLD("/stuck", "-at-99"), to: PATHS.stuckAt99 },
  { from: OLD("/true", "-completion"), to: PATHS.trueCompletion },
  { from: OLD("/what", "-next"), to: PATHS.whatNext },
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
  OLD("/miss", "ions"),
  /*
   * The shortest retired prefix, and the only one that needs the test's
   * word-boundary guard to earn its keep: /mapa is the route that replaced
   * it, /map-tiles is where the tile images are served from, and /api/map/*
   * is two live API routes. All three would match a naive search for "/map".
   */
  OLD("/ma", "p"),
  OLD("/activ", "ities"),
  OLD("/catal", "ogue"),
  OLD("/change", "log"),
  OLD("/collect", "ibles"),
  OLD("/how-it", "-works"),
  OLD("/miss", "ables"),
  OLD("/overlay", "-setup"),
  /*
   * Retired as a page, still live as a folder of photos: public/regions/*.jpg.
   * The source test allows `/regions/<file>.jpg` for that reason.
   */
  OLD("/reg", "ions"),
  OLD("/require", "ments"),
  OLD("/sea", "rch"),
  OLD("/stuck", "-at-99"),
  OLD("/true", "-completion"),
  OLD("/what", "-next"),
] as const;
