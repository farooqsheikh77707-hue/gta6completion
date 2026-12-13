import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { indexableEntries, sectionById } from "@/lib/sitemap-entries";
import {
  relatedStandouts,
  siblingVehicles,
  standoutHref,
  standoutIsIndexable,
  standoutsOf,
  vehicleHref,
  vehicleIsIndexable,
} from "@/lib/vehicles";
import type { VehiclesData } from "@/lib/types";

/**
 * The 558 individual vehicle pages, and the rule that keeps 215 of them out
 * of search.
 *
 * The threshold is the point of these tests. A page saying "no spawn
 * published" for the 215th time is a thin page, and publishing 215 of them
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

  it("holds back a vehicle that only has standouts built on it", () => {
    // The standouts have their own indexed pages. A base page whose own
    // answer is "no reported spawn" adds nothing search cannot find there.
    const withStandouts = vehicles.base.filter(
      (vehicle) =>
        vehicle.whereFound === null &&
        standoutsOf(vehicles, vehicle.slug).length > 0,
    );
    expect(withStandouts.length).toBeGreaterThan(0);

    for (const vehicle of withStandouts) {
      expect(vehicleIsIndexable(vehicles, vehicle).indexable, vehicle.slug).toBe(
        false,
      );
    }
  });

  it("holds back a vehicle with nothing to say", () => {
    const thin = vehicles.base.filter(
      (vehicle) =>
        vehicle.whereFound === null,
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

    expect(indexable).toHaveLength(62);
    expect(vehicles.base.length - indexable.length).toBe(215);
  });

  it("indexes only the rare cars whose spot two guides agree on", () => {
    // The other 268 stay published and linked, but noindex: one guide's
    // two-word location is a stub, and 268 stubs are thin content.
    const indexable = vehicles.standout.filter(
      (entry) => standoutIsIndexable(entry).indexable,
    );
    expect(indexable).toHaveLength(13);
    for (const entry of indexable) {
      expect(entry.locationAgreement, entry.slug).toBe("two");
    }
  });
});

describe("the sitemap", () => {
  const section = sectionById("vehicles");
  const paths = indexableEntries(section).map((entry) => entry.path);

  it("offers exactly the standouts that say where they are", () => {
    for (const entry of vehicles.standout) {
      expect(paths.includes(standoutHref(entry)), entry.slug).toBe(
        standoutIsIndexable(entry).indexable,
      );
    }
  });

  it("offers exactly the vehicles that passed the threshold", () => {
    for (const vehicle of vehicles.base) {
      const expected = vehicleIsIndexable(vehicles, vehicle).indexable;
      expect(paths.includes(vehicleHref(vehicle)), vehicle.slug).toBe(expected);
    }
  });

  it("lists the hub and every tab", () => {
    expect(paths).toContain("/vehiculos");
    expect(paths).toContain("/coches-raros");
    for (const entry of vehicles.classes) {
      expect(paths).toContain(`/vehiculos/${entry.slug}`);
    }
  });
});

describe("page addresses", () => {
  it("nests a vehicle under its own tab", () => {
    for (const vehicle of vehicles.base) {
      expect(vehicleHref(vehicle)).toBe(
        `/vehiculos/${vehicle.tab}/${vehicle.slug}`,
      );
    }
  });

  it("never collides a vehicle page with a tab page", () => {
    // /vehiculos/cars is a tab; a vehicle slugged "cars" sitting at the same
    // depth would shadow it. Base vehicles are a level deeper, so this checks
    // the assumption holds rather than trusting it.
    const tabs = new Set(vehicles.classes.map((entry) => entry.slug));

    for (const vehicle of vehicles.base) {
      const parts = vehicleHref(vehicle).split("/");
      expect(parts).toHaveLength(4);
      expect(tabs.has(parts[3])).toBe(false);
    }
  });

  it("keeps the one-offs on their own top-level route", () => {
    // The 281 standouts were /vehicles/standout/:slug, a static route sharing
    // the /vehiculos/[class] segment. Spanish moved them to /coches-raros, one
    // level shallower, which removes the shadowing question rather than
    // answering it: there is no static child of /coches-raros to collide with.
    const tabs = new Set(vehicles.classes.map((entry) => entry.slug));

    for (const standout of vehicles.standout) {
      const href = standoutHref(standout);
      expect(href.startsWith("/coches-raros/")).toBe(true);
      expect(href.split("/")).toHaveLength(3);
      // And it must not have landed back under the vehicle tabs.
      expect(tabs.has(href.split("/")[1])).toBe(false);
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
