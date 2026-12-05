import { missionSlug } from "./missions";
import { groupHref } from "./routes";
import { requirementSlug } from "./requirements";
import type { Requirement, RequirementGroup } from "./requirements";
import type { Trophy } from "./trophies";
import type { TrackedGroup, TrackedItem } from "./types";

/**
 * What stands between a player and each trophy, read off their own tracker.
 *
 * The point of this file is the one thing a trophy guide cannot do and this
 * site can: we already track the 35 official requirements and the 55 trophies
 * separately, so we can answer "what do I still need for the platinum?" from
 * numbers somebody has actually entered, rather than from a generic roadmap.
 *
 * Two kinds of link get a trophy to something trackable, and they are built
 * very differently on purpose:
 *
 *   - mission and chapter links are DERIVED here from the trophy's own
 *     wording, because they can be. "Complete Gone Fishing." names a mission;
 *     matching that to the mission called Gone Fishing is reading, not
 *     guessing, and a derived link cannot drift from the text.
 *   - counter links are AUTHORED in content/trophies.json, because no rule
 *     gets from "Complete 250 stunts." to the counter named "Stunts
 *     Completed" without a keyword table nobody could check. See
 *     trophyTracksSchema for why that is acceptable there and was not
 *     acceptable for map areas.
 *
 * What is NOT here matters as much. There is no difficulty rating and no
 * completion-time estimate, because no source we hold states either for any
 * trophy, and a made-up difficulty is worse than none: it is the number a
 * reader plans their week around. The same goes for the five trophies that
 * name a character's last mission — see UNRESOLVED_LAST_MISSION.
 */

/**
 * The trophy awarded for reaching 100%, which is the whole official checklist
 * rather than any one counter. Named rather than pattern-matched because it is
 * a single trophy and a regex over "Reach 100% completion." would be pretending
 * to be general.
 */
export const FULL_COMPLETION_TROPHY = "t-a-long-road";

/** `Complete X.` / `Finish X.` where X is a mission by name. */
const NAMED_MISSION = /^(?:Complete|Finish) (.+)\.$/;

/** `Complete Chapter 3.` */
const NUMBERED_CHAPTER = /^Complete Chapter (\d+)\.$/;

/** `Complete the final chapter.` */
const FINAL_CHAPTER = /^Complete the final chapter\.$/;

/**
 * `Finish Randy's last mission.` — matched only so we can explain the gap.
 *
 * Five hidden trophies are worded this way and none of them gets a link. Two of
 * the five name somebody who is not a mission giver in our data at all, and for
 * the other three we cannot say which mission is *last*: content/missions.json
 * states plainly that the order varies between playthroughs, so "the last one
 * in our list" is our list's artefact, not a fact about the game. Pointing a
 * reader at the wrong mission would cost them the trophy they were checking.
 */
const UNRESOLVED_LAST_MISSION = /^Finish (.+?)'s last mission\.$/;

/** How a trophy's ask compares with what the 100% checklist asks. */
export type TrophyDemand =
  /** Less than 100% needs, so it arrives on the way there. */
  | "free-with-100"
  /** Exactly what 100% needs. */
  | "same-as-100"
  /** More than 100% needs, or not on the checklist at all. */
  | "beyond-100"
  /** No published total to compare against. */
  | "unknown";

export const DEMAND_LABEL: Record<TrophyDemand, string> = {
  "free-with-100": "Comes with 100%",
  "same-as-100": "Same as 100%",
  "beyond-100": "Extra work",
  unknown: "Not comparable",
};

export const DEMAND_HELP: Record<TrophyDemand, string> = {
  "free-with-100":
    "This trophy asks for fewer than the 100% checklist does, so you pass it on the way and never have to come back for it.",
  "same-as-100":
    "This trophy and the 100% checklist ask for the same number, so finishing one finishes the other.",
  "beyond-100":
    "This trophy asks for more than the 100% checklist does, so reaching 100% is not enough on its own.",
  unknown:
    "Nobody has published a total for this, so we cannot say whether 100% covers it.",
};

