import { describe, expect, it } from "vitest";

import { computeCompletion } from "../lib/completion";
import { parseContentBundle, toSlimGroups } from "../lib/content-core";
import { trophiesPageIsIndexable, TROPHY_THRESHOLD } from "../lib/indexable";
import { evaluateRequirements } from "../lib/requirements";
import {
  isPlatinumEarned,
  summariseTrophies,
  TIER_ORDER,
} from "../lib/trophies";
import type { Trophy, TrophyTier } from "../lib/trophies";

import { productionContent } from "./helpers";

function trophy(
  id: string,
  overrides: Partial<Trophy> = {},
): Trophy {
  return {
    id,
    status: "active",
    name: `Trophy ${id}`,
    tier: "bronze",
    hidden: false,
    requirement: "Do the thing.",
    missable: null,
    tracks: null,
    addedIn: 1,
    verifiedIn: null,
    verification: { status: "community-reported", verifiedAt: null },
    evidence: {
      sources: ["a", "b", "c"],
      agreement: 3,
      conflicts: [],
      trophyCorroborated: false,
    },
    ...overrides,
  };
}

const bundle = parseContentBundle(productionContent());
const live = bundle.trophies;

describe("the published trophy list", () => {
  it("has all 55", () => {
    expect(live.filter((t) => t.status === "active")).toHaveLength(55);
  });

  it("matches the tier split every source agrees on", () => {
    const count = (tier: TrophyTier) =>
      live.filter((t) => t.status === "active" && t.tier === tier).length;

    expect(count("platinum")).toBe(1);
    expect(count("gold")).toBe(2);
    expect(count("silver")).toBe(6);
    expect(count("bronze")).toBe(46);
  });

  it("marks 28 as hidden", () => {
    expect(live.filter((t) => t.hidden)).toHaveLength(28);
  });

  it("has a unique id for every trophy", () => {
    expect(new Set(live.map((t) => t.id)).size).toBe(live.length);
  });

  it("carries cross-checked evidence on every trophy", () => {
    expect(live.every((t) => (t.evidence?.agreement ?? 0) >= 3)).toBe(true);
  });

  it("claims nothing is confirmed in game", () => {
    expect(
      live.every((t) => t.verification.status === "community-reported"),
    ).toBe(true);
  });

  it("leaves the unlock condition null rather than guessing", () => {
    const unknown = live.filter((t) => t.requirement === null);

    expect(unknown.length).toBeGreaterThan(0);
    // Every one of them explains why, via a recorded conflict.
    expect(
      unknown.every((t) => (t.evidence?.conflicts.length ?? 0) > 0),
    ).toBe(true);
  });

  it("records no missable warning anywhere, because none is confirmed", () => {
    // The possible Chapter 1 trap is recorded as a source disagreement, not
    // as a warning. Nothing in the trophy model can raise a warning at all.
    const mentions = live.filter((t) =>
      (t.evidence?.conflicts ?? []).some((c) => /missable|unavailable/i.test(c)),
    );

    expect(mentions.map((t) => t.id)).toEqual(["t-positive-mental-attitude"]);
  });
});

describe("summary", () => {
  const set = [
    trophy("t-plat", { tier: "platinum" }),
    trophy("t-gold", { tier: "gold" }),
    trophy("t-a"),
    trophy("t-b", { hidden: true }),
  ];

  it("counts earned out of total", () => {
    const summary = summariseTrophies(set, new Set(["t-a"]));

    expect(summary.earned).toBe(1);
    expect(summary.total).toBe(4);
  });

  it("reports hidden progress without naming anything", () => {
    const summary = summariseTrophies(set, new Set(["t-b"]));

    expect(summary.hiddenEarned).toBe(1);
    expect(summary.hiddenTotal).toBe(1);
  });

  it("breaks down by tier in a fixed order", () => {
    const summary = summariseTrophies(set, new Set());

    expect(summary.tiers.map((t) => t.tier)).toEqual(
      TIER_ORDER.filter((tier) => set.some((t) => t.tier === tier)),
    );
  });

  it("ignores removed trophies", () => {
    const summary = summariseTrophies(
      [...set, trophy("t-gone", { status: "removed" })],
      new Set(["t-gone"]),
    );

    expect(summary.total).toBe(4);
    expect(summary.earned).toBe(0);
  });

  it("handles an empty list without dividing by zero", () => {
    expect(summariseTrophies([], new Set())).toMatchObject({
      earned: 0,
      total: 0,
    });
  });
});

describe("the platinum follows from the rest", () => {
  const set = [
    trophy("t-plat", { tier: "platinum" }),
    trophy("t-a"),
    trophy("t-b"),
  ];

  it("is not earned while anything is outstanding", () => {
    expect(isPlatinumEarned(set, new Set(["t-a"]))).toBe(false);
  });

  it("is earned once every other trophy is", () => {
    expect(isPlatinumEarned(set, new Set(["t-a", "t-b"]))).toBe(true);
  });

  it("is not earned from an empty list", () => {
    expect(isPlatinumEarned([trophy("t-plat", { tier: "platinum" })], new Set())).toBe(
      false,
    );
  });

  it("holds for the real 55", () => {
    const others = live
      .filter((t) => t.tier !== "platinum")
      .map((t) => t.id);

    expect(isPlatinumEarned(live, new Set(others))).toBe(true);
    expect(isPlatinumEarned(live, new Set(others.slice(1)))).toBe(false);
  });
});

describe("trophies stay out of the other two systems", () => {
  const allTrophyIds = new Set(live.map((t) => t.id));

  it("earning every trophy does not move the Atlas item percentage", () => {
    const slim = toSlimGroups(bundle.allGroups);

    expect(computeCompletion(slim, allTrophyIds).percent).toBe(
      computeCompletion(slim, new Set()).percent,
    );
  });

  it("earning every trophy does not meet any 100% requirement", () => {
    const summary = evaluateRequirements(bundle.requirementGroups, {
      checked: allTrophyIds,
      counts: {},
      storyComplete: false,
    });

    expect(summary.met).toBe(0);
    expect(summary.total).toBe(35);
  });

  it("shares no id with a requirement or an item", () => {
    const others = new Set([
      ...bundle.allItemIds,
      ...bundle.requirementGroups.flatMap((g) =>
        g.requirements.map((r) => r.id),
      ),
    ]);

    expect(live.filter((t) => others.has(t.id))).toEqual([]);
  });
});

describe("indexing the trophies page", () => {
  it("passes with the real list", () => {
    expect(trophiesPageIsIndexable(live).indexable).toBe(true);
  });

  it("needs more corroborated trophies than a normal list page", () => {
    const few = Array.from({ length: TROPHY_THRESHOLD - 1 }, (_, i) =>
      trophy(`t-${i}`),
    );

    expect(trophiesPageIsIndexable(few).indexable).toBe(false);
  });

  it("rejects a list with no unlock conditions of our own", () => {
    const bare = Array.from({ length: 55 }, (_, i) =>
      trophy(`t-${i}`, { requirement: null }),
    );

    expect(trophiesPageIsIndexable(bare).indexable).toBe(false);
  });

  it("rejects thinly-sourced trophies", () => {
    const thin = Array.from({ length: 55 }, (_, i) =>
      trophy(`t-${i}`, {
        evidence: {
          sources: ["a"],
          agreement: 1,
          conflicts: [],
          trophyCorroborated: false,
        },
      }),
    );

    expect(trophiesPageIsIndexable(thin).indexable).toBe(false);
  });

  it("stays noindex with nothing published", () => {
    expect(trophiesPageIsIndexable([]).indexable).toBe(false);
  });
});
