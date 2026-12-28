import type { TrackedGroup, TrackedItem } from "./types";
import { missionIdForSlug, publicMissionSlug } from "./public-slugs";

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

/**
 * Walkthrough videos, keyed by mission id.
 *
 * Kept in code rather than the content files on purpose: these are third-party
 * videos we embed and never re-host, so they are a presentation choice rather
 * than game data. Nothing here is downloaded, and the player only loads when
 * a visitor asks for it — see components/VideoEmbed.tsx.
 *
 * Chapter timestamps are only listed where they have been checked against the
 * video itself. An unverified timestamp is worse than none: it drops the
 * viewer in the wrong place and looks broken.
 */
export type MissionVideo = {
  videoId: string;
  title: string;
  creator: string;
  chapters: { at: number; label: string; spoiler?: boolean }[];
};

const VIDEOS: Record<string, MissionVideo> = {
  "m-prologue": {
    videoId: "Zh6VrJuW_i8",
    title: "GTA 6 — Prologue [Full Walkthrough — PS5 4K]",
    creator: "GTA Series Videos",
    /*
     * These are the creator's OWN published chapter markers, not timings we
     * measured. That distinction is why they can be shown at all: I would not
     * invent a timestamp, but repeating the ones the publisher states is
     * ordinary citation. The UI says they are the creator's.
     */
    chapters: [
      { at: 16, label: "Vice City, dos años antes" },
      { at: 342, label: "Nueve meses antes", spoiler: true },
      { at: 400, label: "La cárcel, en el presente", spoiler: true },
      { at: 642, label: "Vuelta al flashback", spoiler: true },
      { at: 988, label: "Secuencia final", spoiler: true },
    ],
  },
};

export function missionVideo(missionId: string): MissionVideo | null {
  return VIDEOS[missionId] ?? null;
}

/*
 * The mission-to-place lookup that used to live here has moved to
 * lib/mission-images.json.
 *
 * It mapped three missions to a photo of the specific building they send you
 * to, which beat the region photo and was the right idea. What it could not
 * record was which step the picture belonged to, where the file came from,
 * whether we may publish it, or what the image shows for a reader who cannot
 * see it. All four now travel with the image.
 *
 * One note worth keeping from the old version: Hey Arnold genuinely happens at
 * the Air Force Radar Station on Maroon Key and a photo of it exists, but the
 * file is 8 KB and renders as a blur. A region photo beats an unreadable one,
 * so it stays out of the manifest too.
 */

/**
 * A mission page's public slug: the agreed Spanish name where there is one
 * (`dia-de-pesca`), else the English one (`gone-fishing`). See
 * lib/public-slugs.ts for why, and for the redirects from the old slugs.
 */
export function missionSlug(id: string): string {
  return publicMissionSlug(id);
}

export function missionIdFromSlug(slug: string): string {
  return missionIdForSlug(slug);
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
