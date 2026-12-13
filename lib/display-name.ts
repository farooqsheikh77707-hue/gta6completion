import copy from "@/content/es/names.json";

/**
 * Spanish display names for generic category and breakdown-row names.
 *
 * The content files keep these names in English because the validators match
 * them against the vehicle classes and the card sets, so the translation
 * happens where a name is printed. This module imports nothing else on
 * purpose: client components use it, and anything heavier here would land in
 * the browser bundle.
 */

const NAMES: Readonly<Record<string, string>> = copy.names;

/**
 * The Spanish display name for a category or breakdown row, or the name as
 * it is. Card sets, characters and other in-game names have no entry, so
 * they come back unchanged.
 */
export function displayName(name: string): string {
  return NAMES[name] ?? name;
}

export const nameCopyKeys: readonly string[] = Object.keys(NAMES);
