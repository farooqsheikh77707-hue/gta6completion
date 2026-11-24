import type { MissableClaim } from "./missables";
import type { RequirementGroup, RequirementState } from "./requirements";
import { evaluateRequirements, requirementSlug } from "./requirements";
import { groupHref } from "./routes";
import type { TrackedGroup } from "./types";

/**
 * The next-best-action planner.
 *
 * Answers "what should I do next" from what the player has actually ticked,
 * plus a little context they type in. It never claims to read a save file,
 * because on a console there is nothing to read.
 *
 * Spec 9.2 sets a priority order of seven tiers. Four of them can be answered
 * from the data we publish; three cannot, and this module reports those as
 * explicitly unavailable rather than quietly skipping them. A planner that
 * silently drops "nearby objectives" looks complete and is lying; one that
 * says "no coordinates are published, so I cannot do proximity" is useful and
 * honest about its edges.
 *
 * Every suggestion carries its own `reason`. A recommendation a player cannot
 * interrogate is just an opinion, and the point of this site is that you can
 * always see why it believes something.
 */

export type SuggestionKind =
  | "missable"
  | "story"
  | "requirement"
  | "unfinished";

/** Spec 9.2's order. Lower sorts first. */
export const TIER: Record<SuggestionKind, number> = {
  missable: 1,
  story: 2,
  requirement: 4,
  unfinished: 5,
};

export type Suggestion = {
  id: string;
  title: string;
  kind: SuggestionKind;
  /** Shown to the player, always. Never omitted or generic. */
  reason: string;
  href: string;
  tier: number;
  /** How much is left, for a counted requirement. */
  gap: number | null;
  /** True where the title itself is a story spoiler. */
  spoiler: boolean;
};

/** What the planner cannot consider, and why. Surfaced in the UI. */
export type PlannerLimit = {
  tier: string;
  reason: string;
};

export type PlannerGoal = "official-100" | "trophies" | "everything";

export type PlannerContext = {
  /** Group id of the chapter the player says they are in, or null. */
  chapter: string | null;
  character: "jason" | "lucia" | null;
  goals: PlannerGoal[];
};

export const EMPTY_CONTEXT: PlannerContext = {
  chapter: null,
  character: null,
  goals: ["official-100"],
};

export type PlannerInput = {
  context: PlannerContext;
  checked: ReadonlySet<string>;
  counts: Readonly<Record<string, number>>;
  requirementGroups: readonly RequirementGroup[];
  missionChapters: readonly TrackedGroup[];
  otherGroups: readonly TrackedGroup[];
  missables: readonly MissableClaim[];
  requiredMissionIds: readonly string[];
};

export type PlannerResult = {
  suggestions: Suggestion[];
  limits: PlannerLimit[];
};

const MAX_SUGGESTIONS = 12;

/* -------------------------------------------------------------------------- */
/* Tier 1: content that may become unavailable                                */
/* -------------------------------------------------------------------------- */

/**
 * Missables first, and within them the settled claims before the disputed
 * ones — a player should act on "this is gone after Chapter 1" before
 * "guides disagree about whether this is gone".
 */
/**
 * How many missables the planner will raise at once.
 *
 * Needed as soon as real missable data existed. With seventeen published
 * warnings and a twelve-slot list, this tier filled the whole plan and pushed
 * out the story and requirement suggestions entirely — the page stopped
 * answering "what next" and became a wall of warnings. Each tier caps itself
 * for the same reason story missions do.
 */
const MAX_MISSABLES = 4;

/** Act on a settled loss before a disputed one, and on a loss before a delay. */
const CONFIDENCE_ORDER = { permanent: 0, disputed: 1, recoverable: 2 } as const;

