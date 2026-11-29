import { describe, expect, it } from "vitest";

import { parseContentBundle } from "../lib/content-core";
import locations from "../lib/mission-locations.json";
import landmarks from "../public/data/landmarks.json";
import { productionContent } from "./helpers";

/**
 * Guards on the mission locator manifest.
 *
 * The manifest claims "this mission's walkthrough names this place, and the
 * place is here". Two halves, and both can rot independently: a walkthrough
 * gets reworded and stops naming the place, or the landmark dataset is
 * rebuilt and the coordinates move.
 *
 * The quote check is the one that matters. Every entry records the words in
 * our own walkthrough that justify it, and this asserts those words are
 * really in the step it points at. Without that, a locator pin is just an
 * assertion about the game, which is the thing we are not allowed to invent.
 */

type Place = {
  kind: "point" | "area";
  name: string | null;
  x: number;
  y: number;
  step: number;
  quote: string;
  landmarkId?: string;
};

const MISSIONS = locations.missions as Record<
  string,
  { note: string | null; places: Place[] }
>;
const REJECTED = locations.rejected as Record<string, string>;

const byId = new Map(
  (landmarks.points as { id: string; x: number; y: number }[]).map((p) => [p.id, p]),
);

type Mission = {
  id: string;
  name: string;
  walkthrough?: { steps: { heading?: string | null; text: string }[] } | null;
};

const bundle = parseContentBundle(productionContent());
const missions = new Map<string, Mission>(
  bundle.missions
    .flatMap((chapter) => chapter.items)
    .map((mission) => [mission.id, mission as unknown as Mission]),
);

describe("mission locator manifest", () => {
  it("names missions that exist", () => {
    for (const id of Object.keys(MISSIONS)) {
      expect(missions.has(id), `${id} is not a known item`).toBe(true);
    }
  });

  it("points at steps the mission actually has", () => {
    for (const [id, entry] of Object.entries(MISSIONS)) {
      const steps = missions.get(id)?.walkthrough?.steps ?? [];
      for (const place of entry.places) {
        expect(place.step, `${id}: step ${place.step} of ${steps.length}`).toBeGreaterThanOrEqual(1);
        expect(place.step, `${id}: step ${place.step} of ${steps.length}`).toBeLessThanOrEqual(
          steps.length,
        );
      }
    }
  });

  it("quotes words that are really in that step", () => {
    for (const [id, entry] of Object.entries(MISSIONS)) {
      const steps = missions.get(id)?.walkthrough?.steps ?? [];
      for (const place of entry.places) {
        const step = steps[place.step - 1];
        const haystack = `${step?.heading ?? ""} ${step?.text ?? ""}`.toLowerCase();
        expect(
          haystack.includes(place.quote.toLowerCase()),
          `${id} step ${place.step} does not contain "${place.quote}"`,
        ).toBe(true);
      }
    }
  });

  it("keeps point coordinates in step with the landmark dataset", () => {
    for (const [id, entry] of Object.entries(MISSIONS)) {
      for (const place of entry.places) {
        if (place.kind !== "point") continue;
        expect(place.landmarkId, `${id}: a point with no landmarkId`).toBeTruthy();
        const point = byId.get(place.landmarkId as string);
        expect(point, `${id}: ${place.landmarkId} is not in the dataset`).toBeTruthy();
        expect(place.x, `${id}: ${place.landmarkId} x drifted`).toBe(point?.x);
        expect(place.y, `${id}: ${place.landmarkId} y drifted`).toBe(point?.y);
      }
    }
  });

  it("keeps every marker on the map", () => {
    for (const [id, entry] of Object.entries(MISSIONS)) {
      for (const place of entry.places) {
        expect(place.x, `${id}: ${place.name} x`).toBeGreaterThanOrEqual(0);
        expect(place.x, `${id}: ${place.name} x`).toBeLessThanOrEqual(1);
        expect(place.y, `${id}: ${place.name} y`).toBeGreaterThanOrEqual(0);
        expect(place.y, `${id}: ${place.name} y`).toBeLessThanOrEqual(1);
      }
    }
  });

  it("does not both reject and use a mission", () => {
    for (const id of Object.keys(REJECTED)) {
      expect(
        MISSIONS[id],
        `${id} is recorded as rejected but also has places`,
      ).toBeUndefined();
      expect(missions.has(id), `${id} is not a known item`).toBe(true);
    }
  });

  it("credits the source, because the licence requires it", () => {
    expect(locations.attribution).toMatch(/CC BY 4\.0/);
    expect(locations.licence).toMatch(/creativecommons\.org/);
  });
});
