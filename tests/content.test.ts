import { describe, expect, it } from "vitest";

import { computeCompletion, computeGroupCompletion } from "../lib/completion";
import {
  collectContentIssues,
  ContentValidationError,
  findFixtureItemIds,
  parseContentBundle,
  toSlimGroups,
} from "../lib/content-core";
import type { RawContent } from "../lib/content-core";
import { loadProgress, saveProgress, setChecked, createProgress } from "../lib/progress";

import { fixtureContent, mockStorage, productionContent } from "./helpers";

/* -------------------------------------------------------------------------- */
/* Builders for synthetic content                                             */
/* -------------------------------------------------------------------------- */

function contentItem(
  id: string,
  extra: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    id,
    status: "active",
    name: `Item ${id}`,
    addedIn: 1,
    verification: { status: "community-reported", verifiedAt: null },
    ...extra,
  };
}

function rawContent(options: {
  categories?: unknown[];
  chapters?: unknown[];
  activities?: unknown[];
  contentVersion?: number;
}): RawContent {
  return {
    manifest: {
      contentVersion: options.contentVersion ?? 2,
      updatedAt: "2026-11-21",
    },
    missions: { chapters: options.chapters ?? [] },
    collectibles: { categories: options.categories ?? [] },
    activities: { categories: options.activities ?? [] },
    changelog: { entries: [] },
    sizes: { platforms: [] },
  };
}

/* -------------------------------------------------------------------------- */
/* Real content files                                                         */
/* -------------------------------------------------------------------------- */

describe("the content files in the repo", () => {
  it("parse and raise no cross-file issues", () => {
    const bundle = parseContentBundle(productionContent());

    expect(collectContentIssues(bundle)).toEqual([]);
  });

  it("contain no fixture items", () => {
    expect(findFixtureItemIds(productionContent())).toEqual([]);
  });
});

describe("the dev fixtures", () => {
  it("parse and raise no cross-file issues", () => {
    const bundle = parseContentBundle(fixtureContent());

    expect(collectContentIssues(bundle)).toEqual([]);
    expect(bundle.allGroups.length).toBeGreaterThan(0);
  });

  it("mark every item as a fixture, so the build gate catches them", () => {
    const flagged = findFixtureItemIds(fixtureContent());
    const bundle = parseContentBundle(fixtureContent());

    expect(flagged.length).toBe(bundle.allItemIds.length);
    expect(flagged.every((id) => id.startsWith("fx-"))).toBe(true);
  });

  it("exercise every completion state the engine has to handle", () => {
    const bundle = parseContentBundle(fixtureContent());
    const groups = toSlimGroups(bundle.allGroups);

    const overall = computeCompletion(groups, new Set());

    expect(overall.label).toBe("provisional");
    expect(overall.unclearCount).toBeGreaterThan(0);
    expect(overall.optionalEffectiveTotal).toBeGreaterThan(0);
    expect(
      bundle.allGroups.some((g) => g.items.some((i) => i.status === "removed")),
    ).toBe(true);
    expect(bundle.allGroups.some((g) => g.items.length === 0)).toBe(true);
    expect(
      bundle.allGroups.some((g) => g.items.some((i) => i.missable !== null)),
    ).toBe(true);
    expect(bundle.allGroups.some((g) => g.items.some((i) => i.spoiler))).toBe(
      true,
    );
  });
});

/* -------------------------------------------------------------------------- */
/* Normalisation                                                              */
/* -------------------------------------------------------------------------- */

