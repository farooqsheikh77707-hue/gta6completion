import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { computeCompletion, computeGroupCompletion } from "../lib/completion";
import {
  collectContentIssues,
  collectRecentChanges,
  ContentValidationError,
  findFixtureItemIds,
  MAX_CHANGES_PER_VERSION,
  parseContentBundle,
  toSlimGroups,
} from "../lib/content-core";
import type { RawContent } from "../lib/content-core";
import {
  activePlaythrough,
  createProgress,
  loadProgress,
  saveProgress,
  setChecked,
} from "../lib/progress";

import { fixtureContent, mockStorage, productionContent } from "./helpers";

const ROOT = fileURLToPath(new URL("..", import.meta.url));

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
    sources: { sources: [] },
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

  /**
   * A content file that nothing loads is a file the build gate cannot check:
   * it parses with an empty default, so a broken schema or a dangling
   * reference inside it reaches production unnoticed. This caught
   * catalogue.json and regions.json being missing from the validator.
   */
  it("are every one of them actually loaded", () => {
    const onDisk = fs
      .readdirSync(path.join(ROOT, "content"))
      .filter((name) => name.endsWith(".json"))
      .map((name) => name.replace(/\.json$/, ""))
      .sort();

    const loaded = Object.keys(productionContent()).sort();

    expect(loaded).toEqual(onDisk);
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
    const before = [...activePlaythrough(loadProgress(1, store).progress).checked];

    // A content update is a redeploy: it reads content, never progress.
    parseContentBundle(version1);
    parseContentBundle(version2);

    const after = activePlaythrough(loadProgress(2, store).progress).checked;

    expect(after).toEqual(before);
    expect(after).toEqual(checkedIds);
  });

  it("keeps every id's checked state identical before and after", () => {
    const store = storeWithProgress();
    const checked = new Set(activePlaythrough(loadProgress(1, store).progress).checked);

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

    expect(activePlaythrough(loadProgress(2, store).progress).checked).toContain(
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
      /duplicate id "dup"/,
    );
  });

  it("flags a requirement id that collides with an item id", () => {
    // Requirements and items share one id space: both are tracked and both
    // take a position in the share-link registry.
    const bundle = parseContentBundle({
      ...rawContent({
        categories: [{ id: "c1", name: "C1", items: [contentItem("clash")] }],
      }),
      requirements: {
        groups: [
          {
            id: "g1",
            name: "G1",
            requirements: [
              {
                id: "clash",
                status: "active",
                name: "Clashing requirement",
                type: "boolean",
                required: 1,
                addedIn: 1,
                verification: {
                  status: "community-reported",
                  verifiedAt: null,
                },
              },
            ],
          },
        ],
      },
    });

    expect(collectContentIssues(bundle).join(" ")).toMatch(
      /duplicate id "clash"/,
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
      /missable after unknown group or item "ch-nope"/,
    );
  });

  it("flags an item citing a source that is not in sources.json", () => {
    const bundle = parseContentBundle({
      ...rawContent({
        categories: [
          {
            id: "c1",
            name: "C1",
            items: [
              contentItem("a", {
                evidence: { sources: ["ghost-source"], agreement: 1 },
              }),
            ],
          },
        ],
      }),
      sources: { sources: [] },
    });

    expect(collectContentIssues(bundle).join(" ")).toMatch(
      /cites unknown source "ghost-source"/,
    );
  });

  it("flags agreement higher than the number of sources cited", () => {
    const bundle = parseContentBundle({
      ...rawContent({
        categories: [
          {
            id: "c1",
            name: "C1",
            items: [
              contentItem("a", {
                evidence: { sources: ["s1"], agreement: 4 },
              }),
            ],
          },
        ],
      }),
      sources: {
        sources: [
          {
            id: "s1",
            name: "A Guide",
            url: "https://example.com/guide",
            accessedAt: "2026-11-19",
          },
        ],
      },
    });

    expect(collectContentIssues(bundle).join(" ")).toMatch(
      /claims agreement 4 but cites only 1 source/,
    );
  });

  it("accepts evidence whose sources all resolve", () => {
    const bundle = parseContentBundle({
      ...rawContent({
        categories: [
          {
            id: "c1",
            name: "C1",
            items: [
              contentItem("a", {
                evidence: {
                  sources: ["s1", "s2"],
                  agreement: 2,
                  conflicts: ["One source says 10, another says 30."],
                },
              }),
            ],
          },
        ],
      }),
      sources: {
        sources: [
          {
            id: "s1",
            name: "Guide One",
            url: "https://example.com/one",
            accessedAt: "2026-11-19",
          },
          {
            id: "s2",
            name: "Guide Two",
            url: "https://example.com/two",
            accessedAt: "2026-11-19",
          },
        ],
      },
    });

    expect(collectContentIssues(bundle)).toEqual([]);
    expect(bundle.collectibles[0].items[0].evidence?.conflicts).toHaveLength(1);
  });

  it("flags a duplicate source id", () => {
    const source = {
      id: "s1",
      name: "Guide",
      url: "https://example.com/one",
      accessedAt: "2026-11-19",
    };
    const bundle = parseContentBundle({
      ...rawContent({}),
      sources: { sources: [source, { ...source, name: "Again" }] },
    });

    expect(collectContentIssues(bundle).join(" ")).toMatch(
      /duplicate source id "s1"/,
    );
  });

  it("rejects a source without a usable URL", () => {
    expect(() =>
      parseContentBundle({
        ...rawContent({}),
        sources: {
          sources: [
            {
              id: "s1",
              name: "Guide",
              url: "not-a-url",
              accessedAt: "2026-11-19",
            },
          ],
        },
      }),
    ).toThrow(ContentValidationError);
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
/* "What's new since your last visit"                                         */
/* -------------------------------------------------------------------------- */

describe("collectRecentChanges", () => {
  const bundle = () =>
    parseContentBundle(
      rawContent({
        contentVersion: 5,
        categories: [
          {
            id: "c1",
            name: "Signals",
            requiredFor100: true,
            items: [
              contentItem("old", { addedIn: 1 }),
              contentItem("added-in-4", { addedIn: 4 }),
              contentItem("added-in-5", { addedIn: 5 }),
              // Added earlier, confirmed later: that is "newly confirmed".
              contentItem("confirmed-in-5", {
                addedIn: 2,
                verifiedIn: 5,
                verification: {
                  status: "confirmed-in-game",
                  verifiedAt: "2026-11-21",
                },
              }),
              // Added and confirmed in the same version: added only.
              contentItem("both-in-3", {
                addedIn: 3,
                verifiedIn: 3,
                verification: {
                  status: "confirmed-in-game",
                  verifiedAt: "2026-11-20",
                },
              }),
              contentItem("gone", { addedIn: 5, status: "removed" }),
            ],
          },
        ],
      }),
    );

  const flatten = (changes: ReturnType<typeof collectRecentChanges>) => ({
    added: changes.flatMap((c) => c.added.map((i) => i.id)),
    verified: changes.flatMap((c) => c.verified.map((i) => i.id)),
  });

  it("groups changes by the version that introduced them, newest first", () => {
    const changes = collectRecentChanges(bundle());

    expect(changes.map((c) => c.contentVersion)).toEqual([5, 4, 3, 2, 1]);
  });

  it("splits newly added from newly confirmed", () => {
    const { added, verified } = flatten(collectRecentChanges(bundle()));

    expect(added).toContain("added-in-5");
    expect(added).toContain("added-in-4");
    expect(verified).toEqual(["confirmed-in-5"]);
  });

  it("does not report an item as newly confirmed in the version it arrived", () => {
    const { verified } = flatten(collectRecentChanges(bundle()));

    expect(verified).not.toContain("both-in-3");
  });

  it("leaves removed items out entirely", () => {
    const { added, verified } = flatten(collectRecentChanges(bundle()));

    expect(added).not.toContain("gone");
    expect(verified).not.toContain("gone");
  });

  it("bounds how far back it looks", () => {
    const changes = collectRecentChanges(bundle(), 2);

    // contentVersion 5 with a window of 2 means versions 4 and 5 only.
    expect(changes.map((c) => c.contentVersion)).toEqual([5, 4]);
  });

  it("carries a spoiler-safe placeholder alongside the real name", () => {
    const withSpoiler = parseContentBundle(
      rawContent({
        contentVersion: 2,
        chapters: [
          {
            id: "ch1",
            name: "Chapter 1",
            requiredFor100: true,
            items: [
              contentItem("s1", { addedIn: 2, spoiler: true, name: "Big Twist" }),
            ],
          },
        ],
      }),
    );

    const [brief] = collectRecentChanges(withSpoiler)[0].added;

    expect(brief.spoiler).toBe(true);
    expect(brief.name).toBe("Big Twist");
    expect(brief.placeholder).toBe("Chapter 1 · Misión 1");
    expect(brief.href).toBe("/misiones");
  });

  it("links a collectible item to its own category page", () => {
    const [brief] = collectRecentChanges(bundle())[0].added;

    expect(brief.href).toBe("/coleccionables/c1");
  });

  it("caps how many items one version can list", () => {
    const many = parseContentBundle(
      rawContent({
        contentVersion: 1,
        categories: [
          {
            id: "c1",
            name: "Many",
            requiredFor100: true,
            items: Array.from({ length: MAX_CHANGES_PER_VERSION + 10 }, (_, i) =>
              contentItem(`i${i}`, { addedIn: 1 }),
            ),
          },
        ],
      }),
    );

    expect(collectRecentChanges(many)[0].added).toHaveLength(
      MAX_CHANGES_PER_VERSION,
    );
  });

  it("reports nothing when no content is published", () => {
    expect(collectRecentChanges(parseContentBundle(rawContent({})))).toEqual(
      [],
    );
  });

  it("reports the published missions as added in their content version", () => {
    const bundle = parseContentBundle(productionContent());

    /*
     * The window is passed explicitly rather than left at its default.
     *
     * The default looks back ten versions from the current one, so this
     * assertion used to depend on an item having been added recently. Content
     * versions 10 through 16 added only guide prose, which this feed does not
     * model, and the window slid past the last real addition — so the default
     * now yields an empty feed for production data, correctly.
     *
     * What is worth protecting is that real items are attributed to the
     * version they landed in. Spanning every version tests that and does not
     * expire the next time the counter moves.
     */
    const changes = collectRecentChanges(
      bundle,
      bundle.manifest.contentVersion,
    );

    expect(changes.length).toBeGreaterThan(0);
    expect(changes[0].added.length).toBeGreaterThan(0);

    for (const change of changes) {
      expect(change.contentVersion).toBeGreaterThan(0);
      expect(change.contentVersion).toBeLessThanOrEqual(
        bundle.manifest.contentVersion,
      );
    }
  });

  /*
   * Pins the consequence of the above: prose-only releases leave the
   * "since your last visit" feed empty, and WhatsNew renders nothing rather
   * than an empty panel. The changelog carries that news instead.
   */
  it("returns an empty feed when recent versions only changed prose", () => {
    const bundle = parseContentBundle(productionContent());

    expect(collectRecentChanges(bundle)).toEqual([]);
  });
});

/* -------------------------------------------------------------------------- */
/* Chapter order must satisfy its own prerequisites                           */
/* -------------------------------------------------------------------------- */

/*
 * Chapters are listed in play order, and each mission's walkthrough records
 * what unlocks it. Those two facts have to agree: a mission cannot be listed
 * above something it depends on.
 *
 * This was wrong for 57 missions across Chapters 3, 4 and 5 — the finale of
 * Chapter 4 sat five places from the end, and Chapter 5 put its point of no
 * return before the two missions that lead into it. The order is now derived
 * from these edges, so this test is what keeps it that way.
 *
 * Only intra-chapter edges are checked. A prerequisite in an earlier chapter
 * is already satisfied by chapter order.
 */
describe("mission order against prerequisites", () => {
  const chapters = parseContentBundle(productionContent()).allGroups.filter(
    (group) => group.kind === "chapter",
  );

  it("covers the published chapters", () => {
    expect(chapters.length).toBeGreaterThan(0);
    expect(
      chapters.some((c) =>
        c.items.some((i) => (i.walkthrough?.unlockedBy ?? []).length > 0),
      ),
    ).toBe(true);
  });

  it.each(chapters.map((c) => ({ name: c.name, items: c.items })))(
    "$name lists every mission after what unlocks it",
    ({ items }) => {
      const at = new Map(items.map((m, i) => [m.id, i]));

      const violations: string[] = [];
      items.forEach((mission, index) => {
        for (const dep of mission.walkthrough?.unlockedBy ?? []) {
          const depIndex = at.get(dep);
          if (depIndex !== undefined && depIndex > index) {
            violations.push(`${mission.name} (${index + 1}) needs ${dep} (${depIndex + 1})`);
          }
        }
        for (const next of mission.walkthrough?.unlocks ?? []) {
          const nextIndex = at.get(next);
          if (nextIndex !== undefined && nextIndex < index) {
            violations.push(`${mission.name} (${index + 1}) unlocks ${next} (${nextIndex + 1})`);
          }
        }
      });

      expect(violations).toEqual([]);
    },
  );

  it.each(chapters.map((c) => ({ name: c.name, items: c.items })))(
    "$name ends on a mission nothing else leads out of",
    ({ items }) => {
      // Catches a finale that is not last, which prerequisites alone allow.
      const last = items[items.length - 1];
      const ids = new Set(items.map((m) => m.id));
      const dependents = items.filter((m) =>
        (m.walkthrough?.unlockedBy ?? []).includes(last.id),
      );

      expect(ids.has(last.id)).toBe(true);
      expect(dependents.map((m) => m.name)).toEqual([]);
    },
  );
});

/* -------------------------------------------------------------------------- */
/* Guides must not leak what the list hides                                   */
/* -------------------------------------------------------------------------- */

/*
 * A group's guide renders directly above its checklist. Where an item's name
 * is spoiler-hidden in that list, printing the same name in the prose one line
 * up defeats the whole mechanism.
 *
 * This bites hardest on the final chapter, where every mission is hidden
 * because the guides we work from redact the ending themselves — so its guide
 * is written without naming a single mission. The rule is general, though: any
 * group with hidden items and a guide is covered.
 */
describe("published guides and spoiler-hidden items", () => {
  const groupsWithGuides = parseContentBundle(productionContent()).allGroups
    .filter((group) => group.guide.length > 0)
    .map((group) => ({
      name: group.name,
      prose: group.guide
        .map((s) => `${s.heading} ${s.body} ${s.conflict ?? ""}`)
        .join(" ")
        .toLowerCase(),
      hidden: group.items
        .filter((item) => item.spoiler && item.status === "active")
        .map((item) => item.name),
    }));

  it("covers groups that actually have hidden items", () => {
    // Guards the test itself: if nothing is hidden anywhere, the loop below
    // would pass without checking a thing.
    const withHidden = groupsWithGuides.filter((g) => g.hidden.length > 0);

    expect(groupsWithGuides.length).toBeGreaterThan(0);
    expect(withHidden.length).toBeGreaterThan(0);
  });

  it.each(groupsWithGuides.filter((g) => g.hidden.length > 0))(
    "$name names none of its spoiler-hidden items",
    ({ prose, hidden }) => {
      const leaked = hidden.filter((name) => prose.includes(name.toLowerCase()));

      expect(leaked).toEqual([]);
    },
  );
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
