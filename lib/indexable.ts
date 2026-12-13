import type { RequirementGroup } from "./requirements";
import { CROSS_CHECK_AGREEMENT, isConfirmed, isCrossChecked } from "./types";
import type {
  Evidence,
  TrackedGroup,
  TrackedItem,
  VerificationStatus,
} from "./types";

/**
 * Whether a page has enough verified, original content to deserve indexing.
 *
 * A page that fails this gets a `noindex` meta tag and is left out of the
 * sitemap — but it stays crawlable. It is never blocked in robots.txt, because
 * a blocked page is a page whose noindex Google cannot see.
 */

export const CONFIRMED_ITEM_THRESHOLD = 10;

export type IndexDecision = {
  indexable: boolean;
  reason: string;
};

/** An item carries original work of ours when it has a hint or a note. */
function isDocumented(item: TrackedItem): boolean {
  return Boolean(item.hint?.trim() || item.notes?.trim());
}

/**
 * Solid enough to index.
 *
 * Either we confirmed it ourselves, or enough published sources agree on it
 * (see CROSS_CHECK_AGREEMENT). The second path exists because a launch-week
 * list compiled from several sources that agree is real information, even
 * before we have played through it — but it is labelled "cross-checked" in the
 * UI rather than passed off as verified.
 */
function isWellEvidenced(item: TrackedItem): boolean {
  return isConfirmed(item.verification.status) || isCrossChecked(item.evidence);
}

type TotalInfo = {
  total: number | null;
  totalConfirmed: boolean;
};

/**
 * The shared threshold.
 *
 *   A. at least 10 active items that are confirmed AND carry an original
 *      hint or note, or
 *   B. fully documented: the total is confirmed and every item is entered,
 *      verified and documented.
 *
 * A confirmed total on its own is never enough.
 */
export function evaluateItemSet(
  items: readonly TrackedItem[],
  totals: TotalInfo,
): IndexDecision {
  const active = items.filter((item) => item.status === "active");
  const strong = active.filter(
    (item) => isWellEvidenced(item) && isDocumented(item),
  );
  const confirmedByUs = strong.filter((item) =>
    isConfirmed(item.verification.status),
  ).length;

  if (strong.length >= CONFIRMED_ITEM_THRESHOLD) {
    const crossChecked = strong.length - confirmedByUs;
    return {
      indexable: true,
      reason:
        `${strong.length} documented items past the threshold of ${CONFIRMED_ITEM_THRESHOLD} ` +
        `(${confirmedByUs} confirmed in game, ${crossChecked} cross-checked across ` +
        `${CROSS_CHECK_AGREEMENT}+ sources)`,
    };
  }

  const { total, totalConfirmed } = totals;
  const fullyDocumented =
    totalConfirmed &&
    total !== null &&
    total > 0 &&
    active.length >= total &&
    active.every((item) => isWellEvidenced(item) && isDocumented(item));

  if (fullyDocumented) {
    return {
      indexable: true,
      reason: `fully documented: all ${active.length} of ${total} items entered, verified and documented`,
    };
  }

  return {
    indexable: false,
    reason:
      `only ${strong.length} of ${CONFIRMED_ITEM_THRESHOLD} documented items that are confirmed ` +
      `or cross-checked across ${CROSS_CHECK_AGREEMENT}+ sources` +
      (totalConfirmed && total !== null
        ? ` and ${active.length} of ${total} entered`
        : " and the total is not confirmed"),
  };
}

/**
 * How many pieces of our own writing a page must carry before it is worth
 * indexing. Judged per page rather than per item: a mission list earns its
 * place through chapter intros, character tags and missable warnings, not by
 * writing a note against all 91 entries.
 */
export const MIN_ORIGINAL_NOTES = 5;

/**
 * The 100% requirements page. Its original content is the per-requirement
 * unlock notes, which is where our own explanation of each requirement lives.
 */
export function requirementsPageIsIndexable(
  groups: readonly RequirementGroup[],
): IndexDecision {
  const active = groups
    .flatMap((group) => group.requirements)
    .filter((requirement) => requirement.status === "active");

  const wellEvidenced = active.filter(
    (requirement) =>
      isConfirmed(requirement.verification.status as VerificationStatus) ||
      isCrossChecked(requirement.evidence),
  );

  const documented = active.filter(
    (requirement) =>
      requirement.unlockNote?.trim() || requirement.notes?.trim(),
  );

  if (
    wellEvidenced.length >= CONFIRMED_ITEM_THRESHOLD &&
    documented.length >= MIN_ORIGINAL_NOTES
  ) {
    return {
      indexable: true,
      reason:
        `${wellEvidenced.length} requirements confirmed or cross-checked, ` +
        `${documented.length} with our own notes`,
    };
  }

  return {
    indexable: false,
    reason:
      `${wellEvidenced.length} of ${CONFIRMED_ITEM_THRESHOLD} well-evidenced requirements ` +
      `and ${documented.length} of ${MIN_ORIGINAL_NOTES} with our own notes`,
  };
}

