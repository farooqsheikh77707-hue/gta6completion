import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { computeCompletion } from "../lib/completion";
import { parseContentBundle, toSlimGroups } from "../lib/content-core";
import { productionContent } from "./helpers";

/**
 * The homepage's figures reconcile, and no two of them share a label.
 *
 * This has now gone wrong twice in the same place, both times found by
 * someone reading the live page rather than the code.
 *
 * First the overall meter read "0 of 91 known required items" with nothing
 * saying which of the three completion systems it counted, so an unlabelled
 * 91 sat below a card reading 35. The fix was to label it "items in the
 * Atlas catalogue" — which collided with the card directly above saying the
 * Atlas catalogue holds 117. Same name, two numbers: the same trust problem
 * in a new disguise.
 *
 * The numbers were never wrong. 117 = 91 counted + 16 optional + 10 we
 * cannot confirm, exactly. Only the words were. So this asserts the
 * arithmetic holds, and that the page explains it rather than leaving a
 * reader to assume one of the figures is a mistake.
 */

const bundle = parseContentBundle(productionContent());

const allGroups = toSlimGroups([
  ...bundle.missions,
  ...bundle.collectibles,
  ...bundle.activities,
  ...(bundle.catalogue ?? []),
]);

const overall = computeCompletion(allGroups, new Set<string>());

const activeItems = [
  ...bundle.missions,
  ...bundle.collectibles,
  ...bundle.activities,
  ...(bundle.catalogue ?? []),
]
  .flatMap((group) => group.items)
  .filter((item) => item.status === "active");

describe("homepage totals", () => {
  it("accounts for every tracked item exactly once", () => {
    const sum =
      overall.requiredEffectiveTotal +
      overall.optionalEffectiveTotal +
      overall.unclearCount;

    expect(
      sum,
      `${activeItems.length} active items but ${sum} accounted for — a reader can see the gap`,
    ).toBe(activeItems.length);
  });

  it("counts fewer items than the catalogue holds, which is the whole point", () => {
    // If these were equal the explanation would be noise. They are not, and
    // that difference is exactly what confused two reviewers.
    expect(overall.requiredEffectiveTotal).toBeLessThan(activeItems.length);
    expect(overall.requiredEffectiveTotal).toBeGreaterThan(0);
  });

  /*
   * The wording is part of the fix, so it is part of the test. Without this
   * the numbers stay correct and the page goes back to presenting them as
   * two unrelated facts, which is how it read when it was reported.
   */
  it("explains the difference on the page rather than leaving it implied", () => {
    const overview = fs.readFileSync(
      path.join(process.cwd(), "components", "Overview.tsx"),
      "utf8",
    );

    // The meter says what its denominator is.
    expect(overview).toMatch(/items that count toward this number/);

    // And the line beneath reconciles it with the catalogue total, using
    // derived values rather than typed-in ones.
    expect(overview).toMatch(/optionalEffectiveTotal/);
    expect(overview).toMatch(/unclearCount/);
  });

  it("does not label two different numbers the same way", () => {
    const overview = fs.readFileSync(
      path.join(process.cwd(), "components", "Overview.tsx"),
      "utf8",
    );

    // The exact phrasing that collided with the card above it.
    expect(
      overview.includes("items in the Atlas catalogue"),
      'the meter is labelled "items in the Atlas catalogue" again, which is the card\'s label too',
    ).toBe(false);
  });
});