export function trophyDemand(
  need: number | null,
  required: number | null,
): TrophyDemand {
  if (need === null || required === null) return "unknown";
  if (need < required) return "free-with-100";
  if (need === required) return "same-as-100";
  return "beyond-100";
}

/** Where a reader can go and act on a trophy. */
export type TrophyWhere = { label: string; href: string };

export type TrophyTarget =
  /** Follows from the other 54 rather than being earned. */
  | { kind: "platinum" }
  /** The whole official checklist. */
  | { kind: "full-completion" }
  | {
      kind: "mission";
      missionId: string;
      missionName: string;
      /** True where naming the mission is itself a story spoiler. */
      spoiler: boolean;
      chapterName: string;
      where: TrophyWhere;
    }
  | {
      kind: "chapter";
      chapterId: string;
      chapterName: string;
      missionIds: readonly string[];
      where: TrophyWhere;
    }
  | {
      kind: "counter";
      /** The 100% requirement whose counter this reads. */
      requirement: Requirement;
      /** Resolved from `tracks.need`, or the total where it asks for all. */
      need: number | null;
      caveat: string | null;
      demand: TrophyDemand;
      where: TrophyWhere;
      /** The category counted through this requirement, where there is one. */
      category: TrophyWhere | null;
    }
  | {
      kind: "group";
      group: TrackedGroup;
      need: number | null;
      caveat: string | null;
      demand: TrophyDemand;
      where: TrophyWhere;
    }
  /** Nothing in the tracker follows this one, with the reason. */
  | { kind: "unfollowed"; why: string };

export type RoadmapContent = {
  chapters: readonly TrackedGroup[];
  requirementGroups: readonly RequirementGroup[];
  allGroups: readonly TrackedGroup[];
};

function missionWhere(mission: TrackedItem): TrophyWhere {
  // Missions have their own pages, and that is where the walkthrough is, so a
  // trophy that depends on one should land on the steps rather than the index.
  return { label: "Walkthrough", href: `/missions/${missionSlug(mission.id)}` };
}

/**
 * What a trophy needs, as far as the data establishes it.
 *
 * Order matters: the authored counter link is checked before the wording rules
 * so that a counter can be attached to a trophy whose wording also happens to
 * look like a mission, and `unfollowed` is the deliberate default rather than a
 * fallback nobody meant to hit.
 */
export function trophyTarget(
  trophy: Trophy,
  content: RoadmapContent,
): TrophyTarget {
  if (trophy.tier === "platinum") return { kind: "platinum" };
  if (trophy.id === FULL_COMPLETION_TROPHY) return { kind: "full-completion" };

  const tracks = trophy.tracks;

  if (tracks?.requirementId) {
    const requirement = content.requirementGroups
      .flatMap((group) => group.requirements)
      .find((entry) => entry.id === tracks.requirementId);

    if (requirement) {
      // `need: null` means the trophy asks for every one of them, which is the
      // requirement's own total rather than a number typed twice.
      const need = tracks.need ?? requirement.totalAvailable;
      const category =
        content.allGroups.find(
          (group) => group.trackedVia === requirement.id,
        ) ?? null;

      return {
        kind: "counter",
        requirement,
        need,
        caveat: tracks.caveat,
        demand: trophyDemand(need, requirement.required),
        where: {
          label: "Enter your count",
          href: `/requirements/${requirementSlug(requirement.id)}`,
        },
        category:
          category && category.guide.length > 0
            ? {
                label: `${category.name} guide`,
                href: groupHref(category.kind, category.slug),
              }
            : null,
      };
    }
  }

  if (tracks?.groupId) {
    const group = content.allGroups.find((each) => each.id === tracks.groupId);
    if (group) {
      const need = tracks.need ?? group.total;
      return {
        kind: "group",
        group,
        need,
        caveat: tracks.caveat,
        // A group outside the 100% checklist is extra work by definition, so
        // there is no requirement to compare against.
        demand: group.requiredFor100 === false ? "beyond-100" : "unknown",
        where: {
          label: `Tick them off`,
          href: groupHref(group.kind, group.slug),
        },
      };
    }
  }

  const stated = trophy.requirement;
  if (stated === null) {
    return {
      kind: "unfollowed",
      why: "No source states how this one unlocks, so there is nothing to follow.",
    };
  }

  const chapterNumber = NUMBERED_CHAPTER.exec(stated);
  if (chapterNumber) {
    // Chapter ids are zero-padded: Chapter 3 is ch03.
    const id = `ch${chapterNumber[1].padStart(2, "0")}`;
    const chapter = content.chapters.find((each) => each.id === id);
    if (chapter) return chapterTarget(chapter);
  }

  if (FINAL_CHAPTER.test(stated) && content.chapters.length > 0) {
    return chapterTarget(content.chapters[content.chapters.length - 1]);
  }

  const named = NAMED_MISSION.exec(stated);
  if (named) {
    const wanted = named[1].toLowerCase();
    for (const chapter of content.chapters) {
      const mission = chapter.items.find(
        (item) =>
          item.status === "active" && item.name.toLowerCase() === wanted,
      );
      if (mission) {
        return {
          kind: "mission",
          missionId: mission.id,
          missionName: mission.name,
          spoiler: mission.spoiler,
          chapterName: chapter.name,
          where: missionWhere(mission),
        };
      }
    }
  }

  if (UNRESOLVED_LAST_MISSION.test(stated)) {
    return {
      kind: "unfollowed",
      why:
        "This names a character's last mission. Our mission list does not " +
        "establish which one that is — the published order varies between " +
        "playthroughs — so we do not point you at a guess.",
    };
  }

  return {
    kind: "unfollowed",
    why: "A one-off feat with nothing to count, so you will know when you have done it.",
  };
}

