import copy from "@/content/es/prose.json";

import { copyKey } from "./mission-copy";

/**
 * Spanish overlay for the English prose left in the hand-written content
 * files: collectibles, activities, catalogue, trophies, requirements, regions
 * and the changelog.
 *
 * The same idea as `lib/mission-copy.ts`, and the same hash. The English
 * files stay the source of facts and are what `npm run validate` reads; this
 * swaps their prose for our Spanish when the app loads them, so every page,
 * the search index and the API get the Spanish without each one having to
 * know about it.
 *
 * Only prose is touched. Ids, names, totals, sources and every field that a
 * rule compares against something else pass through as they are. Names are
 * the reason names are handled separately: a catalogue breakdown row is
 * matched by name against the vehicle classes, and a collectible breakdown
 * row against the card sets, so translating them in the data would break
 * those checks. They are translated where they are printed instead, by
 * `displayName()` in `lib/display-name.ts`.
 */

/** Keys whose string values are prose we translate. */
export const PROSE_KEYS: ReadonlySet<string> = new Set([
  "blurb",
  "body",
  "heading",
  "conflict",
  "conflicts",
  "note",
  "doBefore",
  "dispute",
  "summary",
]);

const STRINGS: Readonly<Record<string, string>> = copy.strings;

/** The Spanish for one English prose string, or the English if we have none. */
export function translateProse(text: string): string {
  return STRINGS[copyKey(text)] ?? text;
}

/**
 * A field is skipped when its record also carries `<field>En`: that is the
 * convention for a field that is already Spanish, with the English parked
 * beside it (see `englishArchive` in lib/schema.ts).
 */
function alreadySpanish(
  parent: Record<string, unknown> | null,
  key: string,
): boolean {
  return parent !== null && typeof parent[`${key}En`] === "string";
}

function walk(
  value: unknown,
  key: string,
  parent: Record<string, unknown> | null,
  depth: number,
  onProse: (text: string) => string,
): unknown {
  if (typeof value === "string") {
    // depth > 1 leaves each file's own top-level `note` alone: it describes
    // the dataset for whoever edits it and is never printed.
    if (PROSE_KEYS.has(key) && depth > 1 && !alreadySpanish(parent, key)) {
      return onProse(value);
    }
    return value;
  }
  if (Array.isArray(value)) {
    // Arrays of strings (conflicts) inherit the key they sit under.
    return value.map((entry) => walk(entry, key, parent, depth, onProse));
  }
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(record)) {
      out[k] = walk(v, k, record, depth + 1, onProse);
    }
    return out;
  }
  return value;
}

/** A copy of a raw content file with its prose in Spanish. The input is not
 * modified, and anything the overlay does not recognise passes through. */
export function localiseProseFile<T>(raw: T): T {
  return walk(raw, "", null, 0, translateProse) as T;
}

/** Every English prose string in a raw content file, for the coverage test. */
export function collectProse(raw: unknown): string[] {
  const found = new Set<string>();
  walk(raw, "", null, 0, (text) => {
    found.add(text);
    return text;
  });
  return [...found];
}

export const proseCopyKeys: readonly string[] = Object.keys(STRINGS);
