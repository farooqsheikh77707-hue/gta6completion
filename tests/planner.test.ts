import { describe, expect, it } from "vitest";

import { parseContentBundle } from "../lib/content-core";
import { collectMissables } from "../lib/missables";
import { EMPTY_CONTEXT, planNextActions, TIER } from "../lib/planner";
import type { PlannerInput } from "../lib/planner";

import { productionContent } from "./helpers";

const bundle = parseContentBundle(productionContent());

function input(overrides: Partial<PlannerInput> = {}): PlannerInput {
  return {
    context: { ...EMPTY_CONTEXT, goals: ["official-100", "everything"] },
    checked: new Set<string>(),
    counts: {},
    requirementGroups: bundle.requirementGroups,
    missionChapters: bundle.missions,
    otherGroups: [...bundle.collectibles, ...bundle.activities],
    missables: collectMissables(bundle),
    requiredMissionIds: bundle.missions
      .flatMap((group) => group.items)
      .filter((item) => item.requiredFor100 === true)
      .map((item) => item.id),
    ...overrides,
  };
}

describe("the planner", () => {
  it("suggests something from the real published data", () => {
    const { suggestions } = planNextActions(input());

    expect(suggestions.length).toBeGreaterThan(0);
  });

  it("gives every suggestion a reason", () => {
    // A recommendation you cannot interrogate is just an opinion.
    for (const suggestion of planNextActions(input()).suggestions) {
      expect(suggestion.reason.trim()).toBeTruthy();
      expect(suggestion.href.startsWith("/")).toBe(true);
      expect(suggestion.title.trim()).toBeTruthy();
    }
  });

  it("puts content you could lose first", () => {
    const { suggestions } = planNextActions(input());

    expect(suggestions[0].kind).toBe("missable");
    expect(suggestions[0].tier).toBeLessThanOrEqual(TIER.missable + 0.5);
  });

  it("orders settled missables before disputed ones", () => {
    const { suggestions } = planNextActions(input());
    const missables = suggestions.filter((entry) => entry.kind === "missable");

    const tiers = missables.map((entry) => entry.tier);
    expect([...tiers].sort((a, b) => a - b)).toEqual(tiers);
  });

  it("drops a missable once it is ticked off", () => {
    const first = planNextActions(input()).suggestions[0];
    const after = planNextActions(
      input({ checked: new Set([first.id]) }),
    ).suggestions;

    expect(after.some((entry) => entry.id === first.id)).toBe(false);
  });

  it("never suggests the same entity twice", () => {
    const ids = planNextActions(input()).suggestions.map((entry) => entry.id);

    expect(new Set(ids).size).toBe(ids.length);
  });

  it("sorts requirement gaps smallest first", () => {
    const gaps = planNextActions(input())
      .suggestions.filter((entry) => entry.kind === "requirement")
      .map((entry) => entry.gap ?? 0);

    expect([...gaps].sort((a, b) => a - b)).toEqual(gaps);
  });

  it("counts entered amounts, so a part-done requirement shows its real gap", () => {
    const { suggestions } = planNextActions(
      input({ counts: { "r-cocaine-flamingos": 98 } }),
    );

    const flamingos = suggestions.find(
      (entry) => entry.id === "r-cocaine-flamingos",
    );

    expect(flamingos?.gap).toBe(2);
    expect(flamingos?.reason).toContain("faltan 2 de");
  });

  it("suggests story missions only once a chapter is given", () => {
    const without = planNextActions(input());
    expect(without.suggestions.some((entry) => entry.kind === "story")).toBe(
      false,
    );

    const chapter = bundle.missions[0];
    const withChapter = planNextActions(
      input({ context: { ...EMPTY_CONTEXT, chapter: chapter.id } }),
    );

    expect(
      withChapter.suggestions.some((entry) => entry.kind === "story"),
    ).toBe(true);
  });

  it("respects a character choice where the mission records one", () => {
    const chapter = bundle.missions.find((group) =>
      group.items.some((item) => item.character === "lucia"),
    );
    expect(chapter).toBeDefined();

    const { suggestions } = planNextActions(
      input({
        context: {
          ...EMPTY_CONTEXT,
          chapter: chapter?.id ?? null,
          character: "lucia",
        },
      }),
    );

    const storyIds = new Set(
      suggestions.filter((entry) => entry.kind === "story").map((e) => e.id),
    );

    for (const item of chapter?.items ?? []) {
      // A mission tagged for Jason must not be suggested to a Lucia run.
      if (item.character === "jason") expect(storyIds.has(item.id)).toBe(false);
    }
  });

  it("drops the 100% tier when that is not what you are chasing", () => {
    const { suggestions } = planNextActions(
      input({ context: { ...EMPTY_CONTEXT, goals: ["everything"] } }),
    );

    expect(suggestions.some((entry) => entry.kind === "requirement")).toBe(
      false,
    );
  });

  it("still warns about missables whatever you are chasing", () => {
    // Losing content is bad regardless of goal, so tier 1 always applies.
    const { suggestions } = planNextActions(
      input({ context: { ...EMPTY_CONTEXT, goals: [] } }),
    );

    expect(suggestions.some((entry) => entry.kind === "missable")).toBe(true);
  });

  it("does not suggest the derived story requirement as its own task", () => {
    // Finishing the story satisfies it; the story tier already covers that.
    const ids = planNextActions(input()).suggestions.map((entry) => entry.id);

    expect(ids).not.toContain("r-story");
  });

  it("caps the list rather than dumping everything", () => {
    expect(planNextActions(input()).suggestions.length).toBeLessThanOrEqual(12);
  });

  it("is deterministic for the same input", () => {
    const a = planNextActions(input()).suggestions.map((e) => e.id);
    const b = planNextActions(input()).suggestions.map((e) => e.id);

    expect(a).toEqual(b);
  });
});

describe("what the planner admits it cannot do", () => {
  const { limits } = planNextActions(input());

  it("reports the tiers it cannot answer rather than skipping them", () => {
    const tiers = limits.map((limit) => limit.tier);

    expect(tiers).toContain("Objetivos cercanos");
    expect(tiers).toContain("Exploración por regiones");
    expect(tiers).toContain("Dependencias de desbloqueo");
  });

  it("says what data each gap needs", () => {
    for (const limit of limits) {
      expect(limit.reason.trim().length).toBeGreaterThan(30);
    }
  });

  it("mentions that routes are off for the same reason", () => {
    const nearby = limits.find((limit) => limit.tier === "Objetivos cercanos");

    expect(nearby?.reason.toLowerCase()).toContain("ruta");
  });

  it("stops reporting a limit once the data exists", () => {
    const withLocation = structuredClone(bundle.missions);
    withLocation[0].items[0].locations = [
      {
        x: 0.5,
        y: 0.5,
        accuracy: "exact",
        radius: null,
        regionId: null,
        sourceId: null,
        note: null,
      },
    ];

    const { limits: fewer } = planNextActions(
      input({ missionChapters: withLocation }),
    );

    expect(fewer.map((limit) => limit.tier)).not.toContain(
      "Objetivos cercanos",
    );
  });
});