function chapterTarget(chapter: TrackedGroup): TrophyTarget {
  return {
    kind: "chapter",
    chapterId: chapter.id,
    chapterName: chapter.name,
    missionIds: chapter.items
      .filter((item) => item.status === "active")
      .map((item) => item.id),
    where: { label: "Chapter walkthrough", href: "/missions" },
  };
}

/* -------------------------------------------------------------------------- */
/* The platinum roadmap                                                       */
/* -------------------------------------------------------------------------- */

/**
 * Everything needed to follow one trophy's progress, and nothing more.
 *
 * A `TrophyTarget` carries a whole requirement and, for the one group-tracked
 * trophy, sixteen items — fine on the server, wasteful to serialise into the
 * page and send to a browser that only needs to compare two numbers. So the
 * target does the rendering and the spec does the arithmetic, and the
 * arithmetic lives in one function both sides call rather than two that drift.
 */
export type TrophySpec = {
  kind: TrophyTarget["kind"];
  /** Ticks that advance it: one mission, a chapter's missions, a group's items. */
  itemIds: string[];
  /** The counter that advances it, where one does. */
  requirementId: string | null;
  /** What a hand-tick on that requirement is worth, which is all of it. */
  requirementRequired: number | null;
  /** What the trophy asks for. Null where nothing can measure it. */
  need: number | null;
};

export function trophySpec(target: TrophyTarget): TrophySpec {
  const base: TrophySpec = {
    kind: target.kind,
    itemIds: [],
    requirementId: null,
    requirementRequired: null,
    need: null,
  };

  switch (target.kind) {
    case "mission":
      return { ...base, itemIds: [target.missionId], need: 1 };
    case "chapter":
      return {
        ...base,
        itemIds: [...target.missionIds],
        need: target.missionIds.length,
      };
    case "counter":
      return {
        ...base,
        requirementId: target.requirement.id,
        requirementRequired: target.requirement.required,
        need: target.need,
      };
    case "group":
      return {
        ...base,
        itemIds: target.group.items
          .filter((item) => item.status === "active")
          .map((item) => item.id),
        need: target.need,
      };
    default:
      return base;
  }
}

export type RoadmapProgress = {
  checked: ReadonlySet<string>;
  counts: Readonly<Record<string, number>>;
  /** Whether every mission marked requiredFor100 is ticked. */
  storyComplete: boolean;
  /** Requirements met out of the 35, so the 100% trophy can report honestly. */
  requirementsMet: number;
  requirementsTotal: number;
};

