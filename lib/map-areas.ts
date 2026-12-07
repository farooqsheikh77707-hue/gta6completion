import districtData from "./landmark-districts.json";
import boxData from "./region-boxes.json";
import { PATHS } from "./paths";

/**
 * Turning a reported place name into a link that opens the map there.
 *
 * The standout vehicles carry an area — "Ambrosia", "Stockyard", "North
 * Kelly County" — written by the guides that reported them. The map knows
 * about regions and has a rectangle for 28 of them. These two vocabularies
 * were never designed to meet, so this file is the join, and it is
 * deliberately conservative: a name either resolves by a rule you can read
 * here, or it gets no link at all.
 *
 * What it will not do is guess. "Mount Kalaga" is a real place in the world
 * and nothing in our data says which region it is in, so a standout parked
 * there gets no map link rather than one pointing at a plausible rectangle.
 * A link that opens the map on the wrong half of Leonida costs somebody a
 * drive, which is the same reason we publish no invented spawns.
 */

type Box = { landmarks: number; x1: number; x2: number; y1: number; y2: number };

const BOXES = boxData.regions as Record<string, Box>;
const DISTRICTS = districtData.districts as Record<string, Record<string, number>>;

/**
 * "North Kelly County" is Kelly County with a compass word in front.
 *
 * A lexical rule, not a claim about the world: the region name is present in
 * the string, so stripping the qualifier reaches a name the map already has.
 * Nothing here invents a relationship that the words do not already state.
 */
const COMPASS = /^(North|South|East|West|Upper|Lower)\s+(.+)$/;

export type MapArea = {
  /** The name as the vehicle data gives it. */
  area: string;
  /** The region whose rectangle the map would frame, or null. */
  region: string | null;
  /** Which rule resolved it, so a reader of the tests can see the reach. */
  how: "exact" | "district" | "compass" | null;
  /** Landmarks inside that region, for link text that is not a bare arrow. */
  landmarks: number | null;
  /** Why it did not resolve. Null when it did. */
  unresolved: string | null;
};

function hit(area: string, region: string, how: MapArea["how"]): MapArea {
  return {
    area,
    region,
    how,
    landmarks: BOXES[region]?.landmarks ?? null,
    unresolved: null,
  };
}

function miss(area: string, why: string): MapArea {
  return { area, region: null, how: null, landmarks: null, unresolved: why };
}

export function resolveMapArea(area: string | null): MapArea | null {
  if (area === null) return null;

  const name = area.trim();
  if (name === "") return null;

  // 1. The map already has a rectangle under this exact name.
  if (BOXES[name]) return hit(name, name, "exact");

  /*
   * 2. It is a district, and every landmark in it sits in one region the map
   *    has a rectangle for. Read off the points rather than asserted here.
   *
   *    Where the points disagree — Washington Beach is filed under both Vice
   *    Beach and Vice City — no link is offered. Picking the larger share
   *    would be this file deciding a question the source data leaves open,
   *    and the two rectangles are different parts of the city.
   */
  const inRegions = DISTRICTS[name];
  if (inRegions) {
    const boxed = Object.keys(inRegions).filter((region) => BOXES[region]);

    if (boxed.length === 1) return hit(name, boxed[0], "district");
    if (boxed.length > 1) {
      return miss(
        name,
        `the landmark data files this district under ${boxed.length} regions (${boxed.join(", ")}), so there is no one place to open`,
      );
    }
  }

  // 3. A compass word in front of a region the map knows.
  const compass = COMPASS.exec(name);
  if (compass && BOXES[compass[2]]) {
    return hit(name, compass[2], "compass");
  }

  return miss(name, "no region on the map matches this name");
}

/** Where a resolved area opens. */
export function mapAreaHref(region: string): string {
  return `${PATHS.map}?area=${encodeURIComponent(region)}`;
}

/** Every region the map can be asked to frame. */
export function boxedRegions(): string[] {
  return Object.keys(BOXES).sort((a, b) => a.localeCompare(b));
}

/** The rectangle for a region, for the map to fit its view to. */
export function regionBox(region: string): Box | undefined {
  return BOXES[region];
}

/**
 * Matches a `?area=` value to a region, case and spacing forgiven.
 *
 * The map takes this from a query string, so it is matched loosely on the
 * way in and never used for anything but choosing one of 28 known
 * rectangles. Anything else returns null and the map opens as normal.
 */
export function matchBoxedRegion(raw: string | null): string | null {
  if (raw === null) return null;

  const wanted = raw.trim().toLowerCase();
  if (wanted === "") return null;

  return (
    Object.keys(BOXES).find((region) => region.toLowerCase() === wanted) ?? null
  );
}