/**
 * One requirement's own page.
 *
 * Judged differently from a category page, because there are no items to
 * count — a requirement is a single record. What makes the page worth reading
 * is a well-evidenced figure plus our own explanation of it, and it ships
 * with a working counter either way. A single-sourced requirement does not
 * qualify, however useful the counter is.
 */
export function requirementPageIsIndexable(requirement: {
  verification: { status: string };
  unlockNote: string | null;
  notes: string | null;
  evidence: Evidence | null;
}): boolean {
  const wellEvidenced =
    isConfirmed(requirement.verification.status as VerificationStatus) ||
    isCrossChecked(requirement.evidence);

  const documented = Boolean(
    requirement.unlockNote?.trim() || requirement.notes?.trim(),
  );

  return wellEvidenced && documented;
}

/**
 * The missions page.
 *
 * A 91-mission list does not earn indexing by having a note against every
 * entry — it earns it through page-level writing of our own. The gate is a
 * chapter intro for every chapter: until those exist the page stays noindex,
 * however well-sourced the mission names are. Character tags and missable
 * warnings add to the page's own content but are not gates, since they only
 * apply to some missions.
 */
export function missionsPageIsIndexable(
  chapters: readonly TrackedGroup[],
): IndexDecision {
  const withItems = chapters.filter((chapter) =>
    chapter.items.some((item) => item.status === "active"),
  );

  if (withItems.length === 0) {
    return { indexable: false, reason: "no missions entered yet" };
  }

  const activeItems = withItems.flatMap((chapter) =>
    chapter.items.filter((item) => item.status === "active"),
  );
  const wellEvidenced = activeItems.filter(isWellEvidenced);

  const missingIntros = withItems.filter((chapter) => !chapter.blurb?.trim());
  const characterTags = activeItems.filter((item) => item.character?.trim());
  const missableWarnings = activeItems.filter((item) => item.missable !== null);

  if (missingIntros.length > 0) {
    return {
      indexable: false,
      reason:
        `${missingIntros.length} of ${withItems.length} chapters still have no intro ` +
        `(${missingIntros.map((chapter) => chapter.id).join(", ")})`,
    };
  }

  if (wellEvidenced.length < CONFIRMED_ITEM_THRESHOLD) {
    return {
      indexable: false,
      reason:
        `only ${wellEvidenced.length} of ${CONFIRMED_ITEM_THRESHOLD} missions confirmed ` +
        `or cross-checked across ${CROSS_CHECK_AGREEMENT}+ sources`,
    };
  }

  return {
    indexable: true,
    reason:
      `${wellEvidenced.length} missions confirmed or cross-checked, ` +
      `${withItems.length} chapter intros, ${characterTags.length} character tags, ` +
      `${missableWarnings.length} missable warnings`,
  };
}

/** Trophies need a larger corroborated set than a normal list page. */
export const TROPHY_THRESHOLD = 20;

/**
 * The trophies page. Its original content is the unlock condition written
 * against each trophy, so the gate is a large corroborated set plus our own
 * wording on most of them.
 */
export function trophiesPageIsIndexable(
  trophies: readonly {
    status: string;
    requirement: string | null;
    verification: { status: string };
    evidence: Evidence | null;
  }[],
): IndexDecision {
  const active = trophies.filter((trophy) => trophy.status === "active");

  const wellEvidenced = active.filter(
    (trophy) =>
      isConfirmed(trophy.verification.status as VerificationStatus) ||
      isCrossChecked(trophy.evidence),
  );
  const documented = active.filter((trophy) => trophy.requirement?.trim());

  if (
    wellEvidenced.length >= TROPHY_THRESHOLD &&
    documented.length >= MIN_ORIGINAL_NOTES
  ) {
    return {
      indexable: true,
      reason:
        `${wellEvidenced.length} trophies confirmed or cross-checked, ` +
        `${documented.length} with an unlock condition in our own words`,
    };
  }

  return {
    indexable: false,
    reason:
      `${wellEvidenced.length} of ${TROPHY_THRESHOLD} well-evidenced trophies ` +
      `and ${documented.length} of ${MIN_ORIGINAL_NOTES} documented`,
  };
}

