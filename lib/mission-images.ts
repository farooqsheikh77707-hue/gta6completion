/**
 * The mission image manifest, and the checks that keep it honest.
 *
 * Why a manifest at all. Mission images were a three-entry lookup hardcoded in
 * lib/missions.ts that resolved a mission to a place photo, with nothing
 * recording which step the picture belonged to, where it came from, or whether
 * we are allowed to publish it. That is fine for three and useless for a
 * hundred.
 *
 * Keyed by mission id, not by slug and not by position. Ids are append-only
 * and never change — they are what share links encode — so a mapping built on
 * them survives renaming a mission or reordering a chapter.
 *
 * The licence field is the point of the file, not an extra. Every entry names
 * a source and a licence that must resolve, and `assertManifest` refuses a
 * manifest where one does not. An image we cannot prove we may publish is a
 * liability, and the way that goes wrong is quietly: a file arrives, nobody
 * records where from, and a year later nobody can say.
 */

import manifest from "./mission-images.json";

export type MissionImage = {
  src: string;
  /** What the photograph is of. */
  shows: string;
  /**
   * What is in the picture, for somebody who cannot see it.
   *
   * Separate from `caption` on purpose. The caption says why the image is on
   * the page — "the bag is in a locker inside this building" — which is an
   * instruction, not a description. Feeding that to a screen reader as alt
   * text describes the instruction twice and the photograph never. Validation
   * rejects an entry where the two strings match.
   */
  alt: string;
  /** Why the image is here. Shown under it, to everybody. */
  caption: string;
  /** 1-based index into the mission's walkthrough steps, or null for the page. */
  illustratesStep: number | null;
  sourceId: string;
  licenceId: string;
  /** True for the exact place, false where it only shows the area. */
  exact: boolean;
  checkedAt: string;
};

export type ImageLicence = {
  name: string;
  url: string;
  commercialUse: boolean;
  requiresCredit: boolean;
};

export type ImageSource = { name: string; url: string; note?: string };

const MISSIONS = manifest.missions as Record<string, { images: MissionImage[] }>;
const LICENCES = manifest.licences as Record<string, ImageLicence>;
const SOURCES = manifest.sources as Record<string, ImageSource>;

export function missionImages(missionId: string): MissionImage[] {
  return MISSIONS[missionId]?.images ?? [];
}

export function imageLicence(id: string): ImageLicence | undefined {
  return LICENCES[id];
}

export function imageSource(id: string): ImageSource | undefined {
  return SOURCES[id];
}

/** Mission ids the manifest covers, for progress reporting. */
export function missionsWithImages(): string[] {
  return Object.keys(MISSIONS).filter((id) => missionImages(id).length > 0);
}

/**
 * Everything that must hold for the manifest to be publishable.
 *
 * Run from a test over the real content, so a bad entry fails the build rather
 * than rendering a broken image or an uncredited one. The step check is the
 * one that will actually fire: an entry pointing at step 7 of a five-step
 * walkthrough is the obvious way this drifts as walkthroughs are edited.
 */
export function assertManifest(
  knownMissionIds: ReadonlySet<string>,
  stepCountOf: (missionId: string) => number,
  fileExists: (publicPath: string) => boolean,
): string[] {
  const problems: string[] = [];

  for (const [missionId, entry] of Object.entries(MISSIONS)) {
    if (!knownMissionIds.has(missionId)) {
      problems.push(`unknown mission id "${missionId}"`);
      continue;
    }

    const steps = stepCountOf(missionId);

    entry.images.forEach((image, index) => {
      const where = `${missionId}[${index}]`;

      if (!imageSource(image.sourceId)) {
        problems.push(`${where}: unknown source "${image.sourceId}"`);
      }

      const licence = imageLicence(image.licenceId);
      if (!licence) {
        problems.push(`${where}: unknown licence "${image.licenceId}"`);
      } else if (!licence.commercialUse) {
        // This site carries advertising, or intends to. A licence that
        // forbids commercial use is not a licence we can rely on here.
        problems.push(
          `${where}: licence "${image.licenceId}" does not permit commercial use`,
        );
      }

      if (!image.src.startsWith("/")) {
        problems.push(`${where}: src must be a public path, got "${image.src}"`);
      } else if (!fileExists(image.src)) {
        problems.push(`${where}: no file at "${image.src}"`);
      }

      if (image.illustratesStep !== null) {
        if (image.illustratesStep < 1 || image.illustratesStep > steps) {
          problems.push(
            `${where}: illustratesStep ${image.illustratesStep} is outside this mission's ${steps} steps`,
          );
        }
      }

      if (!image.caption.trim()) problems.push(`${where}: empty caption`);

      if (!image.alt?.trim()) {
        problems.push(`${where}: empty alt text`);
      } else if (image.alt.trim() === image.caption.trim()) {
        problems.push(
          `${where}: alt text repeats the caption, so it describes the instruction rather than the picture`,
        );
      }
    });

    const seen = new Set<string>();
    for (const image of entry.images) {
      if (seen.has(image.src)) {
        problems.push(`${missionId}: "${image.src}" listed twice`);
      }
      seen.add(image.src);
    }
  }

  return problems;
}