/** The measurement, without the rendering detail. Shared by server and client. */
export type StepState = {
  earned: boolean;
  /** What is left, in one line. Null once earned. */
  outstanding: string | null;
  /** 0-100 where the tracker can measure it, null where it cannot. */
  percent: number | null;
  /** True where nothing in the tracker can follow this trophy. */
  unfollowed: boolean;
};

export type RoadmapStep = StepState & {
  trophy: Trophy;
  target: TrophyTarget;
};

export type PlatinumRoadmap = {
  earned: number;
  total: number;
  /** Trophies the tracker can follow, hardest-to-know last. */
  steps: RoadmapStep[];
  /** Outstanding and measurable. */
  remainingTracked: number;
  /** Outstanding with nothing to measure. */
  remainingUnfollowed: number;
  /** Outstanding trophies that reaching 100% would earn on the way. */
  freeWith100: number;
  /** Outstanding trophies that ask for more than 100% does. */
  beyond100: number;
  /** Outstanding hidden trophies, counted so they can be reported unnamed. */
  remainingHidden: number;
};

function percentOf(value: number, need: number): number {
  if (need <= 0) return 100;
  return Math.max(0, Math.min(100, Math.floor((value / need) * 100)));
}

function countTicked(
  ids: readonly string[],
  checked: ReadonlySet<string>,
): number {
  return ids.filter((id) => checked.has(id)).length;
}

/**
 * How far along one trophy is.
 *
 * Works from the slim spec rather than the target so the browser can run the
 * same code the page was rendered with. `outstanding` is null only when the
 * trophy is earned: everything else says something, including "we cannot
 * follow this", because a blank row reads as a bug and sends somebody looking
 * for a number that was never there.
 *
 * `unfollowedWhy` is passed in rather than read off a target: it is the only
 * thing the measurement needs from the rendering side, and threading it keeps
 * this function free of the fat type.
 */
export function stepState(
  trophyId: string,
  spec: TrophySpec,
  progress: RoadmapProgress,
  options: {
    /** Active trophies other than the platinum, for the platinum itself. */
    otherTrophyIds?: readonly string[];
    unfollowedWhy?: string;
  } = {},
): StepState {
  const earnedByHand = progress.checked.has(trophyId);

  switch (spec.kind) {
    case "platinum": {
      const others = options.otherTrophyIds ?? [];
      const have = countTicked(others, progress.checked);
      const left = others.length - have;
      return {
        earned: others.length > 0 && left === 0,
        outstanding:
          left === 0
            ? null
            : `${left} other ${left === 1 ? "trophy" : "trophies"} to go`,
        percent: others.length > 0 ? percentOf(have, others.length) : null,
        unfollowed: false,
      };
    }

    case "full-completion": {
      const met = progress.requirementsMet;
      const total = progress.requirementsTotal;
      const done = total > 0 && met >= total;
      return {
        earned: earnedByHand || done,
        outstanding: done
          ? null
          : `${total - met} of the ${total} requirements still to meet`,
        percent: total > 0 ? percentOf(met, total) : null,
        unfollowed: false,
      };
    }

    case "mission": {
      const done = spec.itemIds.every((id) => progress.checked.has(id));
      return {
        earned: earnedByHand || done,
        outstanding: done ? null : "One mission to finish",
        percent: done ? 100 : 0,
        unfollowed: false,
      };
    }

    case "chapter": {
      const have = countTicked(spec.itemIds, progress.checked);
      const total = spec.itemIds.length;
      const done = total > 0 && have >= total;
      return {
        earned: earnedByHand || done,
        outstanding: done
          ? null
          : `${total - have} of ${total} missions left in this chapter`,
        percent: total > 0 ? percentOf(have, total) : null,
        unfollowed: false,
      };
    }

    case "counter": {
      const need = spec.need;
      // A requirement ticked by hand means "all of it", which is how the 100%
      // tracker reads it too — so a trophy below that threshold is met.
      const ticked =
        spec.requirementId !== null && progress.checked.has(spec.requirementId);
      const stored =
        spec.requirementId !== null
          ? progress.counts[spec.requirementId]
          : undefined;
      const value =
        typeof stored === "number"
          ? stored
          : ticked
            ? (spec.requirementRequired ?? 0)
            : 0;

      if (need === null) return unmeasured(earnedByHand);

      const done = value >= need;
      return {
        earned: earnedByHand || done,
        outstanding: done
          ? null
          : `${(need - value).toLocaleString("en-GB")} more of ${need.toLocaleString("en-GB")}`,
        percent: percentOf(value, need),
        unfollowed: false,
      };
    }

    case "group": {
      const have = countTicked(spec.itemIds, progress.checked);
      const need = spec.need;

      if (need === null) return unmeasured(earnedByHand);

      const done = have >= need;
      return {
        earned: earnedByHand || done,
        outstanding: done ? null : `${need - have} more of ${need}`,
        percent: percentOf(have, need),
        unfollowed: false,
      };
    }

    default:
      return {
        earned: earnedByHand,
        outstanding: earnedByHand
          ? null
          : (options.unfollowedWhy ??
            "Nothing in the tracker follows this one."),
        percent: null,
        unfollowed: true,
      };
  }
}

