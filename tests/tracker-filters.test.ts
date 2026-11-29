import { describe, expect, it } from "vitest";

import { parseContentBundle } from "../lib/content-core";
import { isDisputed } from "../lib/types";
import { productionContent } from "./helpers";

/**
 * The "Sources disagree" filter finds a real subset.
 *
 * This is a guard against the filter quietly becoming a dead control. The
 * first version of it matched "disputed or unconfirmed", which sounded right
 * and matched every single item on the site, because nothing has been
 * confirmed in game and everything is community-reported. An option that
 * appears in a dropdown and changes nothing is worse than no option.
 *
 * So: the population it finds has to be neither empty nor everything. If
 * content drifts to either extreme, the control needs rethinking and this
 * fails rather than letting it rot in place.
 */

const bundle = parseContentBundle(productionContent());

const items = [
  ...bundle.missions.flatMap((chapter) => chapter.items),
  ...bundle.collectibles.flatMap((group) => group.items),
  ...bundle.activities.flatMap((group) => group.items),
].filter((item) => item.status === "active");

/** Mirrors `sourcesDisagree` in components/Tracker.tsx. */
const disagrees = (item: (typeof items)[number]) =>
  isDisputed(item.verification.status) ||
  (item.evidence?.conflicts.length ?? 0) > 0;

describe("the disputed filter", () => {
  it("has items to find", () => {
    const found = items.filter(disagrees);
    expect(found.length, "nothing has contradicting sources").toBeGreaterThan(0);
  });

  it("does not match everything, or it would filter nothing", () => {
    const found = items.filter(disagrees);
    expect(
      found.length,
      `${found.length} of ${items.length} items disagree — the filter would be a no-op`,
    ).toBeLessThan(items.length);
  });

  it("is a minority, which is what makes it worth surfacing", () => {
    const found = items.filter(disagrees);
    expect(found.length / items.length).toBeLessThan(0.75);
  });
});
