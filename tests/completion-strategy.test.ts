import { describe, expect, it } from "vitest";

import {
  buildStrategy,
  findHrefByRequirement,
  storyDeadlines,
} from "@/lib/completion-strategy";
import { collectMissables } from "@/lib/missables";
import { parseContentBundle, requiredMissionIds } from "@/lib/content-core";

import { productionContent } from "./helpers";

/**
 * The planning view over the 35 requirements.
 *
 * Two things these tests exist to protect. The strategy must stay derived —
 * it reads `required` and `totalAvailable` and sorts, and changes no
 * requirement logic. And the deadline count must stay honest: it is the one
 * figure on the site most likely to make somebody restart a long save, so
 * the three confidences are counted apart and "permanent" never absorbs the
 * disputed ones.
 */

const bundle = parseContentBundle(productionContent());
const strategy = buildStrategy(bundle.requirementGroups, bundle.allGroups);

const active = bundle.requirementGroups
  .flatMap((group) => group.requirements)
  .filter((requirement) => requirement.status === "active");

describe("the strategy lists", () => {
  it("puts every requirement with no spare in the warning list", () => {
    const expected = active.filter(
      (requirement) =>
        requirement.type === "count" &&
        requirement.totalAvailable !== null &&
        requirement.totalAvailable === requirement.required,
    );

    expect(strategy.noMargin.total).toBe(expected.length);
    expect(strategy.noMargin.total).toBeGreaterThan(0);

    for (const entry of strategy.noMargin.entries) {
      expect(entry.spare).toBe(0);
      expect(entry.required).toBe(entry.totalAvailable);
    }
  });

  it("orders the slack list by how much you can skip", () => {
    const spares = strategy.mostSlack.entries.map((entry) => entry.spare ?? 0);
    expect([...spares].sort((a, b) => b - a)).toEqual(spares);

    // Nothing with zero spare belongs here; that is the other list.
    for (const entry of strategy.mostSlack.entries) {
      expect(entry.spare ?? 0).toBeGreaterThan(0);
    }
  });

  it("orders the fewest list by how many you must do", () => {
    const counts = strategy.fewest.entries.map((entry) => entry.required);
    expect([...counts].sort((a, b) => a - b)).toEqual(counts);
  });

  it("never mixes money into lists of things", () => {
    // "$250,000 fenced" sorted beside "2 playlists" would be nonsense.
    const currencyIds = active
      .filter((requirement) => requirement.type === "currency")
      .map((requirement) => requirement.id);

    expect(currencyIds.length).toBeGreaterThan(0);

    const listed = [
      ...strategy.noMargin.entries,
      ...strategy.mostSlack.entries,
      ...strategy.fewest.entries,
      ...strategy.unknownTotal.entries,
    ].map((entry) => entry.id);

    for (const id of currencyIds) expect(listed).not.toContain(id);
  });

  it("leaves the story out of the quantity lists", () => {
    // It is a boolean derived from the missions, not a number of things. Its
    // planning fact is the deadline, which has its own panel.
    const listed = [
      ...strategy.noMargin.entries,
      ...strategy.mostSlack.entries,
      ...strategy.fewest.entries,
      ...strategy.unknownTotal.entries,
    ].map((entry) => entry.id);

    expect(listed).not.toContain("r-story");
  });

  it("reports the real length of a list it has cut short", () => {
    for (const list of [
      strategy.noMargin,
      strategy.mostSlack,
      strategy.fewest,
      strategy.unknownTotal,
    ]) {
      expect(list.total).toBeGreaterThanOrEqual(list.entries.length);
    }

    // At least one list is genuinely longer than what is shown, or the
    // truncation line is never exercised.
    const truncated = [
      strategy.noMargin,
      strategy.mostSlack,
      strategy.fewest,
    ].filter((list) => list.total > list.entries.length);
    expect(truncated.length).toBeGreaterThan(0);
  });

  it("only claims a margin where a total is published", () => {
    for (const entry of strategy.unknownTotal.entries) {
      expect(entry.totalAvailable).toBeNull();
      expect(entry.spare).toBeNull();
    }
  });

  it("changes no requirement, only reads them", () => {
    const listed = [
      ...strategy.noMargin.entries,
      ...strategy.mostSlack.entries,
      ...strategy.fewest.entries,
      ...strategy.unknownTotal.entries,
    ];

    for (const entry of listed) {
      const source = active.find((requirement) => requirement.id === entry.id);
      expect(source, entry.id).toBeDefined();
      expect(entry.required).toBe(source?.required);
      expect(entry.totalAvailable).toBe(source?.totalAvailable ?? null);
      expect(entry.name).toBe(source?.name);
    }
  });
});

describe("where to go and find them", () => {
  const finders = findHrefByRequirement(bundle.allGroups);

  it("is built by inverting the categories' own trackedVia", () => {
    for (const group of bundle.allGroups) {
      if (!group.trackedVia) continue;
      expect(finders.has(group.trackedVia), group.id).toBe(true);
    }
  });

  it("sends the card sets to the page with the card locations", () => {
    // The collectibles category lists eighteen sets; /cartas lists the 480
    // cards inside them with directions, which is what this requirement
    // needs.
    expect(finders.get("r-card-sets")).toBe("/cartas");
  });

  it("offers no link for a requirement nothing tracks", () => {
    expect(finders.has("r-narcotics-fenced")).toBe(false);
  });
});

describe("the story deadline", () => {
  const deadlines = storyDeadlines(
    collectMissables(bundle),
    requiredMissionIds(bundle),
  );

  it("counts only missions the story requirement actually needs", () => {
    expect(deadlines.requiredTotal).toBeGreaterThan(0);

    const counted =
      deadlines.permanent + deadlines.disputed + deadlines.recoverable;
    expect(counted).toBeLessThanOrEqual(deadlines.requiredTotal);
  });

  it("finds required missions that are reported gone for good", () => {
    // The fact the panel leads with. If this ever hits zero the panel hides
    // itself, so the test guards against it silently becoming wrong.
    expect(deadlines.permanent).toBeGreaterThan(0);
  });

  it("never folds disputed claims into the permanent count", () => {
    const permanentClaims = collectMissables(bundle).filter(
      (claim) =>
        claim.kind === "mission" && claim.confidence === "permanent",
    );
    const requiredIds = new Set(requiredMissionIds(bundle));

    expect(deadlines.permanent).toBe(
      permanentClaims.filter((claim) => requiredIds.has(claim.entityId)).length,
    );
  });
});