function unmeasured(earned: boolean): StepState {
  return {
    earned,
    outstanding: earned
      ? null
      : "No published total, so we cannot say how far along you are",
    percent: null,
    unfollowed: false,
  };
}

/** The measurement plus the rendering detail, for server-side use. */
export function roadmapStep(
  trophy: Trophy,
  target: TrophyTarget,
  progress: RoadmapProgress,
  allTrophies: readonly Trophy[],
): RoadmapStep {
  const state = stepState(trophy.id, trophySpec(target), progress, {
    otherTrophyIds: allTrophies
      .filter((each) => each.status === "active" && each.tier !== "platinum")
      .map((each) => each.id),
    unfollowedWhy: target.kind === "unfollowed" ? target.why : undefined,
  });

  return { ...state, trophy, target };
}

/**
 * Sort order for the roadmap: what somebody can act on, first.
 *
 * Nearly-done before barely-started, measurable before unmeasurable, and the
 * platinum itself last because it is the sum of the rest and reading it first
 * tells you nothing you can do today.
 */
export function stepRank(step: {
  kind: TrophyTarget["kind"];
  unfollowed: boolean;
  percent: number | null;
}): number {
  if (step.kind === "platinum") return 4;
  if (step.unfollowed) return 3;
  if (step.percent === null) return 2;
  return step.percent > 0 ? 0 : 1;
}

export function platinumRoadmap(
  trophies: readonly Trophy[],
  content: RoadmapContent,
  progress: RoadmapProgress,
): PlatinumRoadmap {
  const active = trophies.filter((trophy) => trophy.status === "active");

  const steps = active
    .map((trophy) =>
      roadmapStep(trophy, trophyTarget(trophy, content), progress, active),
    )
    .sort(
      (a, b) =>
        stepRank({ ...a, kind: a.target.kind }) -
          stepRank({ ...b, kind: b.target.kind }) ||
        (b.percent ?? -1) - (a.percent ?? -1) ||
        a.trophy.name.localeCompare(b.trophy.name),
    );

  const outstanding = steps.filter((step) => !step.earned);
  const demandOf = (step: RoadmapStep): TrophyDemand | null =>
    step.target.kind === "counter" || step.target.kind === "group"
      ? step.target.demand
      : null;

  return {
    earned: steps.filter((step) => step.earned).length,
    total: steps.length,
    steps,
    remainingTracked: outstanding.filter((step) => !step.unfollowed).length,
    remainingUnfollowed: outstanding.filter((step) => step.unfollowed).length,
    freeWith100: outstanding.filter(
      (step) => demandOf(step) === "free-with-100",
    ).length,
    beyond100: outstanding.filter((step) => demandOf(step) === "beyond-100")
      .length,
    remainingHidden: outstanding.filter((step) => step.trophy.hidden).length,
  };
}

