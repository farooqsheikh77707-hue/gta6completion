import type { Evidence } from "./types";

/**
 * The atlas coordinate system.
 *
 * Coordinates here are NOT geographic. `x` and `y` run 0–1 across whatever
 * base layer is in use, under a named, versioned transform. Changing the base
 * artwork means a new transform version, never a silent re-interpretation of
 * numbers that already exist — otherwise every stored marker would quietly
 * move.
 */

export const COORDINATE_SYSTEM = "atlas_map_v1";

export type LocationAccuracy =
  | "exact"
  | "high"
  | "approximate"
  | "unknown"
  | "disputed";

export type AtlasPoint = {
  x: number;
  y: number;
};

export type MapMarker = {
  /** The canonical entity this marker is for. Markers never hold their own data. */
  entityId: string;
  name: string;
  categoryId: string;
  point: AtlasPoint;
  accuracy: LocationAccuracy;
  /** Radius as a fraction of the map, for markers shown as an area. */
  radius?: number;
  sourceId: string | null;
  spoiler: boolean;
  evidence: Evidence | null;
};

/** How a marker may be shown to the public. */
export type MarkerDisplay = "pin" | "area" | "hidden";

/**
 * The public visibility rule, in one place.
 *
 * A pin asserts "it is here". We only make that claim when the location is
 * exact or high confidence. Approximate locations are shown as an area, which
 * claims only "somewhere around here". Anything unknown or disputed is not
 * shown at all, because a marker in the wrong place is worse than no marker.
 */
export function markerDisplay(accuracy: LocationAccuracy): MarkerDisplay {
  switch (accuracy) {
    case "exact":
    case "high":
      return "pin";
    case "approximate":
      return "area";
    default:
      return "hidden";
  }
}

export function isPubliclyVisible(accuracy: LocationAccuracy): boolean {
  return markerDisplay(accuracy) !== "hidden";
}

/** Drops everything the public must not see. Applied before markers leave the server. */
export function publicMarkers(
  markers: readonly MapMarker[],
): MapMarker[] {
  return markers.filter((marker) => isPubliclyVisible(marker.accuracy));
}

/* -------------------------------------------------------------------------- */
/* Viewport                                                                   */
/* -------------------------------------------------------------------------- */

export type Viewport = {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
};

export const WHOLE_MAP: Viewport = { minX: 0, minY: 0, maxX: 1, maxY: 1 };

export function isInViewport(point: AtlasPoint, viewport: Viewport): boolean {
  return (
    point.x >= viewport.minX &&
    point.x <= viewport.maxX &&
    point.y >= viewport.minY &&
    point.y <= viewport.maxY
  );
}

/** Only the markers currently on screen, so the payload scales with the view. */
export function markersInViewport(
  markers: readonly MapMarker[],
  viewport: Viewport,
): MapMarker[] {
  return markers.filter((marker) => isInViewport(marker.point, viewport));
}

/* -------------------------------------------------------------------------- */
/* Projection                                                                 */
/* -------------------------------------------------------------------------- */

export type Dimensions = { width: number; height: number };

/**
 * Normalised coordinates to pixels on a base layer of a given size.
 *
 * The same normalised point must land on the same spot at any size, which is
 * what keeps a marker in one place across zoom levels and devices.
 */
export function toPixels(point: AtlasPoint, size: Dimensions): AtlasPoint {
  return { x: point.x * size.width, y: point.y * size.height };
}

export function fromPixels(pixel: AtlasPoint, size: Dimensions): AtlasPoint {
  if (size.width <= 0 || size.height <= 0) return { x: 0, y: 0 };
  return {
    x: clamp01(pixel.x / size.width),
    y: clamp01(pixel.y / size.height),
  };
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

export function isValidPoint(point: AtlasPoint): boolean {
  return (
    Number.isFinite(point.x) &&
    Number.isFinite(point.y) &&
    point.x >= 0 &&
    point.x <= 1 &&
    point.y >= 0 &&
    point.y <= 1
  );
}

/* -------------------------------------------------------------------------- */
/* Regions                                                                    */
/* -------------------------------------------------------------------------- */

export type MapRegion = {
  id: string;
  name: string;
  /**
   * An abstract outline in atlas coordinates. These are OUR OWN schematic
   * shapes: they are not traced from any map and do not describe real
   * geography. They exist so the page has a frame to hang markers on until
   * original base artwork is approved.
   */
  shape: AtlasPoint[];
  blurb: string | null;
  evidence: Evidence | null;
};

export function regionCentroid(region: MapRegion): AtlasPoint {
  if (region.shape.length === 0) return { x: 0.5, y: 0.5 };

  const sum = region.shape.reduce(
    (acc, point) => ({ x: acc.x + point.x, y: acc.y + point.y }),
    { x: 0, y: 0 },
  );

  return {
    x: sum.x / region.shape.length,
    y: sum.y / region.shape.length,
  };
}

/** An SVG points attribute for a region outline at a given size. */
export function regionPoints(region: MapRegion, size: Dimensions): string {
  return region.shape
    .map((point) => {
      const pixel = toPixels(point, size);
      return `${pixel.x.toFixed(2)},${pixel.y.toFixed(2)}`;
    })
    .join(" ");
}
