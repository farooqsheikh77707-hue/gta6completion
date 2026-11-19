import { CROSS_CHECK_AGREEMENT, isConfirmed, isCrossChecked } from "./types";
import type { TrackedGroup, TrackedItem } from "./types";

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
 * Either we confirmed it ourselves, or enough independent sources agree on it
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

export function groupIsIndexable(group: TrackedGroup): IndexDecision {
  return evaluateItemSet(group.items, {
    total: group.total,
    totalConfirmed: group.totalConfirmed,
  });
}

/**
 * For single pages that cover several groups (/missions, /activities): judge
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

/** The hub page qualifies as soon as one of its categories does. */
export function hubIsIndexable(
  groups: readonly TrackedGroup[],
): IndexDecision {
  const qualifying = groups.filter((group) => groupIsIndexable(group).indexable);

  if (qualifying.length > 0) {
    return {
      indexable: true,
      reason: `${qualifying.length} indexable categor${qualifying.length === 1 ? "y" : "ies"}`,
    };
  }

  return { indexable: false, reason: "no category passes the threshold yet" };
}

