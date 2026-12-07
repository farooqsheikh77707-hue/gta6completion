import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { computeCompletion } from "../lib/completion";
import { parseContentBundle, toSlimGroups } from "../lib/content-core";
import { fill, ui } from "../lib/ui";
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
  /*
   * Both sentences moved into the dictionary with the Spanish pass, so this
   * now checks the copy where it lives and the component where it is used.
   * Matching the English in the source would have passed right up until the
   * translation and then failed for the wrong reason -- and, worse, a check
   * that only read the source could not tell a translated sentence from a
   * deleted one.
   */
  it("explains the difference on the page rather than leaving it implied", () => {
    const overview = fs.readFileSync(
      path.join(process.cwd(), "components", "Overview.tsx"),
      "utf8",
    );

    // The meter names its denominator instead of printing a bare "0 of 91",
    // which is how this read when it was reported the first time.
    expect(ui.overview.countsToward).toMatch(/cuentan para este número/);
    expect(overview).toMatch(/COPY\.countsToward/);

    // The line beneath does the arithmetic out loud, naming all three parts.
    for (const placeholder of ["{all}", "{required}", "{optional}", "{unclear}"]) {
      expect(
        ui.overview.reconcile,
        `the reconciliation sentence dropped ${placeholder}`,
      ).toContain(placeholder);
    }
    // And it says the other two are excluded, which is the point of saying
    // any of it. A sentence that lists the parts without that clause reads
    // as though all 117 were counted.
    expect(ui.overview.reconcile).toMatch(/no entran en el porcentaje/);

    // Derived values, not typed-in ones.
    expect(overview).toMatch(/optionalEffectiveTotal/);
    expect(overview).toMatch(/unclearCount/);
  });

  it("does not label two different numbers the same way", () => {
    /*
     * The collision was between the meter's label and the card directly
     * above it, so it is checked between the two strings rather than against
     * one remembered English phrase. The card reads "Catálogo Atlas" and the
     * meter must not borrow that name for a different number.
     */
    const card = ui.home.systemCatalogue;
    const meter = fill(ui.overview.countsToward, { done: "0", total: "91" });

    expect(
      meter.toLowerCase().includes(card.toLowerCase()),
      `the meter is labelled "${card}" again, which is the card's label too`,
    ).toBe(false);

    // The reconciliation line IS allowed to name the catalogue -- that is
    // its whole job -- but it has to give the catalogue's own total when it
    // does, not the meter's.
    expect(ui.overview.reconcile.toLowerCase()).toContain(card.toLowerCase());
    expect(ui.overview.reconcile).toContain("{all}");
  });
});
