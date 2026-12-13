import copy from "@/content/es/mission-names.json";

/**
 * Spanish names for story missions, as the Spanish guides print them.
 *
 * Spanish players search for "equípate gta 6", not "gear up gta 6", and the
 * Spanish guides that rank (Vandal, EliteGuías, GTABase in Spanish) title
 * their pages with the Spanish names. So a mission page leads with the
 * Spanish name and keeps the English one beside it, for readers who know the
 * English and for the guides we cite, most of which are in English.
 *
 * The rule for an entry is narrow, because translating a mission name
 * ourselves would be inventing an in-game string: a name is used only when
 * two of the three Spanish guides print it the same way. Where they disagree,
 * or only one names the mission, the mission keeps its English name and the
 * candidates are recorded under `open` in the JSON. Nobody here has seen the
 * game's Spanish text, so even an agreed name is the guides' name, not a
 * confirmed one; a Spanish screenshot of the game beats all of it.
 *
 * This module imports nothing else on purpose: client components use it.
 *
 * `content/missions.json` keeps the English `name`, because trophy
 * requirements and the validators match against it. Translate where a name
 * is printed, never in the data.
 */

type Entry = { name: string; sources: string[] };

const NAMES: Readonly<Record<string, Entry>> = copy.missions;

/** The Spanish name the guides agree on, or null if they do not. */
export function spanishMissionName(id: string): string | null {
  return NAMES[id]?.name ?? null;
}

/** The name to print in running text and lists: Spanish where agreed. */
export function missionName(mission: { id: string; name: string }): string {
  return spanishMissionName(mission.id) ?? mission.name;
}

/**
 * The name for a page title or heading: "Equípate (Gear Up)". Both names,
 * because a reader may have either in their head and search engines match
 * the one that was typed. Where the Spanish is the English ("Island
 * Dreams", "Moses") or there is no agreed Spanish, the English alone.
 */
export function missionTitleName(mission: { id: string; name: string }): string {
  const spanish = spanishMissionName(mission.id);
  if (!spanish || spanish === mission.name) return mission.name;
  return `${spanish} (${mission.name})`;
}

/** The English name, when it differs from the one printed; for search. */
export function missionAltNames(mission: { id: string; name: string }): string[] {
  const spanish = spanishMissionName(mission.id);
  return spanish && spanish !== mission.name ? [mission.name] : [];
}

export const missionNameIds: readonly string[] = Object.keys(NAMES);