/** A guide has to be substantial, not one line, before it earns indexing. */
export const MIN_GUIDE_SECTIONS = 4;
export const MIN_GUIDE_WORDS = 250;

export function guideIsSubstantial(group: TrackedGroup): boolean {
  if (group.guide.length < MIN_GUIDE_SECTIONS) return false;

  const words = group.guide.reduce(
    (total, section) => total + section.body.trim().split(/\s+/).length,
    0,
  );

  return words >= MIN_GUIDE_WORDS;
}

/**
 * A collectible category page.
 *
 * Judged on its items first, as it always was. But a category with no items
 * can still be worth reading: the written guide — how to recognise the thing,
 * how to collect it, what the counter does, what you get — is what someone
 * searching actually wants, and it is our own writing with sources behind it.
 *
 * This matters because nine categories were `noindex` purely for having no
 * item list, while carrying nothing else either. The answer was never to
 * lower the item bar; it was to write the guide. So a category qualifies on
 * a substantial guide, and a thin one still does not.
 */
export function groupIsIndexable(group: TrackedGroup): IndexDecision {
  const byItems = evaluateItemSet(group.items, {
    total: group.total,
    totalConfirmed: group.totalConfirmed,
  });
  if (byItems.indexable) return byItems;

  if (guideIsSubstantial(group)) {
    return {
      indexable: true,
      reason: `${group.guide.length} guide sections in our own words, with sources`,
    };
  }

  return byItems;
}

/** How many breakdown parts count as real work on a total's composition. */
export const MIN_BREAKDOWN_PARTS = 3;

/**
 * A catalogue domain page — vehicles, animals, weapons.
 *
 * These have no per-item work to judge, and that is on purpose: no source
 * publishes a verified list of all 277 vehicles, so we publish none either.
 * What the page does carry is a corroborated headline total, our own account
 * of how many the 100% requirement actually needs, and a breakdown of what
 * the total is made of. That is what a reader comes for, so that is what the
 * gate measures. A domain that does have items is judged the normal way, and
 * one with a single-sourced total never qualifies on counts alone.
 */
export function catalogueGroupIsIndexable(group: TrackedGroup): IndexDecision {
  const byItems = groupIsIndexable(group);
  if (byItems.indexable) return byItems;

  if (!isCrossChecked(group.evidence)) {
    return {
      indexable: false,
      reason:
        `headline total is reported by ${group.evidence?.agreement ?? 0} source(s), ` +
        `short of the ${CROSS_CHECK_AGREEMENT} that agree`,
    };
  }

  if (group.total === null) {
    return { indexable: false, reason: "no headline total" };
  }

  if (!group.blurb?.trim()) {
    return { indexable: false, reason: "no explanation of our own" };
  }

  if (group.breakdown.length < MIN_BREAKDOWN_PARTS) {
    return {
      indexable: false,
      reason: `${group.breakdown.length} of ${MIN_BREAKDOWN_PARTS} breakdown parts`,
    };
  }

  return {
    indexable: true,
    reason:
      `total of ${group.total} cross-checked across ${group.evidence?.agreement} sources, ` +
      `broken into ${group.breakdown.length} parts`,
  };
}

/**
 * For single pages that cover several groups (/misiones, /actividades): judge
 * the union of their items. The combined total only counts as confirmed when
 * every group's total is.
 */
export function aggregateIsIndexable(
  groups: readonly TrackedGroup[],
): IndexDecision {
  if (groups.length === 0) {
    return { indexable: false, reason: "no groups entered yet" };
  }

  const items = groups.flatMap((group) => group.items);
  const allTotalsConfirmed = groups.every(
    (group) => group.totalConfirmed && group.total !== null,
  );

  return evaluateItemSet(items, {
    total: allTotalsConfirmed
      ? groups.reduce((acc, group) => acc + (group.total ?? 0), 0)
      : null,
    totalConfirmed: allTotalsConfirmed,
  });
}

/**
 * The hub page qualifies as soon as one of its categories does. `judge` lets
 * a hub apply its own section's gate — the catalogue's is not item-based.
 */
export function hubIsIndexable(
  groups: readonly TrackedGroup[],
  judge: (group: TrackedGroup) => IndexDecision = groupIsIndexable,
): IndexDecision {
  const qualifying = groups.filter((group) => judge(group).indexable);

  if (qualifying.length > 0) {
    return {
      indexable: true,
      reason: `${qualifying.length} indexable categor${qualifying.length === 1 ? "y" : "ies"}`,
    };
  }

  return { indexable: false, reason: "no category passes the threshold yet" };
}

