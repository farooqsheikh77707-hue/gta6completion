import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { indexableEntries, sectionById } from "@/lib/sitemap-entries";
import {
  relatedStandouts,
  siblingVehicles,
  standoutHref,
  standoutsOf,
  vehicleHref,
  vehicleIsIndexable,
} from "@/lib/vehicles";
import type { VehiclesData } from "@/lib/types";

/**
 * The 558 individual vehicle pages, and the rule that keeps 130 of them out
 * of search.
 *
 * The threshold is the point of these tests. A page saying "no spawn
 * published" for the 130th time is a thin page, and publishing 130 of them
 * would have them compete with each other and drag the useful ones down. The
 * page still exists — somebody who lands on one deserves a real answer — it
 * just is not offered to Google until it has something to offer.
 */

const vehicles = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), "content", "vehicles.json"), "utf8"),
) as VehiclesData;

describe("which vehicle pages are offered to search", () => {
  it("indexes a vehicle with a reported spawn", () => {
    const withSpawn = vehicles.base.filter(
      (vehicle) => vehicle.whereFound !== null,
    );
    expect(withSpawn.length).toBeGreaterThan(0);

    for (const vehicle of withSpawn) {
      expect(vehicleIsIndexable(vehicles, vehicle).indexable, vehicle.slug).toBe(
        true,
      );
    }
  });

  it("indexes a vehicle that standouts are built on", () => {
    const withStandouts = vehicles.base.filter(
      (vehicle) =>
        vehicle.whereFound === null &&
        standoutsOf(vehicles, vehicle.slug).length > 0,
    );
    expect(withStandouts.length).toBeGreaterThan(0);

    for (const vehicle of withStandouts) {
      expect(vehicleIsIndexable(vehicles, vehicle).indexable, vehicle.slug).toBe(
        true,
      );
    }
  });

  it("holds back a vehicle with nothing to say", () => {
    const thin = vehicles.base.filter(
      (vehicle) =>
        vehicle.whereFound === null &&
        standoutsOf(vehicles, vehicle.slug).length === 0,
    );

    // If this ever reaches zero, every page is indexable and the threshold
    // has quietly stopped doing anything.
    expect(thin.length).toBeGreaterThan(0);

    for (const vehicle of thin) {
      const decision = vehicleIsIndexable(vehicles, vehicle);
      expect(decision.indexable, vehicle.slug).toBe(false);
      expect(decision.reason).toContain("no spawn");
    }
  });

  it("splits the 277 the way the data says", () => {
    const indexable = vehicles.base.filter(
      (vehicle) => vehicleIsIndexable(vehicles, vehicle).indexable,
    );

    expect(indexable).toHaveLength(147);
    expect(vehicles.base.length - indexable.length).toBe(130);
  });
});

describe("the sitemap", () => {
  const section = sectionById("vehicles");
  const paths = indexableEntries(section).map((entry) => entry.path);

  it("offers every standout, because each has a place and a source", () => {
    for (const entry of vehicles.standout) {
      expect(paths, entry.slug).toContain(standoutHref(entry));
    }
  });

  it("offers exactly the vehicles that passed the threshold", () => {
    for (const vehicle of vehicles.base) {
      const expected = vehicleIsIndexable(vehicles, vehicle).indexable;
      expect(paths.includes(vehicleHref(vehicle)), vehicle.slug).toBe(expected);
    }
  });

  it("lists the hub and every tab", () => {
    expect(paths).toContain("/vehicles");
    expect(paths).toContain("/vehicles/standout");
    for (const entry of vehicles.classes) {
      expect(paths).toContain(`/vehicles/${entry.slug}`);
    }
  });
});

describe("page addresses", () => {
  it("nests a vehicle under its own tab", () => {
    for (const vehicle of vehicles.base) {
      expect(vehicleHref(vehicle)).toBe(
        `/vehicles/${vehicle.tab}/${vehicle.slug}`,
      );
    }
  });

  it("never collides a vehicle page with a tab page", () => {
    // /vehicles/cars is a tab; a vehicle slugged "cars" sitting at the same
    // depth would shadow it. They are a level deeper, so this checks the
    // assumption holds rather than trusting it.
    const tabs = new Set(vehicles.classes.map((entry) => entry.slug));
    const all = [
      ...vehicles.base.map(vehicleHref),
      ...vehicles.standout.map(standoutHref),
    ];

    for (const href of all) {
      expect(href.split("/")).toHaveLength(4);
      expect(tabs.has(href.split("/")[3])).toBe(false);
    }
  });

  it("gives every page a unique address", () => {
    const all = [
      ...vehicles.base.map(vehicleHref),
      ...vehicles.standout.map(standoutHref),
    ];
    expect(new Set(all).size).toBe(all.length);
    expect(all).toHaveLength(558);
  });
});

describe("internal links", () => {
  it("links a standout to others nearby, never to itself", () => {
    for (const entry of vehicles.standout.slice(0, 40)) {
      const related = relatedStandouts(vehicles, entry);
      expect(related.map((other) => other.slug)).not.toContain(entry.slug);
      expect(related.length).toBeLessThanOrEqual(6);
    }
  });

  it("leaves no standout page without somewhere to go next", () => {
    // A reward car has no area — "solve the Snapmatic puzzles" is not a
    // place — so the area-only version of this left those pages as dead
    // ends with nothing to click but the breadcrumb.
    for (const entry of vehicles.standout) {
      expect(
        relatedStandouts(vehicles, entry).length,
        entry.slug,
      ).toBeGreaterThan(0);
    }
  });

  it("links a vehicle to others of its own kind, never to itself", () => {
    for (const vehicle of vehicles.base.slice(0, 40)) {
      const siblings = siblingVehicles(vehicles, vehicle);
      expect(siblings.map((other) => other.slug)).not.toContain(vehicle.slug);

      for (const sibling of siblings) {
        expect(sibling.tab).toBe(vehicle.tab);
        expect(sibling.gameClass).toBe(vehicle.gameClass);
      }
    }
  });

  it("leaves no standout page without a way back", () => {
    // Every standout links to its base model or, where that is unsettled, to
    // the standout index. Both are covered by the page; this guards the data
    // half of it.
    for (const entry of vehicles.standout) {
      if (entry.baseSlug === null) continue;
      const base = vehicles.base.find((each) => each.slug === entry.baseSlug);
      expect(base, entry.slug).toBeDefined();
    }
  });
});
