import type { Evidence } from "./types";

/**
 * The in-game 100% checklist.
 *
 * Deliberately separate from the item completion engine. Nobody knows how the
 * game weights requirements inside a group, so this NEVER produces a blended
 * percentage — it reports "N of M requirements met" and a bar per requirement.
 * Reported group weights are displayed as reported, never multiplied out.
 */

export type RequirementKind = "boolean" | "count" | "currency";

export type Requirement = {
  id: string;
  status: "active" | "removed";
  name: string;
  type: RequirementKind;
  required: number;
  totalAvailable: number | null;
  unlockNote: string | null;
  notes: string | null;
  /** "missions" means it follows from every required mission being checked. */
  derivedFrom: "missions" | null;
  addedIn: number;
  verifiedIn: number | null;
  verification: { status: string; verifiedAt: string | null };
  evidence: Evidence | null;
};

export type RequirementGroup = {
  id: string;
  name: string;
  blurb: string | null;
  weightPercent: number | null;
  weightEvidence: Evidence | null;
  requirements: Requirement[];
};

export type RequirementProgressInput = {
  /** Ids ticked by hand, including boolean requirements and overrides. */
  checked: ReadonlySet<string>;
  /** Entered amounts for count and currency requirements. */
  counts: Readonly<Record<string, number>>;
  /** Whether every mission marked requiredFor100 is checked off. */
  storyComplete: boolean;
};

export type RequirementState = {
  requirement: Requirement;
  /** Current amount. Always 0 or 1 for a boolean requirement. */
  value: number;
  met: boolean;
  /** How far through this one requirement, 0-100. */
  percent: number;
  /** True when it was satisfied automatically rather than entered. */
  derived: boolean;
  /** True when a derived requirement was also ticked by hand. */
  manuallyOverridden: boolean;
};

export type RequirementGroupState = {
  group: RequirementGroup;
  requirements: RequirementState[];
  met: number;
  total: number;
};

export type RequirementsSummary = {
  met: number;
  total: number;
  groups: RequirementGroupState[];
};

function clampPercent(value: number, required: number): number {
  if (required <= 0) return 0;
  return Math.max(0, Math.min(100, Math.floor((value / required) * 100)));
}

export function evaluateRequirement(
  requirement: Requirement,
  progress: RequirementProgressInput,
): RequirementState {
  const ticked = progress.checked.has(requirement.id);

  // A derived requirement follows from the tracker, but can also be ticked by
  // hand — for someone who finished the story without ticking 91 missions.
  if (requirement.derivedFrom === "missions") {
    const met = progress.storyComplete || ticked;
    return {
      requirement,
      value: met ? requirement.required : 0,
      met,
      percent: met ? 100 : 0,
      derived: true,
      manuallyOverridden: ticked && !progress.storyComplete,
    };
  }

  if (requirement.type === "boolean") {
    return {
      requirement,
      value: ticked ? 1 : 0,
      met: ticked,
      percent: ticked ? 100 : 0,
      derived: false,
      manuallyOverridden: false,
    };
  }

  // Ticking a count or currency requirement by hand means "all of it".
  const stored = progress.counts[requirement.id];
  const value =
    typeof stored === "number" ? stored : ticked ? requirement.required : 0;

  return {
    requirement,
    value,
    met: value >= requirement.required,
    percent: clampPercent(value, requirement.required),
    derived: false,
    manuallyOverridden: false,
  };
}

export function evaluateRequirements(
  groups: readonly RequirementGroup[],
  progress: RequirementProgressInput,
): RequirementsSummary {
  const groupStates = groups.map((group) => {
    const requirements = group.requirements
      .filter((requirement) => requirement.status === "active")
      .map((requirement) => evaluateRequirement(requirement, progress));

    return {
      group,
      requirements,
      met: requirements.filter((state) => state.met).length,
      total: requirements.length,
    };
  });

  return {
    met: groupStates.reduce((acc, state) => acc + state.met, 0),
    total: groupStates.reduce((acc, state) => acc + state.total, 0),
    groups: groupStates,
  };
}

/** How a requirement's amount reads on screen. */
export function formatRequirementValue(
  requirement: Requirement,
  value: number,
): string {
  if (requirement.type === "currency") {
    return `$${value.toLocaleString("en-US")}`;
  }
  return value.toLocaleString("en-US");
}

export function formatRequirementTarget(requirement: Requirement): string {
  const required = formatRequirementValue(requirement, requirement.required);

  // "10 of 13" reads very differently from "10", so say so when we know it.
  if (
    requirement.totalAvailable !== null &&
    requirement.totalAvailable > requirement.required
  ) {
    return `${required} of ${formatRequirementValue(
      requirement,
      requirement.totalAvailable,
    )} available`;
  }

  return required;
}