/* -------------------------------------------------------------------------- */
/* The payload the browser gets                                               */
/* -------------------------------------------------------------------------- */

/**
 * One trophy, flattened to what the roadmap needs to render and measure it.
 *
 * Built on the server and serialised into the page, so it holds strings and
 * numbers only — no requirement objects, no item arrays beyond the ids whose
 * ticks matter. Keeping this type honest is what stops the roadmap quietly
 * shipping the whole content bundle to a phone.
 */
export type RoadmapRow = {
  trophyId: string;
  name: string;
  tier: Trophy["tier"];
  hidden: boolean;
  requirement: string | null;
  spec: TrophySpec;
  /** What the trophy depends on, named for a reader: "Chapter 3", "Stunts". */
  dependsOn: string | null;
  /** What the trophy asks for, in words. */
  ask: string | null;
  /** What the 100% checklist asks for the same thing, where it asks at all. */
  hundredAsk: string | null;
  demand: TrophyDemand | null;
  caveat: string | null;
  where: TrophyWhere | null;
  category: TrophyWhere | null;
  /** Why nothing follows this one. Null unless it is unfollowed. */
  why: string | null;
  /** A risk note, where any claim touches it. Never invented from a counter. */
  risk: TrophyRisk | null;
};

function plural(value: number, unit: string): string {
  return `${value.toLocaleString("en-GB")} ${unit}`;
}

export function roadmapRows(
  trophies: readonly Trophy[],
  content: RoadmapContent,
): RoadmapRow[] {
  return trophies
    .filter((trophy) => trophy.status === "active")
    .map((trophy) => {
      const target = trophyTarget(trophy, content);
      const base: RoadmapRow = {
        trophyId: trophy.id,
        name: trophy.name,
        tier: trophy.tier,
        hidden: trophy.hidden,
        requirement: trophy.requirement,
        spec: trophySpec(target),
        dependsOn: null,
        ask: null,
        hundredAsk: null,
        demand: null,
        caveat: null,
        where: null,
        category: null,
        why: null,
        risk: trophyRisk(trophy, target, content),
      };

      switch (target.kind) {
        case "platinum":
          return { ...base, dependsOn: "Every other trophy" };

        case "full-completion":
          return {
            ...base,
            dependsOn: "The official 100% checklist",
            ask: "All 35 requirements",
            where: { label: "Open the checklist", href: "/gta-6-100-percent-completion" },
          };

        case "mission":
          return {
            ...base,
            // The mission name is only safe to print where the mission itself
            // is not a spoiler; the roadmap shows the chapter otherwise.
            dependsOn: target.spoiler ? target.chapterName : target.missionName,
            ask: "One mission",
            where: target.where,
          };

        case "chapter":
          return {
            ...base,
            dependsOn: target.chapterName,
            ask: plural(target.missionIds.length, "missions"),
            where: target.where,
          };

        case "counter":
          return {
            ...base,
            dependsOn: target.requirement.name,
            ask:
              target.need === null
                ? "Every one of them"
                : target.need.toLocaleString("en-GB"),
            hundredAsk: target.requirement.required.toLocaleString("en-GB"),
            demand: target.demand,
            caveat: target.caveat,
            where: target.where,
            category: target.category,
          };

        case "group":
          return {
            ...base,
            dependsOn: target.group.name,
            ask:
              target.need === null
                ? "Every one of them"
                : target.need.toLocaleString("en-GB"),
            hundredAsk: null,
            demand: target.demand,
            caveat: target.caveat,
            where: target.where,
          };

        default:
          return { ...base, why: target.why };
      }
    });
}

/* -------------------------------------------------------------------------- */
/* Missability                                                                */
/* -------------------------------------------------------------------------- */

