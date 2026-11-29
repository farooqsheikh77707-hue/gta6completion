import { describe, expect, it } from "vitest";

import { parseContentBundle } from "../lib/content-core";
import photos from "../lib/landmark-photos.json";
import { missionImages } from "../lib/mission-images";
import locations from "../lib/mission-locations.json";
import shapes from "../lib/mission-shapes.json";
import { productionContent } from "./helpers";

/**
 * Every mission page shows something, and shows exactly one thing.
 *
 * This is the guard for the whole visual stack rather than for any one piece
 * of it. Mission pages pick a visual in priority order — manifest image,
 * locator map, shape strip, region photo — and the failure that matters is a
 * page that reaches the end of that chain with nothing. Seventeen pages were
 * in that state, which nobody noticed for a while, because no single
 * component was wrong: each one correctly rendered nothing.
 *
 * The second assertion is the subtler one. A mission with both a manifest
 * image and a locator entry would silently drop the locator, so the two
 * manifests must not overlap — if someone adds a photograph for a mission
 * that has a pin, the pin should be removed deliberately, not shadowed.
 */

const bundle = parseContentBundle(productionContent());
const missions = bundle.missions.flatMap((chapter) => chapter.items);

const LOCATIONS = locations.missions as Record<string, { places: unknown[] }>;
const SHAPES = shapes.missions as Record<
  string,
  { steps: { kind: string }[]; reason: string }
>;
const KINDS = new Set(Object.keys(shapes.kinds as Record<string, string>));

const REGION_PHOTOS = photos.photos as Record<string, unknown>;
const DISTRICTS = (photos.districts ?? {}) as Record<string, string>;

/** Mirrors LandmarkPhoto's lookup, so "has a photo" means what a reader sees. */
function hasRegionPhoto(region: string | null | undefined): boolean {
  if (!region) return false;
  if (REGION_PHOTOS[region]) return true;
  const wanted = region.trim().toLowerCase();
  for (const name of Object.keys(REGION_PHOTOS)) {
    if (name.toLowerCase() === wanted) return true;
  }
  for (const name of Object.keys(REGION_PHOTOS)) {
    const n = name.toLowerCase();
    if (n.length >= 4 && (wanted.startsWith(`${n} `) || wanted.includes(n))) {
      return true;
    }
  }
  for (const [district, parent] of Object.entries(DISTRICTS)) {
    if (district.toLowerCase() === wanted) return Boolean(REGION_PHOTOS[parent]);
  }
  return false;
}

function visualsFor(mission: { id: string; region?: string | null }) {
  return {
    image: missionImages(mission.id).length > 0,
    locator: (LOCATIONS[mission.id]?.places.length ?? 0) > 0,
    shape: Boolean(SHAPES[mission.id]),
    photo: hasRegionPhoto(mission.region),
  };
}

describe("mission page visuals", () => {
  it("leaves no mission page without one", () => {
    const bare = missions
      .filter((mission) => {
        const v = visualsFor(mission);
        return !v.image && !v.locator && !v.shape && !v.photo;
      })
      .map((mission) => `${mission.name} (${mission.id})`);

    expect(bare, `${bare.length} mission page(s) would render no visual`).toEqual([]);
  });

  it("covers all 101 missions", () => {
    expect(missions.length).toBe(101);
  });

  it("does not give one mission two competing manifests", () => {
    for (const mission of missions) {
      const v = visualsFor(mission);
      const claimed = [v.image, v.locator, v.shape].filter(Boolean).length;
      expect(
        claimed,
        `${mission.id} is claimed by more than one manifest, so one is shadowed`,
      ).toBeLessThanOrEqual(1);
    }
  });

  it("only shapes missions that have nothing better to show", () => {
    for (const id of Object.keys(SHAPES)) {
      const mission = missions.find((m) => m.id === id);
      expect(mission, `${id} is not a mission`).toBeTruthy();
      // A strip is the last resort. If a photograph or a pin is available for
      // this mission, that is the better answer and the strip is shadowing it.
      const v = visualsFor(mission as { id: string; region?: string | null });
      expect(
        v.image || v.locator || v.photo,
        `${id} has a photo or a pin, so the strip should not be there`,
      ).toBe(false);
    }
  });

  /*
   * The strip's closing line states why there is no picture, and the two
   * reasons are not interchangeable. "moves" claims something about the
   * mission; "no-photo" admits something about us. Saying the first when the
   * second is true would be covering a gap in our own library with a claim
   * about the game.
   */
  it("says why each strip has no picture, and means it", () => {
    for (const [id, shape] of Object.entries(SHAPES)) {
      expect(["moves", "no-photo"], `${id}: reason "${shape.reason}"`).toContain(
        shape.reason,
      );

      const region = missions.find((m) => m.id === id)?.region ?? null;
      if (region) {
        // It has a named location, so the reason cannot be that it has none.
        expect(
          shape.reason,
          `${id} is set in ${region}, so "moves" would be untrue`,
        ).toBe("no-photo");
      }
    }
  });

  it("gives every shape step a declared kind and the right count", () => {
    for (const [id, shape] of Object.entries(SHAPES)) {
      const steps = missions.find((m) => m.id === id)?.walkthrough?.steps ?? [];
      expect(shape.steps.length, `${id}: shape has ${shape.steps.length}, walkthrough has ${steps.length}`).toBe(
        steps.length,
      );
      for (const step of shape.steps) {
        expect(KINDS.has(step.kind), `${id}: undeclared kind "${step.kind}"`).toBe(true);
      }
    }
  });
});
