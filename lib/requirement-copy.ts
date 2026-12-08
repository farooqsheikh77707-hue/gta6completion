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
  /** Our analysis of this requirement's own numbers. */
  strategy: string;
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

/** Our writing about this requirement specifically, or null if none yet. */
export function requirementStrategy(requirement: Requirement): string | null {
  return ENTRIES[requirement.id]?.strategy ?? null;
}

/** The Spanish group name, falling back to the dataset's English. */
export function requirementGroupName(group: RequirementGroup): string {
  return GROUPS[group.id] ?? group.name;
}

/** Every id this dictionary covers, for the coverage test. */
export function requirementCopyIds(): string[] {
  return Object.keys(ENTRIES);
}
