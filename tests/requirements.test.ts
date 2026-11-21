import { describe, expect, it } from "vitest";

import { parseContentBundle } from "../lib/content-core";
import {
  evaluateRequirement,
  evaluateRequirements,
  formatRequirementTarget,
  formatRequirementValue,
} from "../lib/requirements";
import type { Requirement, RequirementGroup } from "../lib/requirements";
import { requirementsPageIsIndexable } from "../lib/indexable";

import { fixtureContent } from "./helpers";

function requirement(
  id: string,
  overrides: Partial<Requirement> = {},
): Requirement {
  return {
    id,
    status: "active",
    name: `Requirement ${id}`,
    type: "boolean",
    required: 1,
    totalAvailable: null,
    menuPath: null,
    unlockNote: null,
    notes: null,
    derivedFrom: null,
    addedIn: 1,
    verifiedIn: null,
    verification: { status: "community-reported", verifiedAt: null },
    evidence: null,
    ...overrides,
  };
}

function group(requirements: Requirement[]): RequirementGroup {
  return {
    id: "g",
    name: "G",
    blurb: null,
    weightPercent: null,
    weightEvidence: null,
    requirements,
  };
}

const progress = (
  overrides: Partial<{
    checked: string[];
    counts: Record<string, number>;
    storyComplete: boolean;
  }> = {},
) => ({
  checked: new Set(overrides.checked ?? []),
  counts: overrides.counts ?? {},
  storyComplete: overrides.storyComplete ?? false,
});

describe("boolean requirements", () => {
  it("are met when ticked", () => {
    const state = evaluateRequirement(
      requirement("r1"),
      progress({ checked: ["r1"] }),
    );

    expect(state.met).toBe(true);
    expect(state.percent).toBe(100);
  });

  it("are not met otherwise", () => {
    expect(evaluateRequirement(requirement("r1"), progress()).met).toBe(false);
  });
});

describe("count requirements", () => {
  const medals = requirement("r-medals", {
    type: "count",
    required: 10,
    totalAvailable: 13,
  });

  it("are met at the required amount, not the total available", () => {
    expect(
      evaluateRequirement(medals, progress({ counts: { "r-medals": 10 } })).met,
    ).toBe(true);
  });

  it("are not met one short", () => {
    const state = evaluateRequirement(
      medals,
      progress({ counts: { "r-medals": 9 } }),
    );

    expect(state.met).toBe(false);
    expect(state.percent).toBe(90);
  });

  it("stay met above the requirement", () => {
    expect(
      evaluateRequirement(medals, progress({ counts: { "r-medals": 13 } })).met,
    ).toBe(true);
  });

  it("cap the displayed percentage at 100", () => {
    expect(
      evaluateRequirement(medals, progress({ counts: { "r-medals": 13 } }))
        .percent,
    ).toBe(100);
  });

  it("treat a hand-ticked requirement as fully done", () => {
    const state = evaluateRequirement(medals, progress({ checked: ["r-medals"] }));

    expect(state.value).toBe(10);
    expect(state.met).toBe(true);
  });

  it("handle an unbounded total", () => {
    const scans = requirement("r-scans", {
      type: "count",
      required: 100,
      totalAvailable: null,
    });

    expect(
      evaluateRequirement(scans, progress({ counts: { "r-scans": 100 } })).met,
    ).toBe(true);
    expect(formatRequirementTarget(scans)).toBe("100");
  });
});

describe("currency requirements", () => {
  const cash = requirement("r-cash", { type: "currency", required: 250_000 });

  it("are met at the amount", () => {
    expect(
      evaluateRequirement(cash, progress({ counts: { "r-cash": 250_000 } }))
        .met,
    ).toBe(true);
  });

  it("format with a dollar sign and separators", () => {
    expect(formatRequirementValue(cash, 250_000)).toBe("$250,000");
  });
});

