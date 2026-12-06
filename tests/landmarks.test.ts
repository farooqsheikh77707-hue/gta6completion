import { describe, expect, it } from "vitest";

import boxes from "@/lib/region-boxes.json";

import summary from "../lib/landmark-summary.json";
import landmarks from "../public/data/landmarks.json";

/**
 * Guards on the generated landmark dataset.
 *
 * `public/data/landmarks.json` is built by scripts/build-landmarks.ts from a
 * file we do not control, and the map plots it directly. Three things could go
 * wrong quietly:
 *
 * 1. A coordinate escapes 0-1 and the marker lands off the tiles, or at the
 *    corner, where it looks like a real place.
 * 2. The y flip gets dropped in a rebuild and every marker mirrors — the map
 *    still renders, and every position is wrong.
 * 3. A real-world address or latitude gets carried over, which pairs a
 *    fictional location with a real building for anyone reading the JSON.
 *
 * The mirror test is the one worth having: it compares against
 * lib/region-boxes.json, which was derived independently, so an accidental
 * flip shows up as markers sitting outside their own region.
 */

type Point = {
  id: string;
  name: string | null;
  district: string | null;
  region: string | null;
  x: number;
  y: number;
  categories: string[];
  types: string[];
  status: string[];
};

const points = landmarks.points as Point[];
const REGION_BOXES = boxes.regions as Record<
  string,
  { x1: number; x2: number; y1: number; y2: number }
>;

describe("landmark dataset", () => {
  it("has points, and every one carries a usable position", () => {
    expect(points.length).toBeGreaterThan(4000);

    /*
     * Collected, not asserted per point. Six expects across 4,000+ points is
     * 25,000 assertions, each building its own message string whether or not
     * it fails — which took this test over the 5s timeout. Checking in plain
     * JS and asserting once is far quicker, and names every bad point instead
     * of stopping at the first.
     */
    const bad = points
      .filter(
        (p) =>
          !Number.isFinite(p.x) ||
          !Number.isFinite(p.y) ||
          p.x < 0 ||
          p.x > 1 ||
          p.y < 0 ||
          p.y > 1,
      )
      .map((p) => `${p.id} (${p.x}, ${p.y})`);

    expect(bad, "points outside the 0-1 unit square").toEqual([]);
  });

  it("keeps ids unique, since the map keys markers by them", () => {
    expect(new Set(points.map((p) => p.id)).size).toBe(points.length);
  });

  it("agrees with the region boxes, which catches a dropped y flip", () => {
    // Each region's own markers should sit inside the rectangle the map draws
    // for that region. A little slack: the boxes were built from a slightly
    // older copy of the same dataset, so a new landmark can sit just outside.
    const SLACK = 0.03;
    let checked = 0;

    for (const [name, box] of Object.entries(REGION_BOXES)) {
      const mine = points.filter((p) => p.region === name);
      if (mine.length < 5) continue;
      checked += 1;

      const inside = mine.filter(
        (p) =>
          p.x >= box.x1 - SLACK &&
          p.x <= box.x2 + SLACK &&
          p.y >= box.y1 - SLACK &&
          p.y <= box.y2 + SLACK,
      ).length;

      // Not all of them — the boxes predate some records — but a mirrored y
      // would put nearly every marker outside, so this fails loudly.
      expect(
        inside / mine.length,
        `${name}: ${inside} of ${mine.length} markers inside its own box`,
      ).toBeGreaterThan(0.9);
    }

    expect(checked).toBeGreaterThan(20);
  });

  it("does not carry real-world addresses or coordinates", () => {
    // The source pairs each landmark with a real Florida building — a street
    // address and a latitude. Plotting that next to a fictional map invites
    // the reader to treat the two as the same place, so the build drops it.
    //
    // Scanned over the text fields only. Running it across the whole
    // serialisation matches the coordinates instead: 0.86609 contains the
    // five digits of a US ZIP, which is how the first draft of this failed.
    //
    // And only patterns that cannot be in-game text. Leonida has its own
    // avenues and boulevards, so a word like "Blvd" proves nothing —
    // "Catalan Blvd" is a district in Vice City, and it failed an earlier
    // draft of this test.
    const prose = points
      .flatMap((p) => [p.name, p.district, p.region])
      .filter((v): v is string => typeof v === "string")
      .join("\n");

    for (const pattern of [
      /\b\d{5}(-\d{4})?\b/, // US ZIP
      /\bFlorida\b|\bMiami\b|\bFL\s+\d/, // the state it is modelled on
      /\b\d+\s+(North|South|East|West|N|S|E|W)?\s*\d*(st|nd|rd|th)?\s*(Street|St|Avenue|Ave|Road|Rd|Drive|Dr)\b/, // a street number
    ]) {
      expect(prose, String(pattern)).not.toMatch(pattern);
    }

    // The real guarantee is the shape: nine known keys, none of them an
    // address or a latitude, so a field cannot arrive without this failing.
    for (const p of points) {
      expect(Object.keys(p).sort()).toEqual([
        "categories",
        "district",
        "id",
        "name",
        "region",
        "status",
        "types",
        "x",
        "y",
      ]);
    }
  });

  it("surfaces doubt rather than dropping it", () => {
    const doubted = points.filter((p) => p.status.length > 0);
    // If this ever reaches zero, the status tags stopped being parsed and the
    // map is presenting demolished buildings as destinations.
    expect(doubted.length).toBeGreaterThan(300);

    const kinds = new Set(doubted.flatMap((p) => p.status));
    expect(kinds).toContain("unconfirmed");
  });

  it("precomputes the tallies the filter panel reads", () => {
    const fromPoints = new Map<string, number>();
    for (const p of points) {
      for (const c of p.categories) {
        fromPoints.set(c, (fromPoints.get(c) ?? 0) + 1);
      }
    }

    const published = landmarks.categories as Record<string, number>;
    expect(Object.keys(published).length).toBe(fromPoints.size);
    for (const [key, count] of fromPoints) {
      expect(published[key], `category ${key}`).toBe(count);
    }
  });

  /*
   * The homepage reads lib/landmark-summary.json and the map page fetches
   * the dataset itself. That is the fix for the two pages disagreeing, and
   * it only holds while the summary is actually a summary of this file.
   */
  it("keeps the summary the homepage reads in step with the dataset", () => {
    expect(summary.points).toBe(points.length);
    expect(summary.named).toBe(points.filter((p) => p.name).length);
    expect(summary.doubted).toBe(
      points.filter((p) => p.status.length > 0).length,
    );
    expect(summary.categories).toBe(
      Object.keys(landmarks.categories as Record<string, number>).length,
    );
    expect(summary.types).toBe(
      Object.keys(landmarks.types as Record<string, number>).length,
    );
  });

  it("credits the source, because the licence requires it", () => {
    expect(landmarks.attribution).toMatch(/CC BY 4\.0/);
    expect(landmarks.attribution).toMatch(/gtadb\.org/);
    expect(landmarks.licence).toMatch(/creativecommons\.org/);
  });
});
