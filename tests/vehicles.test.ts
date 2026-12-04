import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { agreementLabel } from "@/lib/agreement";
import { collectContentIssues, parseContentBundle } from "@/lib/content-core";
import {
  byArea,
  byGameClass,
  classEvidence,
  disputedStandouts,
  editions,
  NO_AREA,
  requestLists,
  singleSourcedNames,
  standoutsOf,
  vehicleTotals,
  vehiclesInClass,
} from "@/lib/vehicles";
import type { VehiclesData } from "@/lib/types";

import { productionContent } from "./helpers";

/**
 * The 558 vehicles, and the promises the pages make about them.
 *
 * The important one is the last group. 215 of the 277 base models have no
 * published spawn, and the single most likely way this dataset could go wrong
 * is somebody filling those in with something plausible. A test that asserts
 * the gaps are still gaps is the cheapest guard against that.
 */

const root = process.cwd();

const vehicles = JSON.parse(
  fs.readFileSync(path.join(root, "content", "vehicles.json"), "utf8"),
) as VehiclesData;

const catalogue = JSON.parse(
  fs.readFileSync(path.join(root, "content", "catalogue.json"), "utf8"),
) as {
  categories: {
    id: string;
    total: number | null;
    breakdown?: { name: string; total: number | null; role?: string | null }[];
  }[];
};

const bundle = parseContentBundle(productionContent());