function missableSuggestions(input: PlannerInput): Suggestion[] {
  return input.missables
    .filter((claim) => !input.checked.has(claim.entityId))
    .slice()
    .sort(
      (a, b) =>
        (CONFIDENCE_ORDER[a.confidence] ?? 3) -
          (CONFIDENCE_ORDER[b.confidence] ?? 3) ||
        a.entityName.localeCompare(b.entityName),
    )
    .slice(0, MAX_MISSABLES)
    .map((claim) => {
      // The authored value is an id; the label is what reads in a sentence.
      const after = claim.missable.lockedAfterLabel ?? claim.missable.lockedAfter;
      return {
      id: claim.entityId,
      title: claim.entityName,
      kind: "missable" as const,
      reason:
        claim.confidence === "disputed"
          ? `Sources disagree about whether this can be missed after ${after}. The safe option costs nothing, so it is worth doing now.`
          : claim.confidence === "permanent"
            ? `Reported to be gone for good after ${after}.`
            : `Missable after ${after}, though recoverable later.`,
      href: claim.href,
      tier: TIER.missable + (claim.confidence === "disputed" ? 0.5 : 0),
      gap: null,
      spoiler: claim.spoiler,
      };
    });
}

/* -------------------------------------------------------------------------- */
/* Tier 2: story progression                                                  */
/* -------------------------------------------------------------------------- */

/**
 * The next unticked mission in the chapter the player says they are in.
 *
 * Chapter order and mission order within a chapter are both real in the data,
 * so this is derivable. A true unlock-dependency graph is not: no mission
 * records carry prerequisites, so the planner does not pretend to know what
 * unlocks what.
 */
function storySuggestions(input: PlannerInput): Suggestion[] {
  const { chapter, character } = input.context;
  if (chapter === null) return [];

  const group = input.missionChapters.find((entry) => entry.id === chapter);
  if (!group) return [];

  const next = group.items
    .filter((item) => item.status === "active" && !input.checked.has(item.id))
    .filter((item) =>
      // Only filter by character where the mission records one; an untagged
      // mission is not evidence that it belongs to the other character.
      character === null || item.character === null
        ? true
        : item.character === character,
    )
    .slice(0, 3);

  return next.map((item) => ({
    id: item.id,
    title: item.name,
    kind: "story" as const,
    reason:
      item.character !== null && character !== null
        ? `Next unticked mission in ${group.name}, and it is one of ${item.character === "jason" ? "Jason" : "Lucia"}'s.`
        : `Next unticked mission in ${group.name}.`,
    href: groupHref(group.kind, group.slug),
    tier: TIER.story,
    gap: null,
    spoiler: item.spoiler,
  }));
}

/* -------------------------------------------------------------------------- */
/* Tier 4: official 100%                                                      */
/* -------------------------------------------------------------------------- */

/**
 * Unmet requirements, smallest remaining gap first.
 *
 * Smallest-first on purpose: finishing something that needs two more is
 * better advice than starting something that needs two hundred, and it is
 * the ordering a player chasing the gold trophy actually wants.
 */
function requirementSuggestions(input: PlannerInput): Suggestion[] {
  const summary = evaluateRequirements(input.requirementGroups, {
    checked: input.checked,
    counts: input.counts,
    storyComplete:
      input.requiredMissionIds.length > 0 &&
      input.requiredMissionIds.every((id) => input.checked.has(id)),
  });

  const unmet = summary.groups
    .flatMap((group) => group.requirements)
    .filter((state: RequirementState) => !state.met)
    // A derived requirement is not an action in itself: finishing the story
    // is what satisfies it, and the story tier already covers that.
    .filter((state) => state.requirement.derivedFrom === null);

  return unmet
    .map((state) => {
      const gap = state.requirement.required - state.value;

      return {
        id: state.requirement.id,
        title: state.requirement.name,
        kind: "requirement" as const,
        reason:
          state.value > 0
            ? `${gap} short of the ${state.requirement.required} needed for official 100%.`
            : `Needed for official 100%, and you have not started it.`,
        href: `/requirements/${requirementSlug(state.requirement.id)}`,
        tier: TIER.requirement,
        gap,
        spoiler: false,
      };
    })
    .sort((a, b) => (a.gap ?? 0) - (b.gap ?? 0));
}

