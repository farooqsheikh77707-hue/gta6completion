import { groupHref } from "./routes";
import { requirementSlug, requirementSpare } from "./requirements";
import type { Requirement, RequirementGroup } from "./requirements";
import type { MissableClaim } from "./missables";
import type { TrackedGroup } from "./types";

/**
 * Which requirements to plan around, derived from the 35 themselves.
 *
 * The content audit asked for a completion strategy: what is easiest, where
 * there is margin, what needs everything, what can be missed. All of that is
 * already in the data and none of it was being said — the checklist showed
 * "39 of 39" and "100 of 125" in the same typeface, with nothing pointing out
 * that one of those has no room for error and the other has twenty-five
 * spare.
 *
 * Two rules this file follows.
 *
 * It changes no requirement logic. Nothing here evaluates, scores or reorders
 * the 35; it reads `required`, `totalAvailable` and the missable claims and
 * sorts. The tracker is untouched.
 *
 * And it never calls anything "easy". Difficulty is not in the data: 42 drone
 * time trials at gold is harder than 100 flamingos and the numbers say the
 * opposite. So the list the audit called "easiest requirements" is called
 * "fewest to do" here, counts what it says it counts, and the page says that
 * quantity is not difficulty.
 */

export type StrategyEntry = {
  id: string;
  slug: string;
  name: string;
  required: number;
  totalAvailable: number | null;
  /** How many you can skip. Null where the total is unknown. */
  spare: number | null;
  /** Where to go to find or do these, when a category tracks this one. */
  findHref: string | null;
};

/**
 * A list and how long it really is.
 *
 * `total` is separate from `entries.length` because the longer lists are cut
 * at `LIST_LIMIT`, and a card that printed the count of what it is showing
 * would under-report — "where the slack is" would say 8 when there are 9,
 * which is the same quiet-truncation problem the card-set table had.
 */
export type StrategyList = {
  entries: StrategyEntry[];
  total: number;
};

export type CompletionStrategy = {
  /** Every one exists and every one is needed. */
  noMargin: StrategyList;
  /** The most skippable, slack first. */
  mostSlack: StrategyList;
  /** The shortest jobs by count. Not the easiest — see the file header. */
  fewest: StrategyList;
  /** Requirements with no published total, so the margin is unknown. */
  unknownTotal: StrategyList;
};

/**
 * `r-card-sets` points at the collectibles category by default, which lists
 * the eighteen sets. /cartas lists the 480 cards inside them with directions,
 * which is what somebody planning this requirement actually needs. The one
 * override is written here rather than in the content so the category keeps
 * its own canonical page.
 */
const FIND_OVERRIDES: Record<string, string> = {
  "r-card-sets": "/cartas",
};

function toEntry(
  requirement: Requirement,
  findHref: string | null,
): StrategyEntry {
  return {
    id: requirement.id,
    slug: requirementSlug(requirement.id),
    name: requirement.name,
    required: requirement.required,
    totalAvailable: requirement.totalAvailable,
    spare: requirementSpare(requirement),
    findHref,
  };
}

/**
 * Requirement id -> the page listing the things it counts.
 *
 * Built by inverting each group's own `trackedVia`, so a category that stops
 * pointing at a requirement stops offering the link, rather than this file
 * holding a second copy of the mapping that can rot.
 */
export function findHrefByRequirement(
  groups: readonly TrackedGroup[],
): Map<string, string> {
  const map = new Map<string, string>();

  for (const group of groups) {
    if (!group.trackedVia) continue;
    map.set(group.trackedVia, groupHref(group.kind, group.slug));
  }

  for (const [id, href] of Object.entries(FIND_OVERRIDES)) {
    map.set(id, href);
  }

  return map;
}

/** How many entries each list shows before it stops being a list. */
const LIST_LIMIT = 8;

export function buildStrategy(
  requirementGroups: readonly RequirementGroup[],
  trackedGroups: readonly TrackedGroup[],
): CompletionStrategy {
  const finders = findHrefByRequirement(trackedGroups);

  const active = requirementGroups
    .flatMap((group) => group.requirements)
    .filter((requirement) => requirement.status === "active");

  const entries = active.map((requirement) =>
    toEntry(requirement, finders.get(requirement.id) ?? null),
  );

  /*
   * Only requirements that count a number of things get planned about.
   *
   * Currency is out because "$250,000 of marked bills fenced" has no total
   * available and no margin to report, and sorting it into "fewest to do"
   * beside "2 playlists" would compare a dollar figure with a count.
   *
   * Boolean is out because the only one is the story, which is not a job you
   * do a number of — it follows from the missions. Left in, it appeared under
   * "margin unknown" reading "1 needed, total unknown", which is true and
   * says nothing. The story's own planning fact is its deadline, and that has
   * its own panel.
   */
  const byId = new Map(active.map((requirement) => [requirement.id, requirement]));
  const counted = entries.filter((entry) => {
    const type = byId.get(entry.id)?.type;
    return type !== "currency" && type !== "boolean";
  });

  const withTotal = counted.filter((entry) => entry.totalAvailable !== null);

  const list = (entries: StrategyEntry[]): StrategyList => ({
    entries: entries.slice(0, LIST_LIMIT),
    total: entries.length,
  });

  return {
    noMargin: list(
      withTotal
        .filter((entry) => entry.spare === 0)
        .sort((a, b) => b.required - a.required),
    ),
    mostSlack: list(
      withTotal
        .filter((entry) => (entry.spare ?? 0) > 0)
        .sort((a, b) => (b.spare ?? 0) - (a.spare ?? 0)),
    ),
    fewest: list(
      [...counted].sort(
        (a, b) => a.required - b.required || a.name.localeCompare(b.name),
      ),
    ),
    unknownTotal: list(
      counted
        .filter((entry) => entry.totalAvailable === null)
        .sort((a, b) => a.name.localeCompare(b.name)),
    ),
  };
}

/* -------------------------------------------------------------------------- */
/* Deadlines                                                                  */
/* -------------------------------------------------------------------------- */

export type StoryDeadlines = {
  /** Missions needed for 100% that are reported gone for good if skipped. */
  permanent: number;
  /** Needed for 100%, missable, and sources disagree about recovery. */
  disputed: number;
  /** Needed for 100%, missable, but recoverable. */
  recoverable: number;
  /** Every mission the Story requirement depends on. */
  requiredTotal: number;
};

/**
 * How much of the Story requirement has a deadline on it.
 *
 * This is the one place where a missable claim meets one of the 35, and it
 * only shows up by crossing two datasets: no item in any requirement-tracked
 * category is missable, so "requirements with possible missables" looks empty
 * until you notice that the Story requirement is derived from the missions
 * and twelve of the missions it needs are reported gone for good if skipped.
 *
 * Counted from claims rather than asserted, and the three confidences are
 * kept apart, because "permanently missable" is the claim on this site most
 * likely to make somebody restart a fifty-hour save.
 */
export function storyDeadlines(
  claims: readonly MissableClaim[],
  requiredMissionIds: readonly string[],
): StoryDeadlines {
  const required = new Set(requiredMissionIds);
  const relevant = claims.filter(
    (claim) => claim.kind === "mission" && required.has(claim.entityId),
  );

  return {
    permanent: relevant.filter((claim) => claim.confidence === "permanent")
      .length,
    disputed: relevant.filter((claim) => claim.confidence === "disputed")
      .length,
    recoverable: relevant.filter((claim) => claim.confidence === "recoverable")
      .length,
    requiredTotal: required.size,
  };
}
