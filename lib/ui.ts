import glossaryFile from "@/content/es/glossary.json";
import uiFile from "@/content/es/ui.json";

/**
 * Interface copy, and the game's own menu labels.
 *
 * Two files, because they carry different risks. `ui.json` is our writing and
 * we are free to change it. `glossary.json` claims to name a menu inside the
 * game, and we have not seen GTA 6 in Spanish — so every term there is marked
 * unconfirmed and the site says so out loud.
 *
 * Imported statically rather than through the `getDictionary()` dynamic-import
 * pattern in Next's internationalisation guide. That pattern exists to keep
 * the unused locale out of the bundle; with one locale there is no unused
 * locale, and a static import keeps these usable from client components, which
 * an async loader does not. When English lands, this file is the seam that
 * changes — not the components that import from it.
 */

export const ui = uiFile;
export type Ui = typeof uiFile;

export type GlossaryId = keyof typeof glossaryFile.terms;

type GlossaryTerm = {
  en: string;
  es: string;
  confirmed: boolean;
  keepEnglish?: boolean;
};

const TERMS: Record<GlossaryId, GlossaryTerm> = glossaryFile.terms;

/** Fill `{name}` placeholders. Missing keys are left visible, not blanked. */
export function fill(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (whole, key: string) =>
    key in values ? values[key] : whole,
  );
}

/**
 * The Spanish for a vehicle's availability, which is a stored data value.
 *
 * This one is translated here and not in `content/vehicles.json`, for two
 * reasons that both bite. The value is compared in application code —
 * `vehicle.availability !== "Base game"` decides whether a warning tag shows
 * at all — so translating the stored string would invert that test and tag
 * all 272 base-game vehicles. And three of the seven values are product
 * names: "Ultimate Edition", "Vintage Vice City Pack" and "GTA+" are what
 * Rockstar calls those things in Spanish too, so they pass through unchanged
 * and are listed in the dictionary anyway, so that the set is complete rather
 * than relying on a fallback nobody can see.
 *
 * An unmapped value returns as it came in. That is deliberate: a new edition
 * appearing in the data should print the English rather than print nothing.
 */
export function availabilityLabel(value: string): string {
  const map: Record<string, string> = ui.vehicles.availability;
  return map[value] ?? value;
}

/**
 * The Spanish for a landmark category, type or doubt, from the map dataset.
 *
 * These are raw keys in somebody else's file — `gas`, `safehouse`,
 * `point-of-interest` — and they were rendered by title-casing the key, which
 * produced an English legend of 74 entries that no scanner could see as
 * English because the words were never written in our source at all.
 *
 * Unmapped keys fall back to the old title-casing rather than printing
 * nothing. That matters more here than anywhere else on the site: the dataset
 * is fetched at runtime and refreshed by `scripts/build-landmarks.ts`, so a
 * key that did not exist when this was written is a question of when, not if.
 *
 * Nine type keys are deliberately absent and so fall back: `gtav`, `badboys`,
 * `dexter`, `scarface`, `/possibly_reused_l3284` and four `@contributor`
 * tags. They are artefacts of how the source file is maintained rather than
 * kinds of place, and guessing at what they mean would be inventing data.
 * They each carry 1–5 markers. See the note in the map page.
 */
function titleCase(key: string): string {
  const words = key.replace(/[-_]/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function mapCategoryLabel(key: string): string {
  const map: Record<string, string | undefined> = ui.map.category;
  return map[key] ?? titleCase(key);
}

export function mapTypeLabel(key: string): string {
  const map: Record<string, string | undefined> = ui.map.type;
  return map[key] ?? titleCase(key);
}

/** A recorded doubt, lower-case because it reads inside a sentence. */
export function mapStatusLabel(key: string): string {
  const map: Record<string, string | undefined> = ui.map.status;
  return map[key] ?? key;
}

/** The Spanish term on its own. */
export function term(id: GlossaryId): string {
  return TERMS[id].es;
}

/**
 * The Spanish term, with the English menu label after it while the Spanish one
 * is unconfirmed: "Progreso (Progress)".
 *
 * Use this on a page's first mention and `term()` afterwards. It is explicit
 * rather than automatic on purpose — tracking "first use on this page" would
 * need state that survives across server components, and a helper that
 * silently behaves differently depending on render order is worse than one you
 * have to choose. When a term is confirmed this stops adding the bracket
 * everywhere at once, with no page edits.
 */
export function termWithGloss(id: GlossaryId): string {
  const entry = TERMS[id];
  if (entry.confirmed || entry.keepEnglish || entry.es === entry.en) {
    return entry.es;
  }
  return `${entry.es} (${entry.en})`;
}

/** Every term still waiting on a screenshot of the Spanish menu. */
export function unconfirmedTerms(): GlossaryId[] {
  return (Object.keys(TERMS) as GlossaryId[]).filter(
    (id) => !TERMS[id].confirmed,
  );
}
