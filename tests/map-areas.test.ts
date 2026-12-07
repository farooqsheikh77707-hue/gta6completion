import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import {
  boxedRegions,
  mapAreaHref,
  matchBoxedRegion,
  regionBox,
  resolveMapArea,
} from "@/lib/map-areas";
import { PATHS } from "@/lib/paths";
import type { VehiclesData } from "@/lib/types";

/**
 * Turning a standout's reported area into a map link.
 *
 * The point of these tests is the refusal, not the reach. Two vocabularies
 * meet here — the areas guides write down, and the regions the map has
 * rectangles for — and the tempting fix for every gap is a hand-written
 * alias table that nobody can check. So the rules are few and lexical, and
 * the tests pin both what resolves and what deliberately does not.
 */

const vehicles = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), "content", "vehicles.json"), "utf8"),
) as VehiclesData;

const areas = [
  ...new Set(vehicles.standout.map((entry) => entry.area).filter(Boolean)),
] as string[];

describe("resolving an area to a region on the map", () => {
  it("takes a region the map already has, as it is", () => {
    const resolved = resolveMapArea("Ambrosia");
    expect(resolved?.region).toBe("Ambrosia");
    expect(resolved?.how).toBe("exact");
  });

  it("follows a district up to its region, using the landmark data", () => {
    // Stockyard is not a region, but every landmark in it is filed under
    // Vice City, so the map knows where to go. That relationship is read off
    // the points, not asserted here.
    const resolved = resolveMapArea("Stockyard");
    expect(resolved?.region).toBe("Vice City");
    expect(resolved?.how).toBe("district");
  });

  it("strips a compass word to reach a region", () => {
    for (const [area, region] of [
      ["North Kelly County", "Kelly County"],
      ["South Kelly County", "Kelly County"],
      ["North Mariana County", "Mariana County"],
      ["North Leonard County", "Leonard County"],
    ] as const) {
      const resolved = resolveMapArea(area);
      expect(resolved?.region, area).toBe(region);
      expect(resolved?.how, area).toBe("compass");
    }
  });

  it("refuses a district the data files under two regions", () => {
    // Washington Beach has points under both Vice Beach and Vice City.
    // Picking the bigger share would be this code settling a question the
    // source leaves open, and the two rectangles are different places.
    const resolved = resolveMapArea("Washington Beach");

    expect(resolved?.region).toBeNull();
    expect(resolved?.unresolved).toContain("2 regions");
  });

  it("refuses a name nothing matches, rather than finding something near", () => {
    for (const area of ["Mount Kalaga", "Thrillbilly Mud Club", "Frogswater"]) {
      const resolved = resolveMapArea(area);
      expect(resolved?.region, area).toBeNull();
      expect(resolved?.unresolved, area).toBeTruthy();
    }
  });

  it("treats nothing as nothing", () => {
    expect(resolveMapArea(null)).toBeNull();
    expect(resolveMapArea("")).toBeNull();
    expect(resolveMapArea("   ")).toBeNull();
  });

  it("only ever answers with a region the map can draw", () => {
    const drawable = new Set(boxedRegions());

    for (const area of areas) {
      const resolved = resolveMapArea(area);
      if (resolved?.region) {
        expect(drawable.has(resolved.region), `${area} -> ${resolved.region}`).toBe(
          true,
        );
        expect(regionBox(resolved.region)).toBeDefined();
      }
    }
  });
});

describe("how far it reaches", () => {
  /*
   * A figure, so that a change to the rules shows up as a number rather than
   * as a vague sense that more or fewer links appeared. If a future rule
   * raises this, that is good and the number should be updated deliberately.
   */
  it("links the areas it can and leaves the rest alone", () => {
    const resolved = areas.filter((area) => resolveMapArea(area)?.region);
    expect(resolved).toHaveLength(30);
    expect(areas.length - resolved.length).toBe(28);
  });

  it("covers 158 of the 281 one-offs", () => {
    const linked = vehicles.standout.filter(
      (entry) => resolveMapArea(entry.area)?.region,
    );

    expect(linked).toHaveLength(158);

    // Of the 123 without a link, 35 carry no area at all — a gap in the
    // source data rather than a failure of these rules. The other 88 name a
    // place the map has no rectangle for.
    expect(
      vehicles.standout.filter((entry) => entry.area === null),
    ).toHaveLength(35);
    expect(
      vehicles.standout.filter(
        (entry) => entry.area !== null && !resolveMapArea(entry.area)?.region,
      ),
    ).toHaveLength(88);
  });
});

describe("the link itself", () => {
  /*
   * Built from PATHS.map rather than spelled out, because the route was
   * spelled out here when it was renamed from /map to /mapa and all three of
   * these failed at once. Two of them were the honest kind of failure -- the
   * expectation was simply the old path -- but the third was not: the
   * round-trip stripped a prefix that no longer matched, so every region came
   * out as the whole URL and `matchBoxedRegion` returned null for all of
   * them. A test that builds the prefix cannot drift out of step with it.
   */
  it("points at the map with the region named", () => {
    expect(mapAreaHref("Ambrosia")).toBe(`${PATHS.map}?area=Ambrosia`);
  });

  it("escapes a region with a space in it", () => {
    expect(mapAreaHref("Vice City")).toBe(`${PATHS.map}?area=Vice%20City`);
  });

  it("round-trips through the parameter the map reads", () => {
    for (const region of boxedRegions()) {
      const param = decodeURIComponent(
        mapAreaHref(region).replace(`${PATHS.map}?area=`, ""),
      );
      expect(matchBoxedRegion(param), region).toBe(region);
    }
  });
});

describe("the map's own parameter", () => {
  it("forgives case and spacing, because it comes from a URL", () => {
    expect(matchBoxedRegion("vice city")).toBe("Vice City");
    expect(matchBoxedRegion("  AMBROSIA  ")).toBe("Ambrosia");
  });

  it("ignores anything that is not a region it can draw", () => {
    for (const raw of [null, "", "   ", "Liberty City", "../../etc", "<script>"]) {
      expect(matchBoxedRegion(raw), String(raw)).toBeNull();
    }
  });
});