describe("normalisation", () => {
  it("resolves the group default onto each item", () => {
    const bundle = parseContentBundle(
      rawContent({
        categories: [
          {
            id: "c1",
            name: "C1",
            requiredFor100: false,
            items: [
              contentItem("a"),
              contentItem("b", { requiredFor100: true }),
              contentItem("c", { requiredFor100: null }),
            ],
          },
        ],
      }),
    );

    const [group] = bundle.collectibles;
    expect(group.items[0].requiredFor100).toBe(false);
    expect(group.items[1].requiredFor100).toBe(true);
    expect(group.items[2].requiredFor100).toBeNull();
  });

  it("treats a group with no requiredFor100 as unknown, not optional", () => {
    const bundle = parseContentBundle(
      rawContent({
        categories: [{ id: "c1", name: "C1", items: [contentItem("a")] }],
      }),
    );

    expect(bundle.collectibles[0].requiredFor100).toBeNull();
    expect(bundle.collectibles[0].items[0].requiredFor100).toBeNull();
  });

  it("numbers only active items, so a removed item leaves no gap", () => {
    const bundle = parseContentBundle(
      rawContent({
        categories: [
          {
            id: "c1",
            name: "C1",
            requiredFor100: true,
            items: [
              contentItem("a"),
              contentItem("gone", { status: "removed" }),
              contentItem("b"),
            ],
          },
        ],
      }),
    );

    const ordinals = bundle.collectibles[0].items.map((i) => i.ordinal);
    expect(ordinals).toEqual([1, 0, 2]);
  });

  it("only gives collectible categories their own page slug", () => {
    const bundle = parseContentBundle(
      rawContent({
        chapters: [{ id: "ch1", name: "Ch1", items: [] }],
        categories: [{ id: "c1", name: "C1", items: [] }],
        activities: [{ id: "a1", name: "A1", items: [] }],
      }),
    );

    expect(bundle.missions[0].slug).toBeNull();
    expect(bundle.collectibles[0].slug).toBe("c1");
    expect(bundle.activities[0].slug).toBeNull();
  });
});

/* -------------------------------------------------------------------------- */
/* The core invariant: content updates never touch progress                   */
/* -------------------------------------------------------------------------- */

describe("a content update never changes whether an existing id is checked", () => {
  const checkedIds = ["a", "c", "gone", "id-from-the-future"];

  function storeWithProgress() {
    const store = mockStorage();
    let progress = createProgress(1);
    for (const id of checkedIds) progress = setChecked(progress, id, true);
    saveProgress(progress, store);
    return store;
  }

  const version1 = rawContent({
    contentVersion: 1,
    categories: [
      {
        id: "c1",
        name: "Signals",
        requiredFor100: true,
        items: [contentItem("a"), contentItem("gone"), contentItem("c")],
      },
    ],
  });

  // Same ids, but: "a" is renamed and re-verified, "gone" is removed,
  // "c" becomes unclear, "d" is added, and the total is now confirmed.
  const version2 = rawContent({
    contentVersion: 2,
    categories: [
      {
        id: "c1",
        name: "Signal Towers",
        requiredFor100: true,
        total: 4,
        totalConfirmed: true,
        items: [
          contentItem("a", {
            name: "Renamed item A",
            hint: "A hint written after playing.",
            verifiedIn: 2,
            verification: {
              status: "confirmed-in-game",
              verifiedAt: "2026-11-21",
            },
          }),
          contentItem("gone", {
            status: "removed",
            name: "Item gone (was incorrect)",
          }),
          contentItem("c", { requiredFor100: null }),
          contentItem("d", { addedIn: 2 }),
        ],
      },
    ],
  });

  it("leaves the stored checked list byte-identical across the update", () => {
    const store = mockStorage();
    let progress = createProgress(1);
    for (const id of checkedIds) progress = setChecked(progress, id, true);
    saveProgress(progress, store);
    const before = [...loadProgress(1, store).progress.checked];

    // A content update is a redeploy: it reads content, never progress.
    parseContentBundle(version1);
    parseContentBundle(version2);

    const after = loadProgress(2, store).progress.checked;

    expect(after).toEqual(before);
    expect(after).toEqual(checkedIds);
  });

  it("keeps every id's checked state identical before and after", () => {
    const store = storeWithProgress();
    const checked = new Set(loadProgress(1, store).progress.checked);

    const v1 = parseContentBundle(version1);
    const v2 = parseContentBundle(version2);

    const allIds = new Set([...v1.allItemIds, ...v2.allItemIds, ...checkedIds]);
    for (const id of allIds) {
      expect(checked.has(id)).toBe(checkedIds.includes(id));
    }
  });

  it("keeps a removed item checked, and reports it for the 'was incorrect' notice", () => {
    const checked = new Set(checkedIds);
    const v2 = parseContentBundle(version2);

    const result = computeGroupCompletion(
      toSlimGroups(v2.collectibles)[0],
      checked,
    );

    expect(checked.has("gone")).toBe(true);
    expect(result.removedCheckedCount).toBe(1);
    // ...but it contributes nothing to the percentage.
    expect(result.requiredCompleted).toBe(1);
  });

  it("recomputes the percentage from the new content alone", () => {
    const checked = new Set(checkedIds);

    const before = computeCompletion(
      toSlimGroups(parseContentBundle(version1).collectibles),
      checked,
    );
    const after = computeCompletion(
      toSlimGroups(parseContentBundle(version2).collectibles),
      checked,
    );

    // v1: a, gone and c are all active and required, and all three are
    // checked, so the tracker reads 100%.
    expect(before.requiredEffectiveTotal).toBe(3);
    expect(before.requiredCompleted).toBe(3);
    expect(before.percent).toBe(100);

    // v2: "gone" is removed, "c" became unclear, "d" was added and the total
    // is now confirmed at 4 -> only "a" still counts, so 1 of 4.
    expect(after.requiredEffectiveTotal).toBe(4);
    expect(after.requiredCompleted).toBe(1);
    expect(after.percent).toBe(25);
  });

  it("preserves ids that belong to no item in either version", () => {
    const store = storeWithProgress();

    expect(loadProgress(2, store).progress.checked).toContain(
      "id-from-the-future",
    );
  });
});

