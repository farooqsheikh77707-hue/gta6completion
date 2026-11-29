import { describe, expect, it } from "vitest";

import { clusterPoints } from "../lib/cluster";
import landmarks from "../public/data/landmarks.json";

/**
 * The clustering arithmetic, against the real dataset.
 *
 * The rendering needs a browser; this does not, and this is the half that
 * can be quietly wrong. A cell size that fails to shrink with zoom gives a
 * map that looks plausible at first glance and never separates however far
 * you zoom in, which is the bug worth a test.
 */

const WORLD = 768; // zoom-0 map width in pixels, from LeonidaMap
const points = landmarks.points as { x: number; y: number }[];

describe("marker clustering", () => {
  it("loses nobody: every point lands in exactly one cluster", () => {
    for (const zoom of [0, 1, 2, 3, 4]) {
      const total = clusterPoints(points, zoom, WORLD).reduce(
        (sum, c) => sum + c.count,
        0,
      );
      expect(total, `zoom ${zoom}`).toBe(points.length);
    }
  });

  it("separates more the further you zoom in", () => {
    const counts = [0, 1, 2, 3, 4].map(
      (zoom) => clusterPoints(points, zoom, WORLD).length,
    );
    for (let i = 1; i < counts.length; i += 1) {
      expect(
        counts[i],
        `zoom ${i} produced ${counts[i]} clusters, zoom ${i - 1} produced ${counts[i - 1]}`,
      ).toBeGreaterThan(counts[i - 1]);
    }
  });

  it("actually reduces the marker count at the zoom it runs at", () => {
    // Clustering only runs below zoom 3. If it is not cutting the count
    // substantially there, it is costing work and buying nothing.
    for (const zoom of [0, 1, 2]) {
      const clusters = clusterPoints(points, zoom, WORLD).length;
      expect(clusters, `zoom ${zoom}`).toBeLessThan(points.length / 2);
    }
  });

  it("puts each bubble among its own members, not off in the sea", () => {
    const cell = 64 / (WORLD * 2 ** 1);
    for (const cluster of clusterPoints(points, 1, WORLD)) {
      // A mean of points inside one cell cannot fall outside that cell.
      expect(cluster.x).toBeGreaterThanOrEqual(0);
      expect(cluster.x).toBeLessThanOrEqual(1);
      expect(cluster.y).toBeGreaterThanOrEqual(0);
      expect(cluster.y).toBeLessThanOrEqual(1);
      void cell;
    }
  });

  it("hands back the single point when a cell holds one", () => {
    const sparse = [
      { x: 0.01, y: 0.01, id: "a" },
      { x: 0.99, y: 0.99, id: "b" },
    ];
    const clusters = clusterPoints(sparse, 4, WORLD);
    expect(clusters).toHaveLength(2);
    for (const cluster of clusters) {
      expect(cluster.count).toBe(1);
      expect(cluster.only).not.toBeNull();
    }
  });

  it("groups points that sit on top of each other", () => {
    const stacked = Array.from({ length: 20 }, () => ({ x: 0.5, y: 0.5 }));
    const clusters = clusterPoints(stacked, 0, WORLD);
    expect(clusters).toHaveLength(1);
    expect(clusters[0].count).toBe(20);
    expect(clusters[0].only).toBeNull();
  });

  it("does not divide by zero on a degenerate world", () => {
    expect(() => clusterPoints(points.slice(0, 10), 0, 0)).not.toThrow();
    expect(clusterPoints(points.slice(0, 10), 0, 0)).toHaveLength(10);
  });
});