describe("vehicle data shape", () => {
  it("holds 277 base models and 281 standouts", () => {
    expect(vehicles.base).toHaveLength(277);
    expect(vehicles.standout).toHaveLength(281);
  });

  it("agrees with the class totals the catalogue publishes", () => {
    const breakdown = catalogue.categories.find(
      (category) => category.id === "vehicles",
    )?.breakdown;

    const classes = (breakdown ?? []).filter((part) => part.role === "class");
    expect(classes.length).toBeGreaterThan(0);

    for (const part of classes) {
      const entry = vehicles.classes.find((each) => each.name === part.name);
      expect(entry, `no vehicle class for "${part.name}"`).toBeDefined();
      expect(entry?.total, `class "${part.name}"`).toBe(part.total);
    }

    // And nothing extra: a sixth tab would mean the two files disagree about
    // what the Progress menu looks like.
    expect(vehicles.classes).toHaveLength(classes.length);
  });

  it("gives every vehicle a unique slug", () => {
    const base = vehicles.base.map((vehicle) => vehicle.slug);
    expect(new Set(base).size).toBe(base.length);

    const standout = vehicles.standout.map((entry) => entry.slug);
    expect(new Set(standout).size).toBe(standout.length);
  });

  it("credits only guides it also lists", () => {
    const known = new Set(vehicles.guides.map((guide) => guide.id));

    for (const vehicle of vehicles.base) {
      for (const id of [...vehicle.nameGuides, ...vehicle.whereGuides]) {
        expect(known.has(id), `${vehicle.slug} cites "${id}"`).toBe(true);
      }
    }
    for (const entry of vehicles.standout) {
      for (const id of [...entry.guides, ...entry.locationGuides]) {
        expect(known.has(id), `${entry.slug} cites "${id}"`).toBe(true);
      }
    }
  });

  it("points every standout at a base model that exists", () => {
    const slugs = new Set(vehicles.base.map((vehicle) => vehicle.slug));

    for (const entry of vehicles.standout) {
      if (entry.baseSlug === null) continue;
      expect(slugs.has(entry.baseSlug), `${entry.slug}`).toBe(true);
    }
  });

  it("records when it was generated", () => {
    expect(vehicles.builtAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(vehicles.builtAt).not.toBe("1970-01-01");
  });
});

describe("what the data is allowed to claim", () => {
  it("never describes a vehicle as confirmed", () => {
    for (const agreement of ["three-plus", "two", "one", "conflict"] as const) {
      expect(agreementLabel(agreement).toLowerCase()).not.toContain("confirm");
    }
  });

  it("leaves most spawns empty rather than guessing", () => {
    const totals = vehicleTotals(vehicles);

    // If this ever drops sharply without the CSVs changing, something has
    // started inventing locations.
    expect(totals.unlocated).toBe(215);
    expect(totals.located).toBe(62);
    expect(totals.located + totals.unlocated).toBe(totals.base);
  });

  it("never reports a location without a guide behind it", () => {
    for (const vehicle of vehicles.base) {
      if (vehicle.whereFound === null) continue;
      expect(vehicle.whereGuides.length, vehicle.slug).toBeGreaterThan(0);
      expect(vehicle.whereAgreement, vehicle.slug).not.toBeNull();
    }

    for (const entry of vehicles.standout) {
      if (entry.location === null) continue;
      expect(entry.locationGuides.length, entry.slug).toBeGreaterThan(0);
      expect(entry.locationAgreement, entry.slug).not.toBeNull();
    }
  });

  it("never invents an agreement level where there is no location", () => {
    for (const vehicle of vehicles.base) {
      if (vehicle.whereFound !== null) continue;
      expect(vehicle.whereAgreement, vehicle.slug).toBeNull();
      expect(vehicle.whereGuides, vehicle.slug).toEqual([]);
    }
  });

  it("keeps the single-sourced names visible", () => {
    // The notes name ten vehicles only one guide lists; the page offers a
    // filter for exactly them, so the count should not silently drift.
    expect(singleSourcedNames(vehicles)).toHaveLength(10);
  });
});

describe("derived slices", () => {
  it("splits a tab into classes that add back up", () => {
    for (const entry of vehicles.classes) {
      const inClass = vehiclesInClass(vehicles, entry.slug);
      expect(inClass).toHaveLength(entry.total);

      const groups = byGameClass(inClass);
      const summed = groups.reduce(
        (total, group) => total + group.entries.length,
        0,
      );
      // The class page prints "Adds up to <total>" under these.
      expect(summed).toBe(entry.total);
    }
  });

  it("puts every standout in exactly one area group", () => {
    const groups = byArea(vehicles.standout);
    const summed = groups.reduce(
      (total, group) => total + group.entries.length,
      0,
    );
    expect(summed).toBe(vehicles.standout.length);
  });

  it("leaves the unplaced standouts until last", () => {
    // That bucket is the largest, so sorting purely by size put the one
    // heading that cannot help a reader choose where to drive at the top.
    const groups = byArea(vehicles.standout);
    const index = groups.findIndex((group) => group.name === NO_AREA);

    expect(index).toBe(groups.length - 1);
    expect(groups[index].entries.length).toBeGreaterThan(
      groups[0].entries.length,
    );
  });

  it("keeps a request list's single-sourced entries countable", () => {
    const randy = requestLists(vehicles).find((list) =>
      list.name.startsWith("Randy"),
    );

    expect(randy).toBeDefined();
    // 13 every guide agrees on, plus 9 one guide also mentions.
    expect(randy?.total).toBe(22);
    expect(randy?.soleSource).toBe(9);

    // The qualifier must not survive into the list name, or the filter
    // splits Randy's list in two.
    for (const list of requestLists(vehicles)) {
      expect(list.name).not.toContain("(1 guide)");
    }
  });

  it("lists only editions you cannot get in the base game", () => {
    for (const pack of editions(vehicles)) {
      expect(pack.name).not.toBe("Base game");
      expect(pack.name).not.toBe("World");
      expect(pack.total).toBeGreaterThan(0);
    }
  });

  it("links a standout back to its base model", () => {
    const linked = vehicles.standout.find((entry) => entry.baseSlug !== null);
    expect(linked).toBeDefined();

    if (linked?.baseSlug) {
      const siblings = standoutsOf(vehicles, linked.baseSlug);
      expect(siblings.map((entry) => entry.slug)).toContain(linked.slug);
    }
  });

  it("counts a class's evidence from its own vehicles", () => {
    for (const entry of vehicles.classes) {
      const evidence = classEvidence(vehiclesInClass(vehicles, entry.slug));
      const summed =
        evidence.nameAgreement["three-plus"] +
        evidence.nameAgreement.two +
        evidence.nameAgreement.one +
        evidence.nameAgreement.conflict;

      expect(summed).toBe(entry.total);
      expect(evidence.located).toBeLessThanOrEqual(entry.total);
    }
  });

  it("surfaces the one disputed standout", () => {
    const disputed = disputedStandouts(vehicles);
    expect(disputed).toHaveLength(1);
    // A conflict with no explanation tells a reader to distrust it without
    // telling them what else to try.
    expect(disputed[0].note).not.toBeNull();
  });
});

describe("the build gate", () => {
  it("passes on the content as it stands", () => {
    expect(collectContentIssues(bundle)).toEqual([]);
  });

  it("catches a class count that stops matching the catalogue", () => {
    const broken = structuredClone(bundle);
    broken.vehicles.classes[0].total += 1;

    const issues = collectContentIssues(broken);
    expect(issues.some((issue) => issue.includes("vehicle class"))).toBe(true);
  });

  it("catches a standout pointing at a vehicle that does not exist", () => {
    const broken = structuredClone(bundle);
    const entry = broken.vehicles.standout.find((each) => each.baseSlug !== null);
    if (entry) entry.baseSlug = "not-a-real-vehicle";

    const issues = collectContentIssues(broken);
    expect(issues.some((issue) => issue.includes("unknown base model"))).toBe(
      true,
    );
  });

  it("catches a location that lost its source", () => {
    const broken = structuredClone(bundle);
    const vehicle = broken.vehicles.base.find(
      (each) => each.whereFound !== null,
    );
    if (vehicle) vehicle.whereGuides = [];

    const issues = collectContentIssues(broken);
    expect(
      issues.some((issue) => issue.includes("no guide behind it")),
    ).toBe(true);
  });
});
