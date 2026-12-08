import copy from "@/content/es/requirements.json";

import type { Requirement, RequirementGroup } from "./requirements";

/**
 * Spanish names and our own strategy writing for the 35 requirements.
 *
 * Separate from `content/requirements.json` on purpose. That file holds facts
 * about the game, is schema-validated, and `npm run validate` fails the build
 * on anything it does not recognise. This file holds wording, which is ours to
 * change without touching a validated dataset — and the split is what
 * `docs/content-guidelines.md` asks for: translations live in a dictionary,
 * never inside generated or validated content.
 *
 * Why the requirement pages needed this at all: they were the thinnest family
 * on the site, at 9% of their text unique to the page. Not because the data
 * was thin — each record carries a required count, a total, a margin, a menu
 * path and its evidence — but because the page wrapped that data in English
 * and then asked the same four boilerplate questions on all 35 pages. The
 * numbers differed; the writing did not.
 *
 * `strategy` is the fix, and the rule for it is narrow: it may restate a
 * published number, say what that number implies about when or whether to
 * bother, compare it to the other 34, or point at another page. It may not
 * add a location, a count, a condition or a name that no source states. The
 * margin is a fact; "so skip the awkward ones" is advice that follows from it;
 * "the awkward ones are in Port Gellhorn" would be invention.
 */

type RequirementCopy = {
  /** Our Spanish wording for an in-game term, never confirmed from the game. */
  name: string;
  /** The English name, kept so a page can print both. */
  nameEn: string;
  /** Our analysis of this requirement's own numbers — the margin. */
  strategy: string;
  /**
   * Where the count is read, and what shares that screen.
   *
   * A second axis rather than more of the first, because the margin was
   * already covered and repeating it at greater length would have been
   * padding. This one is worked out from the `menuPath` values across all 35:
   * nine requirements have no documented screen, nine share
   * `Progress → Activities`, eight share `Progress → Collections`, three
   * share `Map → Robberies`, and six have a screen to themselves. Which
   * neighbours a requirement has is genuinely useful — three of the robbery
   * counts can be checked in one visit — and no competitor publishes it,
   * because no competitor records the menu paths in the first place.
   */
  counter: string;
  /**
   * Our Spanish for the in-game menu path, where the dataset has an English
   * one. Absent for the nine requirements with no documented path.
   *
   * Translated whole rather than segment by segment, because a splitter gets
   * five of the 26 wrong: "Magazines, Books & Comics" carries a comma inside
   * the label, Kenton's path carries a second alternative after "or", and
   * three carry a trailing instruction. Proper nouns stay as they are —
   * Kenton Rees, Bret Vogel, WAiNK and Top Fun Drones are names.
   *
   * The page prints this with the English underneath, which is the only
   * honest way to show it: we have not seen GTA 6's Spanish menus, so our
   * wording is a translation of what a guide reported, not a label anybody
   * has read on screen.
   */
  menuPath?: string;
};

const ENTRIES = copy.requirements as Record<string, RequirementCopy>;
const GROUPS = copy.groups as Record<string, string>;

/**
 * The Spanish name, falling back to the dataset's English.
 *
 * A fallback rather than a thrown error because a requirement added to
 * `content/requirements.json` should not be able to break the build before
 * somebody has written its Spanish. It would show in English, which a test
 * catches — see `tests/requirement-copy.test.ts`, which asserts every active
 * requirement has an entry here.
 */
export function requirementName(requirement: Requirement): string {
  return ENTRIES[requirement.id]?.name ?? requirement.name;
}

/**
 * The English name, for the row that lets a reader match this page against an
 * English guide.
 *
 * Worth the line it takes: every source this site cites publishes in English,
 * so a reader checking our count against PowerPyx needs the English term. It
 * is also the one honest way to use an unconfirmed translation — print ours,
 * and show what it was translated from.
 */
export function requirementNameEn(requirement: Requirement): string {
  return ENTRIES[requirement.id]?.nameEn ?? requirement.name;
}

/** Our writing about this requirement's margin, or null if none yet. */
export function requirementStrategy(requirement: Requirement): string | null {
  return ENTRIES[requirement.id]?.strategy ?? null;
}

/** Our writing about where this requirement's count is read, or null. */
export function requirementCounter(requirement: Requirement): string | null {
  return ENTRIES[requirement.id]?.counter ?? null;
}

/** Our Spanish for the menu path, or null where the dataset has none. */
export function requirementMenuPath(requirement: Requirement): string | null {
  if (!requirement.menuPath) return null;
  return ENTRIES[requirement.id]?.menuPath ?? null;
}

/** The Spanish group name, falling back to the dataset's English. */
export function requirementGroupName(group: RequirementGroup): string {
  return GROUPS[group.id] ?? group.name;
}

/** Every id this dictionary covers, for the coverage test. */
export function requirementCopyIds(): string[] {
  return Object.keys(ENTRIES);
}
