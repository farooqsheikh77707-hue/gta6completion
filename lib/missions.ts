import type { TrackedGroup, TrackedItem } from "./types";

/**
 * Mission pages.
 *
 * Until now missions existed only as rows in a checklist, deliberately: 101
 * pages holding a name, a chapter and nothing else would be exactly the thin
 * page the indexing gate exists to keep out.
 *
 * What changes that is a walkthrough. A mission with real steps, a giver, a
 * start location and what it unlocks is a page worth reading, so a mission
 * earns a page the moment it has one and not before.
 */

export type MissionWithChapter = {
  mission: TrackedItem;
  chapter: TrackedGroup;
};

/** `m-prologue` becomes `prologue`, matching how requirement slugs work. */
export function missionSlug(id: string): string {
  return id.startsWith("m-") ? id.slice(2) : id;
}

export function missionIdFromSlug(slug: string): string {
  return slug.startsWith("m-") ? slug : `m-${slug}`;
}

export function findMission(
  chapters: readonly TrackedGroup[],
  slug: string,
): MissionWithChapter | null {
  const id = missionIdFromSlug(slug);

  for (const chapter of chapters) {
    const mission = chapter.items.find((item) => item.id === id);
    if (mission) return { mission, chapter };
  }

  return null;
}

/**
 * Which missions get their own page.
 *
 * Only those with a walkthrough. That keeps the route from generating a
 * hundred near-empty pages, and it means the set grows as the writing does
 * rather than all at once.
 */
export function missionsWithPages(
  chapters: readonly TrackedGroup[],
): MissionWithChapter[] {
  const out: MissionWithChapter[] = [];

  for (const chapter of chapters) {
    for (const mission of chapter.items) {
      if (mission.status !== "active") continue;
      if (!hasWalkthrough(mission)) continue;
      out.push({ mission, chapter });
    }
  }

  return out;
}

/** A walkthrough with at least one real step. */
export function hasWalkthrough(mission: TrackedItem): boolean {
  return (mission.walkthrough?.steps.length ?? 0) > 0;
}

/**
 * The page is worth indexing when the walkthrough is substantial enough to
 * answer the question someone arrived with. Three steps is the floor: fewer
 * than that is a note, not a walkthrough.
 */
export const MIN_WALKTHROUGH_STEPS = 3;

export function missionPageIsIndexable(mission: TrackedItem): boolean {
  return (mission.walkthrough?.steps.length ?? 0) >= MIN_WALKTHROUGH_STEPS;
}

/** The next mission in the same chapter, for "what comes after this". */
export function nextInChapter(
  chapter: TrackedGroup,
  mission: TrackedItem,
): TrackedItem | null {
  const active = chapter.items.filter((item) => item.status === "active");
  const index = active.findIndex((item) => item.id === mission.id);

  if (index === -1 || index === active.length - 1) return null;
  return active[index + 1];
}