/* -------------------------------------------------------------------------- */
/* Tier 5: unfinished elsewhere                                               */
/* -------------------------------------------------------------------------- */

/** Groups already started but not done — cheap wins over fresh starts. */
function unfinishedSuggestions(input: PlannerInput): Suggestion[] {
  return input.otherGroups
    .map((group) => {
      const active = group.items.filter((item) => item.status === "active");
      const done = active.filter((item) => input.checked.has(item.id)).length;
      return { group, active: active.length, done };
    })
    .filter((entry) => entry.done > 0 && entry.done < entry.active)
    .sort((a, b) => b.done / b.active - a.done / a.active)
    .map((entry) => ({
      id: entry.group.id,
      title: entry.group.name,
      kind: "unfinished" as const,
      reason: `Already started: ${entry.done} of ${entry.active} ticked, so ${entry.active - entry.done} left.`,
      href: groupHref(entry.group.kind, entry.group.slug),
      tier: TIER.unfinished,
      gap: entry.active - entry.done,
      spoiler: false,
    }));
}

/* -------------------------------------------------------------------------- */
/* What the planner cannot do                                                 */
/* -------------------------------------------------------------------------- */

/**
 * Reported rather than hidden. Each entry names the tier from spec 9.2 that
 * is missing and the data that would enable it, so the gap is actionable
 * instead of mysterious.
 */
export function plannerLimits(input: PlannerInput): PlannerLimit[] {
  const limits: PlannerLimit[] = [];

  const anyLocation = [...input.missionChapters, ...input.otherGroups].some(
    (group) =>
      group.items.some(
        (item) => item.status === "active" && item.locations.length > 0,
      ),
  );

  if (!anyLocation) {
    limits.push({
      tier: "Nearby objectives",
      reason:
        "No verified coordinates are published yet, so there is no way to know what is close to you. Route planning is off for the same reason — calling a route efficient without locations would be guesswork.",
    });
    limits.push({
      tier: "Region exploration",
      reason:
        "No item records carry a region yet, so the planner cannot suggest somewhere to go and sweep.",
    });
  }

  const anyPrerequisite = input.missionChapters.some((group) =>
    group.items.some((item) => item.prerequisites.length > 0),
  );

  if (!anyPrerequisite) {
    limits.push({
      tier: "Unlock dependencies",
      reason:
        "No mission records state what unlocks what, so suggestions follow chapter order rather than a real dependency graph. The planner will not invent an unlock condition.",
    });
  }

  return limits;
}

/* -------------------------------------------------------------------------- */
/* Plan                                                                       */
/* -------------------------------------------------------------------------- */

export function planNextActions(input: PlannerInput): PlannerResult {
  const wantsTrophies = input.context.goals.includes("trophies");
  const wantsEverything = input.context.goals.includes("everything");
  const wantsOfficial =
    input.context.goals.includes("official-100") || input.context.goals.length === 0;

  const suggestions = [
    // Tier 1 always applies: losing content is bad whatever you are chasing.
    ...missableSuggestions(input),
    ...storySuggestions(input),
    ...(wantsOfficial || wantsTrophies ? requirementSuggestions(input) : []),
    ...(wantsEverything ? unfinishedSuggestions(input) : []),
  ];

  // Stable: tier, then the smaller job, then the title.
  suggestions.sort(
    (a, b) =>
      a.tier - b.tier ||
      (a.gap ?? Number.MAX_SAFE_INTEGER) - (b.gap ?? Number.MAX_SAFE_INTEGER) ||
      a.title.localeCompare(b.title),
  );

  // One entity should not appear twice through two tiers.
  const seen = new Set<string>();
  const deduped = suggestions.filter((entry) => {
    if (seen.has(entry.id)) return false;
    seen.add(entry.id);
    return true;
  });

  return {
    suggestions: deduped.slice(0, MAX_SUGGESTIONS),
    limits: plannerLimits(input),
  };
}
