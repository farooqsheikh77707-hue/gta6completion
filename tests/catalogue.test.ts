import { describe, expect, it } from "vitest";

import { computeCompletion } from "../lib/completion";
import { parseContentBundle, toSlimGroups } from "../lib/content-core";
import {
  catalogueGroupIsIndexable,
  hubIsIndexable,
  MIN_BREAKDOWN_PARTS,
} from "../lib/indexable";
import { cataloguePath } from "../lib/paths";
import { groupHref } from "../lib/routes";
import { CROSS_CHECK_AGREEMENT, isCrossChecked } from "../lib/types";
import type { TrackedGroup } from "../lib/types";

import { productionContent, trackedGroup, trackedItem } from "./helpers";

function catalogue(): TrackedGroup[] {
  return parseContentBundle(productionContent()).catalogue;
}

/* -------------------------------------------------------------------------- */
/* The published catalogue                                                    */
/* -------------------------------------------------------------------------- */

describe("the catalogue domains in the repo", () => {
  it("are published, and all carry the catalogue kind and a route", () => {
    const groups = catalogue();

    expect(groups.length).toBeGreaterThan(0);

    for (const group of groups) {
      expect(group.kind).toBe("catalogue");
      expect(group.slug).toBeTruthy();
      // The URL carries the Spanish slug (`/catalogo/vehiculos`), not the id.
      expect(groupHref(group.kind, group.slug)).toBe(cataloguePath(group.slug));
      expect(cataloguePath(group.slug)).toMatch(/^\/catalogo\/[a-z0-9-]+$/);
    }
  });

  it("explain every headline total in our own words", () => {
    for (const group of catalogue()) {
      expect(group.blurb?.trim()).toBeTruthy();
    }
  });

  it("never claim a total is confirmed, because we have not counted one", () => {
    for (const group of catalogue()) {
      expect(group.totalConfirmed).toBe(false);
    }
  });

  it("point every tracked domain at a requirement that exists", () => {
    const bundle = parseContentBundle(productionContent());
    const ids = new Set(
      bundle.requirementGroups.flatMap((group) =>
        group.requirements.map((requirement) => requirement.id),
      ),
    );

    for (const group of bundle.catalogue) {
      if (!group.trackedVia) continue;
      expect(ids.has(group.trackedVia)).toBe(true);
    }
  });

  it("record a conflict wherever a breakdown is single-sourced", () => {
    for (const group of catalogue()) {
      const singleSourced = group.breakdown.filter((part) =>
        part.note?.includes("Single-sourced"),
      );

      if (singleSourced.length === 0) continue;

      // A cross-checked headline total over single-sourced parts is exactly
      // the mix a reader could misread, so it has to be stated.
      expect(group.evidence?.conflicts.length ?? 0).toBeGreaterThan(0);
    }
  });

  it("keep item-less domains out of the Atlas denominator", () => {
    const bundle = parseContentBundle(productionContent());
    const itemless = bundle.catalogue.filter(
      (group) => !group.items.some((item) => item.status === "active"),
    );

    expect(itemless.length).toBeGreaterThan(0);

    const withCatalogue = computeCompletion(
      toSlimGroups(bundle.allGroups),
      new Set(),
    );
    const withoutCatalogue = computeCompletion(
      toSlimGroups(
        bundle.allGroups.filter((group) => group.kind !== "catalogue"),
      ),
      new Set(),
    );

    // 277 vehicles nobody can tick must not cap the bar forever.
    expect(withCatalogue.requiredEffectiveTotal).toBe(
      withoutCatalogue.requiredEffectiveTotal,
    );
    expect(withCatalogue.optionalEffectiveTotal).toBe(
      withoutCatalogue.optionalEffectiveTotal,
    );
  });

  it("add no positions to the share-link registry", () => {
    const bundle = parseContentBundle(productionContent());
    const catalogueItemIds = bundle.catalogue.flatMap((group) =>
      group.items.map((item) => item.id),
    );

    expect(catalogueItemIds).toEqual([]);
  });
});

/* -------------------------------------------------------------------------- */
/* The indexing gate                                                          */
/* -------------------------------------------------------------------------- */

describe("the catalogue indexing gate", () => {
  function countsOnly(
    options: {
      agreement?: number;
      total?: number | null;
      blurb?: string | null;
      parts?: number;
    } = {},
  ): TrackedGroup {
    const agreement = options.agreement ?? CROSS_CHECK_AGREEMENT;
    const parts = options.parts ?? MIN_BREAKDOWN_PARTS;

    return {
      // `null` is a meaningful value here, so only `undefined` defaults.
      ...trackedGroup("cat", [], {
        total: options.total === undefined ? 100 : options.total,
      }),
      kind: "catalogue",
      blurb: options.blurb === undefined ? "Our own explanation." : options.blurb,
      evidence: {
        sources: Array.from({ length: agreement }, (_, i) => `src-${i}`),
        agreement,
        conflicts: [],
        trophyCorroborated: false,
      },
      breakdown: Array.from({ length: parts }, (_, i) => ({
        name: `Part ${i}`,
        total: i,
        type: null,
        // Undifferentiated, like the card sets: these fixtures test the
        // indexing threshold, not how a mixed breakdown is laid out.
        role: null,
        note: null,
      })),
    };
  }

  it("passes a cross-checked total with a breakdown and our own words", () => {
    expect(catalogueGroupIsIndexable(countsOnly()).indexable).toBe(true);
  });

  it("refuses a single-sourced total", () => {
    const decision = catalogueGroupIsIndexable(countsOnly({ agreement: 1 }));

    expect(decision.indexable).toBe(false);
    expect(decision.reason).toContain("1 source");
  });

  it("refuses a total with nothing of ours around it", () => {
    expect(
      catalogueGroupIsIndexable(countsOnly({ blurb: null })).indexable,
    ).toBe(false);
    expect(
      catalogueGroupIsIndexable(countsOnly({ parts: 0 })).indexable,
    ).toBe(false);
    expect(
      catalogueGroupIsIndexable(countsOnly({ total: null })).indexable,
    ).toBe(false);
  });

  it("still lets a domain qualify the normal way once it has items", () => {
    const withItems: TrackedGroup = {
      ...trackedGroup(
        "cat-items",
        Array.from({ length: 12 }, (_, i) => trackedItem(`cat-i-${i}`)),
      ),
      kind: "catalogue",
    };

    const decision = catalogueGroupIsIndexable(withItems);

    expect(decision.indexable).toBe(true);
    expect(decision.reason).toContain("documented items");
  });

  it("indexes exactly the published domains that are cross-checked", () => {
    const groups = catalogue();

    for (const group of groups) {
      const decision = catalogueGroupIsIndexable(group);

      if (!isCrossChecked(group.evidence)) {
        expect(decision.indexable).toBe(false);
        continue;
      }
      if (group.breakdown.length < MIN_BREAKDOWN_PARTS) continue;

      expect(decision.indexable).toBe(true);
    }

    // At least one domain earns it, so the hub is worth indexing too.
    expect(
      hubIsIndexable(groups, catalogueGroupIsIndexable).indexable,
    ).toBe(true);
  });
});
