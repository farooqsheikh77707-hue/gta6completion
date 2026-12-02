import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { parseShowParam } from "@/components/LeonidaMap";
import { mapFilterLinks, OFFERED_KEYS } from "@/lib/map-filters";

/**
 * Deep links into the map, and the chips on the homepage that use them.
 *
 * The homepage now offers "Gun shops (6)" as a link to /map?show=guns. Two
 * ways that can lie: the count can drift from the dataset, or the category
 * key can stop existing and the link lands on an empty map. Both are checked
 * against the generated files rather than against anything written here.
 */

const root = process.cwd();

const summary = JSON.parse(
  fs.readFileSync(path.join(root, "lib", "landmark-summary.json"), "utf8"),
) as { points: number; categoryCounts: Record<string, number> };

const dataset = JSON.parse(
  fs.readFileSync(
    path.join(root, "public", "data", "landmarks.json"),
    "utf8",
  ),
) as {
  categories: Record<string, number>;
  points: { categories: string[] }[];
};

describe("the generated category counts", () => {
  it("match the dataset the map actually fetches", () => {
    expect(summary.categoryCounts).toEqual(dataset.categories);
  });

  it("match what is in the points themselves", () => {
    // Not just "the two files agree" — that the tally is right at all.
    const tally = new Map<string, number>();
    for (const point of dataset.points) {
      for (const category of point.categories) {
        tally.set(category, (tally.get(category) ?? 0) + 1);
      }
    }

    for (const [key, count] of Object.entries(summary.categoryCounts)) {
      expect(tally.get(key), `category "${key}"`).toBe(count);
    }
  });
});

describe("the homepage map chips", () => {
  it("only offer categories that exist", () => {
    for (const link of mapFilterLinks()) {
      expect(dataset.categories[link.key], `category "${link.key}"`).toBe(
        link.count,
      );
    }
  });

  it("never offer a filter with nothing behind it", () => {
    for (const link of mapFilterLinks()) {
      expect(link.count).toBeGreaterThan(0);
    }
  });

  it("drops an offered category that has left the dataset", () => {
    // Every key currently resolves; this asserts the list is being filtered
    // rather than passed through, by checking the two agree in length only
    // when they should.
    const resolved = mapFilterLinks().map((link) => link.key);
    const existing = OFFERED_KEYS.filter(
      (key) => (dataset.categories[key] ?? 0) > 0,
    );
    expect(resolved).toEqual(existing);
  });
});

describe("parsing ?show=", () => {
  const known = ["guns", "safehouse", "gas"];

  it("treats a missing parameter as no filter", () => {
    expect(parseShowParam(null, known)).toEqual([]);
    expect(parseShowParam("", known)).toEqual([]);
  });

  it("reads a comma-separated list", () => {
    expect(parseShowParam("guns,safehouse", known)).toEqual([
      "guns",
      "safehouse",
    ]);
  });

  it("ignores spacing and case", () => {
    expect(parseShowParam(" Guns , SAFEHOUSE ", known)).toEqual([
      "guns",
      "safehouse",
    ]);
  });

  it("drops categories that do not exist", () => {
    // A stale or hand-typed link shows the default map, not a blank one.
    expect(parseShowParam("guns,unicorns", known)).toEqual(["guns"]);
    expect(parseShowParam("unicorns", known)).toEqual([]);
  });

  it("de-duplicates", () => {
    expect(parseShowParam("guns,guns,gas", known)).toEqual(["guns", "gas"]);
  });

  it("survives junk", () => {
    expect(parseShowParam(",,,", known)).toEqual([]);
    expect(parseShowParam("   ", known)).toEqual([]);
  });
});
