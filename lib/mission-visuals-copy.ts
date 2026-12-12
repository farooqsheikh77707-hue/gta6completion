import copy from "@/content/es/mission-visuals.json";

/**
 * Spanish wording for the mission map, photo and shape panels.
 *
 * The English JSON under lib/ stays the record of facts: positions, which step
 * a photo belongs to, what kind each step is. Those files are also checked
 * against the English walkthrough text (a location's quote has to appear in
 * the step it marks), so the words are swapped here, at render time, rather
 * than rewritten in place. tests/mission-visuals-copy.test.ts fails when an
 * English entry has no Spanish, so the fallback to English below is a guard,
 * not a plan.
 */

type Copy = {
  locationNotes: Record<string, string>;
  shows: Record<string, string>;
  alt: Record<string, string>;
  captions: Record<string, string>;
  kinds: Record<string, string>;
  summaries: Record<string, string>;
};

const COPY = copy as unknown as Copy;

export function locationNoteEs(missionId: string, english: string): string {
  return COPY.locationNotes[missionId] ?? english;
}

export function imageShowsEs(english: string): string {
  return COPY.shows[english] ?? english;
}

export function imageAltEs(english: string): string {
  return COPY.alt[english] ?? english;
}

export function imageCaptionEs(english: string): string {
  return COPY.captions[english] ?? english;
}

export function stepKindEs(kind: string, english: string): string {
  return COPY.kinds[kind] ?? english;
}

export function shapeSummaryEs(missionId: string, english: string): string {
  return COPY.summaries[missionId] ?? english;
}

export const missionVisualsCopy: Readonly<Copy> = COPY;
