/**
 * The data layer: the one boundary between pages and where content comes from.
 *
 * Pages, route handlers and scripts import from here. Nothing outside this
 * directory reads a content file, queries a database or knows which of those
 * is in use — so moving from JSON to Postgres is a change to this one module,
 * not to every call site.
 *
 * Today every accessor is backed by `lib/content.ts`, which parses the JSON in
 * `/content` at build time. That is the whole implementation, re-exported
 * rather than wrapped: an indirection layer that only forwards calls would add
 * a file to read without adding a seam to change.
 *
 * What this boundary guarantees, and what a Phase 2 Supabase implementation
 * must keep:
 *
 *   - Everything returned is PUBLIC. Locations the map would not show are
 *     already stripped, so no caller has to remember to filter.
 *   - Everything returned is PUBLISHED and ACTIVE unless its name says
 *     otherwise. Removed entities are tombstones and do not appear.
 *   - Reads are synchronous. If a database makes them async, that is a
 *     breaking change to this boundary and every caller, so it belongs in one
 *     deliberate commit rather than arriving by accident.
 *
 * `getContent()` is deliberately NOT re-exported. It returns the unfiltered
 * bundle for tooling, and a page reaching for it would bypass the location
 * filtering above.
 */

export {
  getActivityGroups,
  getAllGroups,
  getCatalogueGroup,
  getCatalogueGroups,
  getChangelog,
  getCollectibleGroup,
  getCollectibleGroups,
  getManifest,
  getMissables,
  getMissionGroups,
  getPublicMarkers,
  getRegions,
  getRegistry,
  getRequiredMissionIds,
  getRequirementGroups,
  getSizes,
  getSources,
  getTrophies,
  toSlimGroups,
  usingFixtures,
} from "../content";