/* -------------------------------------------------------------------------- */
/* Validation gates                                                           */
/* -------------------------------------------------------------------------- */

describe("validation", () => {
  it("rejects an unknown key, so a typo cannot pass silently", () => {
    expect(() =>
      parseContentBundle(
        rawContent({
          categories: [
            {
              id: "c1",
              name: "C1",
              items: [contentItem("a", { verifcation: "typo" })],
            },
          ],
        }),
      ),
    ).toThrow(ContentValidationError);
  });

  it("rejects an id that is not kebab-case", () => {
    expect(() =>
      parseContentBundle(
        rawContent({
          categories: [
            { id: "c1", name: "C1", items: [contentItem("Has Spaces")] },
          ],
        }),
      ),
    ).toThrow(ContentValidationError);
  });

  it("flags a duplicate id across content files", () => {
    const bundle = parseContentBundle(
      rawContent({
        chapters: [{ id: "ch1", name: "Ch1", items: [contentItem("dup")] }],
        categories: [{ id: "c1", name: "C1", items: [contentItem("dup")] }],
      }),
    );

    expect(collectContentIssues(bundle).join(" ")).toMatch(
      /duplicate item id "dup"/,
    );
  });

  it("flags a confirmed total smaller than the number of entered items", () => {
    const bundle = parseContentBundle(
      rawContent({
        categories: [
          {
            id: "c1",
            name: "C1",
            requiredFor100: true,
            total: 1,
            totalConfirmed: true,
            items: [contentItem("a"), contentItem("b")],
          },
        ],
      }),
    );

    expect(collectContentIssues(bundle).join(" ")).toMatch(
      /confirmed total of 1 but has 2 active items/,
    );
  });

  it("flags totalConfirmed without a total", () => {
    const bundle = parseContentBundle(
      rawContent({
        categories: [
          { id: "c1", name: "C1", totalConfirmed: true, items: [] },
        ],
      }),
    );

    expect(collectContentIssues(bundle).join(" ")).toMatch(
      /totalConfirmed: true without a total/,
    );
  });

  it("flags an item added in a content version that does not exist yet", () => {
    const bundle = parseContentBundle(
      rawContent({
        contentVersion: 2,
        categories: [
          { id: "c1", name: "C1", items: [contentItem("a", { addedIn: 9 })] },
        ],
      }),
    );

    expect(collectContentIssues(bundle).join(" ")).toMatch(/ahead of contentVersion/);
  });

  it("flags verifiedIn on an item that is not actually confirmed", () => {
    const bundle = parseContentBundle(
      rawContent({
        categories: [
          { id: "c1", name: "C1", items: [contentItem("a", { verifiedIn: 1 })] },
        ],
      }),
    );

    expect(collectContentIssues(bundle).join(" ")).toMatch(
      /sets verifiedIn but its verification.status/,
    );
  });

  it("flags a confirmed item with no verifiedAt date", () => {
    const bundle = parseContentBundle(
      rawContent({
        categories: [
          {
            id: "c1",
            name: "C1",
            items: [
              contentItem("a", {
                verification: {
                  status: "confirmed-in-game",
                  verifiedAt: null,
                },
              }),
            ],
          },
        ],
      }),
    );

    expect(collectContentIssues(bundle).join(" ")).toMatch(/has no verifiedAt/);
  });

  it("flags a dangling prerequisite", () => {
    const bundle = parseContentBundle(
      rawContent({
        categories: [
          {
            id: "c1",
            name: "C1",
            items: [contentItem("a", { prerequisites: ["nope"] })],
          },
        ],
      }),
    );

    expect(collectContentIssues(bundle).join(" ")).toMatch(
      /unknown prerequisite "nope"/,
    );
  });

  it("flags a missable warning that points at an unknown group", () => {
    const bundle = parseContentBundle(
      rawContent({
        categories: [
          {
            id: "c1",
            name: "C1",
            items: [
              contentItem("a", {
                missable: {
                  lockedAfter: "ch-nope",
                  permanent: true,
                  doBefore: "Do this first.",
                  alternative: null,
                },
              }),
            ],
          },
        ],
      }),
    );

    expect(collectContentIssues(bundle).join(" ")).toMatch(
      /missable after unknown group "ch-nope"/,
    );
  });

  it("reports every problem at once rather than stopping at the first", () => {
    try {
      parseContentBundle({
        manifest: { contentVersion: 0, updatedAt: "nope" },
        missions: { chapters: "not-an-array" },
        collectibles: { categories: [] },
        activities: { categories: [] },
        changelog: { entries: [] },
        sizes: { platforms: [] },
      });
      throw new Error("expected validation to fail");
    } catch (error) {
      expect(error).toBeInstanceOf(ContentValidationError);
      expect((error as ContentValidationError).issues.length).toBeGreaterThan(1);
    }
  });
});

/* -------------------------------------------------------------------------- */
/* Slim payload                                                               */
/* -------------------------------------------------------------------------- */

describe("toSlimGroups", () => {
  it("drops item prose but keeps everything the engine counts", () => {
    const bundle = parseContentBundle(
      rawContent({
        categories: [
          {
            id: "c1",
            name: "C1",
            requiredFor100: true,
            total: 5,
            totalConfirmed: true,
            items: [contentItem("a", { hint: "A long hint." })],
          },
        ],
      }),
    );

    const [slim] = toSlimGroups(bundle.collectibles);

    expect(slim.items[0]).toEqual({
      id: "a",
      status: "active",
      requiredFor100: true,
    });
    expect(slim.total).toBe(5);
    expect(slim.totalConfirmed).toBe(true);
  });

  it("produces the same percentage as the full groups", () => {
    const bundle = parseContentBundle(fixtureContent());
    const checked = new Set(["fx-m001", "fx-c-signals-001"]);

    expect(
      computeCompletion(toSlimGroups(bundle.allGroups), checked).percent,
    ).toBe(computeCompletion(bundle.allGroups, checked).percent);
  });
});