describe("the derived Story Completion requirement", () => {
  const story = requirement("r-story", { derivedFrom: "missions" });

  it("is met once every required mission is checked", () => {
    const state = evaluateRequirement(story, progress({ storyComplete: true }));

    expect(state.met).toBe(true);
    expect(state.derived).toBe(true);
    expect(state.manuallyOverridden).toBe(false);
  });

  it("is not met while missions are outstanding", () => {
    expect(evaluateRequirement(story, progress()).met).toBe(false);
  });

  it("can be ticked by hand by someone who did not track missions", () => {
    const state = evaluateRequirement(story, progress({ checked: ["r-story"] }));

    expect(state.met).toBe(true);
    expect(state.manuallyOverridden).toBe(true);
  });

  it("is not reported as overridden when the missions agree anyway", () => {
    const state = evaluateRequirement(
      story,
      progress({ checked: ["r-story"], storyComplete: true }),
    );

    expect(state.manuallyOverridden).toBe(false);
  });
});

describe("the summary", () => {
  it("counts met requirements across groups without blending a percentage", () => {
    const summary = evaluateRequirements(
      [
        group([requirement("a"), requirement("b")]),
        group([
          requirement("c", { type: "count", required: 10 }),
          requirement("d"),
        ]),
      ],
      progress({ checked: ["a", "d"], counts: { c: 10 } }),
    );

    expect(summary.total).toBe(4);
    expect(summary.met).toBe(3);
    expect(summary.groups[0].met).toBe(1);
    expect(summary.groups[1].met).toBe(2);
    // There is deliberately no overall percentage on the summary.
    expect("percent" in summary).toBe(false);
  });

  it("ignores removed requirements", () => {
    const summary = evaluateRequirements(
      [group([requirement("a"), requirement("gone", { status: "removed" })])],
      progress({ checked: ["a", "gone"] }),
    );

    expect(summary.total).toBe(1);
    expect(summary.met).toBe(1);
  });

  it("reports zero for empty content without dividing by zero", () => {
    const summary = evaluateRequirements([], progress());

    expect(summary).toEqual({ met: 0, total: 0, groups: [] });
  });
});

describe("the dev fixtures", () => {
  it("parse and cover every requirement type", () => {
    const bundle = parseContentBundle(fixtureContent());
    const types = new Set(
      bundle.requirementGroups
        .flatMap((g) => g.requirements)
        .map((r) => r.type),
    );

    expect(types).toEqual(new Set(["boolean", "count", "currency"]));
    expect(
      bundle.requirementGroups.some((g) => g.weightPercent !== null),
    ).toBe(true);
  });

  it("drive the summary from the fixture data", () => {
    const bundle = parseContentBundle(fixtureContent());

    const summary = evaluateRequirements(
      bundle.requirementGroups,
      progress({ counts: { "r-fx-medals": 10 }, storyComplete: true }),
    );

    expect(summary.total).toBe(5);
    expect(summary.met).toBe(2); // story (derived) + medals
  });
});

describe("indexing the requirements page", () => {
  const wellEvidenced = (n: number) =>
    Array.from({ length: n }, (_, i) =>
      requirement(`r${i}`, {
        unlockNote: "Our own note on how this unlocks.",
        evidence: {
          sources: ["a", "b", "c"],
          agreement: 3,
          conflicts: [],
          trophyCorroborated: false,
        },
      }),
    );

  it("qualifies with enough cross-checked, documented requirements", () => {
    expect(
      requirementsPageIsIndexable([group(wellEvidenced(35))]).indexable,
    ).toBe(true);
  });

  it("does not qualify on evidence alone without our own notes", () => {
    const bare = Array.from({ length: 35 }, (_, i) =>
      requirement(`r${i}`, {
        evidence: {
          sources: ["a", "b", "c"],
          agreement: 3,
          conflicts: [],
          trophyCorroborated: false,
        },
      }),
    );

    expect(requirementsPageIsIndexable([group(bare)]).indexable).toBe(false);
  });

  it("does not qualify when sources do not agree enough", () => {
    const thin = Array.from({ length: 35 }, (_, i) =>
      requirement(`r${i}`, {
        unlockNote: "Our own note.",
        evidence: {
          sources: ["a"],
          agreement: 1,
          conflicts: [],
          trophyCorroborated: false,
        },
      }),
    );

    expect(requirementsPageIsIndexable([group(thin)]).indexable).toBe(false);
  });

  it("stays noindex while nothing is published", () => {
    expect(requirementsPageIsIndexable([]).indexable).toBe(false);
  });
});