/**
 * Whether a trophy can actually be lost, as opposed to depending on something
 * that can expire.
 *
 * These are different things and conflating them is the most expensive mistake
 * this page could make. Child's Play carries a missable warning — it fails
 * outright if Andrés dies and there is no mission replay — and the trophy
 * Family Matters depends on it. But the claim on that mission says
 * recoverable, because Retry Checkpoint puts you back at the objective. So the
 * trophy is not missable and we do not warn about it. A trophy is only called
 * missable where a claim says so about the trophy itself, or where the single
 * thing it depends on is reported permanently lost.
 *
 * `null` means no claim touches it, which is unexamined rather than safe.
 */
export type TrophyRisk = {
  /** "permanent" only where something is reported gone for good. */
  level: "permanent" | "disputed" | "recoverable";
  /** Why, in a sentence a reader can act on. */
  note: string;
};

export function trophyRisk(
  trophy: Trophy,
  target: TrophyTarget,
  content: RoadmapContent,
): TrophyRisk | null {
  // A claim about the trophy itself always wins: it is the closest evidence.
  if (trophy.missable) {
    if (trophy.missable.permanent === true) {
      return {
        level: "permanent",
        note: trophy.missable.doBefore ?? "Reported to be lost for good once the deadline passes.",
      };
    }
    if (trophy.missable.permanent === null) {
      return {
        level: "disputed",
        note:
          trophy.missable.dispute ??
          "Guides contradict each other about whether this can be missed.",
      };
    }
    return {
      level: "recoverable",
      note:
        trophy.missable.alternative ??
        "There is a warning against this one, but it is reported recoverable.",
    };
  }

  // Otherwise the only thing that can put a trophy at risk is the single
  // mission it depends on. A counter cannot: a chance to add to it expiring
  // is not the same as the count becoming unreachable.
  if (target.kind !== "mission") return null;

  const mission = content.chapters
    .flatMap((chapter) => chapter.items)
    .find((item) => item.id === target.missionId);

  const claim = mission?.missable;
  if (!claim) return null;

  if (claim.permanent === true) {
    return {
      level: "permanent",
      note: `The mission this depends on is reported permanently missable. ${claim.doBefore ?? ""}`.trim(),
    };
  }
  if (claim.permanent === null) {
    return {
      level: "disputed",
      note: `Guides disagree about whether the mission this depends on can be lost. ${claim.dispute ?? ""}`.trim(),
    };
  }
  return {
    // Deliberately not "time-limited": the warning on a mission can be about
    // failing it rather than losing the chance at it, and saying the wrong one
    // is how a reader ends up restarting a playthrough they did not need to.
    level: "recoverable",
    note: `The mission this depends on carries a missable warning, but it is reported recoverable — so the trophy is not missable. ${claim.alternative ?? ""}`.trim(),
  };
}

/**
 * The sources the trophy content actually rests on.
 *
 * The page used to print all 342 sources in content/sources.json, because
 * that is what getSources() returns. Only 7 of them say anything about
 * trophies: the rest are vehicle spawns and card locations. A reader checking
 * our working had to find the relevant seven in a list of three hundred, and a
 * trophy page carrying 335 links about other subjects is making itself look
 * less about trophies than it is.
 *
 * Derived rather than listed, so citing a new source anywhere in the trophy
 * data puts it on the page without anybody remembering to.
 */
export function trophySourceIds(
  trophies: readonly Trophy[],
  estimates: readonly { sourceId: string }[] = [],
  xbox: { sources: readonly string[] } | null = null,
): Set<string> {
  const cited = new Set<string>();

  for (const trophy of trophies) {
    if (trophy.status !== "active") continue;
    for (const id of trophy.evidence?.sources ?? []) cited.add(id);
    for (const id of trophy.missable?.evidence?.sources ?? []) cited.add(id);
  }
  for (const estimate of estimates) cited.add(estimate.sourceId);
  for (const id of xbox?.sources ?? []) cited.add(id);

  return cited;
}

/** Trophies reported genuinely losable, which is narrower than "time-limited". */
export function genuinelyMissable(
  trophies: readonly Trophy[],
  content: RoadmapContent,
): Trophy[] {
  return trophies.filter((trophy) => {
    if (trophy.status !== "active") return false;
    const risk = trophyRisk(trophy, trophyTarget(trophy, content), content);
    return risk?.level === "permanent";
  });
}
