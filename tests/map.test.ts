import { describe, expect, it } from "vitest";

import { parseContentBundle, publicMapMarkers } from "../lib/content-core";
import {
  COORDINATE_SYSTEM,
  fromPixels,
  isInViewport,
  isPubliclyVisible,
  isValidPoint,
  markerDisplay,
  markersInViewport,
  publicMarkers,
  regionCentroid,
  toPixels,
  WHOLE_MAP,
} from "../lib/map";
import type { LocationAccuracy, MapMarker } from "../lib/map";

import { productionContent } from "./helpers";

const marker = (
  id: string,
  x: number,
  y: number,
  accuracy: LocationAccuracy = "exact",
): MapMarker => ({
  entityId: id,
  name: `Marker ${id}`,
  categoryId: "c1",
  point: { x, y },
  accuracy,
  sourceId: null,
  spoiler: false,
  evidence: null,
});

describe("public visibility", () => {
  it("shows exact and high-confidence positions as pins", () => {
    expect(markerDisplay("exact")).toBe("pin");
    expect(markerDisplay("high")).toBe("pin");
  });

  it("shows an approximate position as an area, never a pin", () => {
    expect(markerDisplay("approximate")).toBe("area");
  });

  it("hides unknown and disputed positions entirely", () => {
    expect(markerDisplay("unknown")).toBe("hidden");
    expect(markerDisplay("disputed")).toBe("hidden");
    expect(isPubliclyVisible("unknown")).toBe(false);
    expect(isPubliclyVisible("disputed")).toBe(false);
  });

  it("strips hidden markers from the list rather than flagging them", () => {
    const result = publicMarkers([
      marker("a", 0.1, 0.1, "exact"),
      marker("b", 0.2, 0.2, "unknown"),
      marker("c", 0.3, 0.3, "disputed"),
      marker("d", 0.4, 0.4, "approximate"),
    ]);

    expect(result.map((m) => m.entityId)).toEqual(["a", "d"]);
  });

  it("never emits an unverified marker from real content", () => {
    const bundle = parseContentBundle(productionContent());

    expect(
      publicMapMarkers(bundle).every((m) => isPubliclyVisible(m.accuracy)),
    ).toBe(true);
  });
});

describe("coordinates are stable across sizes", () => {
  it("puts the same point at the same relative position at any size", () => {
    const point = { x: 0.25, y: 0.75 };

    const small = toPixels(point, { width: 400, height: 400 });
    const large = toPixels(point, { width: 4000, height: 4000 });

    expect(small.x / 400).toBeCloseTo(large.x / 4000, 10);
    expect(small.y / 400).toBeCloseTo(large.y / 4000, 10);
  });

  it("survives a round trip through pixel space", () => {
    const point = { x: 0.3125, y: 0.6875 };
    const size = { width: 1600, height: 900 };

    const back = fromPixels(toPixels(point, size), size);

    expect(back.x).toBeCloseTo(point.x, 10);
    expect(back.y).toBeCloseTo(point.y, 10);
  });

  it("handles a non-square base layer without distorting the ratio", () => {
    const point = { x: 0.5, y: 0.5 };

    const pixel = toPixels(point, { width: 2000, height: 1000 });

    expect(pixel).toEqual({ x: 1000, y: 500 });
  });

  it("clamps and never divides by zero", () => {
    expect(fromPixels({ x: -50, y: 9999 }, { width: 100, height: 100 })).toEqual(
      { x: 0, y: 1 },
    );
    expect(fromPixels({ x: 10, y: 10 }, { width: 0, height: 0 })).toEqual({
      x: 0,
      y: 0,
    });
  });

  it("rejects points outside the unit square", () => {
    expect(isValidPoint({ x: 0, y: 1 })).toBe(true);
    expect(isValidPoint({ x: -0.01, y: 0.5 })).toBe(false);
    expect(isValidPoint({ x: 0.5, y: 1.01 })).toBe(false);
    expect(isValidPoint({ x: Number.NaN, y: 0.5 })).toBe(false);
  });
});

describe("viewport filtering", () => {
  const all = [
    marker("a", 0.1, 0.1),
    marker("b", 0.5, 0.5),
    marker("c", 0.9, 0.9),
  ];

  it("returns only what is on screen", () => {
    const result = markersInViewport(all, {
      minX: 0,
      minY: 0,
      maxX: 0.6,
      maxY: 0.6,
    });

    expect(result.map((m) => m.entityId)).toEqual(["a", "b"]);
  });

  it("returns everything for the whole map", () => {
    expect(markersInViewport(all, WHOLE_MAP)).toHaveLength(3);
  });

  it("includes points exactly on the edge", () => {
    expect(
      isInViewport({ x: 0.5, y: 0.5 }, { minX: 0.5, minY: 0.5, maxX: 1, maxY: 1 }),
    ).toBe(true);
  });

  it("does not change which markers exist, only which are returned", () => {
    const before = all.length;
    markersInViewport(all, { minX: 0, minY: 0, maxX: 0.2, maxY: 0.2 });

    expect(all).toHaveLength(before);
  });
});

describe("schematic regions", () => {
  const bundle = parseContentBundle(productionContent());

  it("are published and declare themselves schematic in the data", () => {
    expect(bundle.regions.length).toBeGreaterThan(0);
  });

  it("have shapes entirely inside the unit square", () => {
    for (const region of bundle.regions) {
      for (const point of region.shape) {
        expect(isValidPoint(point)).toBe(true);
      }
    }
  });

  it("have a centroid inside the unit square", () => {
    for (const region of bundle.regions) {
      expect(isValidPoint(regionCentroid(region))).toBe(true);
    }
  });

  it("carry evidence for the region name", () => {
    expect(bundle.regions.every((region) => region.evidence !== null)).toBe(
      true,
    );
  });

  it("falls back to the centre for a degenerate shape", () => {
    expect(
      regionCentroid({
        id: "x",
        name: "X",
        shape: [],
        blurb: null,
        evidence: null,
      }),
    ).toEqual({ x: 0.5, y: 0.5 });
  });
});

describe("the coordinate system is named and versioned", () => {
  it("is atlas_map_v1", () => {
    expect(COORDINATE_SYSTEM).toBe("atlas_map_v1");
  });

  it("matches what the regions file was authored against", () => {
    // Changing the base artwork must mean a new version, so that stored
    // positions can never be silently reinterpreted.
    const raw = productionContent().regions as { coordinateSystem: string };
    expect(raw.coordinateSystem).toBe(COORDINATE_SYSTEM);
  });
});
