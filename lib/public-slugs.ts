import table from "../content/es/slugs.json";

/**
 * Spanish URL slugs for missions, collectible categories and catalogue
 * categories.
 *
 * Until December 2026 these pages kept English slugs (`/misiones/gone-fishing`)
 * on the rule that entity slugs do not translate. Search Console showed that
 * rule costing traffic: Spanish players search "día de pesca gta 6", and the
 * Spanish guides that rank put the Spanish name in the URL
 * (`/misiones/dia-de-pesca`). So the public slug is now the Spanish name, and
 * the internal id stays English everywhere else, because progress, trophy
 * requirements and the validators all key on it.
 *
 * The table is frozen in content/es/slugs.json rather than computed from the
 * display names, so editing a name can never move a URL by accident. Every
 * entry also produces a permanent redirect from the old slug (see RENAMED in
 * lib/paths.ts).
 *
 * Imported by next.config.ts through lib/paths.ts, which is why it reads the
 * JSON by relative path and imports nothing else.
 */

type SlugTable = Readonly<Record<string, string>>;

const MISSIONS: SlugTable = table.missions;
const COLLECTIBLES: SlugTable = table.collectibles;
const CATALOGUE: SlugTable = table.catalogue;

function invert(map: SlugTable): SlugTable {
  return Object.fromEntries(Object.entries(map).map(([id, slug]) => [slug, id]));
}

const MISSION_IDS = invert(MISSIONS);
const COLLECTIBLE_IDS = invert(COLLECTIBLES);
const CATALOGUE_IDS = invert(CATALOGUE);

/** The English slug a mission page used before, from its id (`m-gone-fishing`). */
export function legacyMissionSlug(id: string): string {
  return id.startsWith("m-") ? id.slice(2) : id;
}

/** A mission's public slug: its Spanish name where one is agreed, else the old slug. */
export function publicMissionSlug(id: string): string {
  return MISSIONS[id] ?? legacyMissionSlug(id);
}

/** The mission id behind a public slug. */
export function missionIdForSlug(slug: string): string {
  return MISSION_IDS[slug] ?? (slug.startsWith("m-") ? slug : `m-${slug}`);
}

/** A collectible category's public slug, from its id (`cocaine-flamingos`). */
export function publicCollectibleSlug(id: string): string {
  return COLLECTIBLES[id] ?? id;
}

/** The collectible category id behind a public slug. */
export function collectibleIdForSlug(slug: string): string {
  return COLLECTIBLE_IDS[slug] ?? slug;
}

/** A catalogue category's public slug, from its id (`vehicles`). */
export function publicCatalogueSlug(id: string): string {
  return CATALOGUE[id] ?? id;
}

/** The catalogue category id behind a public slug. */
export function catalogueIdForSlug(slug: string): string {
  return CATALOGUE_IDS[slug] ?? slug;
}

/** Old slug -> new slug for every renamed entity, for the redirect table. */
export const ENTITY_RENAMES = {
  missions: Object.entries(MISSIONS).map(([id, slug]) => ({
    from: legacyMissionSlug(id),
    to: slug,
  })),
  collectibles: Object.entries(COLLECTIBLES).map(([from, to]) => ({ from, to })),
  catalogue: Object.entries(CATALOGUE).map(([from, to]) => ({ from, to })),
} as const;
