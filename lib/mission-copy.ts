import copy from "@/content/es/missions.json";

/**
 * Spanish overlay for the prose in content/missions.json.
 *
 * content/missions.json is the English source of facts and is what the
 * validators and data scripts read. This module swaps its prose for our
 * Spanish wording before the app parses it, so every page that shows a
 * walkthrough, a chapter guide or a missable note gets the Spanish text
 * without each page having to know about it.
 *
 * Translations are keyed by a hash of the English string rather than by a
 * path into the file, so reordering steps or missions does not break them,
 * and an edited English string simply stops matching (it falls back to the
 * English and the coverage test fails until its Spanish is updated).
 */

/** Keys whose string values are prose we translate. Everything else (ids,
 * names, places, sources) passes through unchanged. */
export const TRANSLATED_KEYS: ReadonlySet<string> = new Set([
  "orderNote",
  "blurb",
  "conflicts",
  "text",
  "heading",
  "rewards",
  "hint",
  "choice",
  "doBefore",
  "alternative",
  "dispute",
  "body",
  "conflict",
]);

const STRINGS: Readonly<Record<string, string>> = copy.strings;
const GIVERS: Readonly<Record<string, string>> = copy.givers;

/**
 * 32-bit FNV-1a over each character's code point, hashing up to three bytes
 * per character, printed as 8 hex digits. Deterministic and dependency-free;
 * the overlay file was generated with the same function.
 */
export function copyKey(text: string): string {
  let hash = 0x811c9dc5;
  const mix = (byte: number) => {
    hash ^= byte & 0xff;
    hash = Math.imul(hash, 0x01000193) >>> 0;
  };
  for (const char of text) {
    const code = char.codePointAt(0) ?? 0;
    mix(code);
    if (code > 0xff) {
      mix(code >>> 8);
      mix(code >>> 16);
    }
  }
  return hash.toString(16).padStart(8, "0");
}

/** The Spanish for one English prose string, or the English if we have none. */
export function translateMissionProse(text: string): string {
  return STRINGS[copyKey(text)] ?? text;
}

/** "Chapter 3: Tits Ass Drug Money" → "Capítulo 3: Tits Ass Drug Money".
 * The title after the colon is the game's own chapter name and stays as is. */
export function translateChapterName(name: string): string {
  return name.replace(/^Chapter (\d+):/, "Capítulo $1:");
}

function walk(value: unknown, key: string, parentIsChapter: boolean): unknown {
  if (typeof value === "string") {
    if (TRANSLATED_KEYS.has(key)) return translateMissionProse(value);
    if (key === "name" && parentIsChapter) return translateChapterName(value);
    if (key === "giver") return GIVERS[value] ?? value;
    return value;
  }
  if (Array.isArray(value)) {
    // Arrays of strings (conflicts, rewards) inherit the key they sit under.
    return value.map((entry) => walk(entry, key, false));
  }
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    const isChapter = Array.isArray(record.items);
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(record)) out[k] = walk(v, k, isChapter);
    return out;
  }
  return value;
}

/** Returns a copy of a raw missions file with its prose in Spanish. The input
 * is not modified. Unknown shapes pass through untouched, so schema
 * validation still sees exactly what it would have seen in English. */
export function localiseMissionsFile(raw: unknown): unknown {
  return walk(raw, "", false);
}

/** Every English prose string in a raw missions file, for the coverage test. */
export function collectMissionProse(raw: unknown): string[] {
  const found = new Set<string>();
  const visit = (value: unknown, key: string) => {
    if (typeof value === "string") {
      if (TRANSLATED_KEYS.has(key)) found.add(value);
      return;
    }
    if (Array.isArray(value)) {
      for (const entry of value) visit(entry, key);
      return;
    }
    if (value && typeof value === "object") {
      for (const [k, v] of Object.entries(value)) visit(v, k);
    }
  };
  visit(raw, "");
  return [...found];
}

export const missionCopyKeys: readonly string[] = Object.keys(STRINGS);
