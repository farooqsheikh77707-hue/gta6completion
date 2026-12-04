import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { CARD_STORAGE_KEY } from "@/lib/card-progress";
import { CURRENT_KEY } from "@/lib/progress-store";
import { ITEM_REGISTRY } from "@/lib/item-registry";
import { requirementSlug } from "@/lib/requirements";
import {
  VEHICLE_REQUIREMENT_ID,
  VEHICLE_STORAGE_KEY,
  VEHICLE_STORAGE_VERSION,
  countScanned,
  emptyVehicleProgress,
  isScanned,
  orphanedVehicleKeys,
  parseVehicleProgress,
  scanSummary,
  serialiseVehicleProgress,
  setManyVehicles,
  toggleVehicle,
  vehicleKey,
} from "@/lib/vehicle-progress";
import type { VehiclesData } from "@/lib/types";

/**
 * Vehicle ticks, and the separation that keeps them away from the tracker.
 *
 * The first block is the important one. These ticks live under their own key
 * precisely so that 558 vehicles cannot end up inside the progress record,
 * where they would change every export and push 558 ids through the
 * share-link registry — which would silently invalidate every share link
 * anybody has already made. A future change that pointed both at the same key
 * would be invisible until somebody's link broke.
 */

const vehicles = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), "content", "vehicles.json"), "utf8"),
) as VehiclesData;

const baseKeys = vehicles.base.map((vehicle) =>
  vehicleKey("base", vehicle.slug),
);
const standoutKeys = vehicles.standout.map((entry) =>
  vehicleKey("standout", entry.slug),
);

describe("storage separation", () => {
  it("does not share a key with the 100% tracker or the cards", () => {
    expect(VEHICLE_STORAGE_KEY).not.toBe(CURRENT_KEY);
    expect(VEHICLE_STORAGE_KEY).not.toBe(CARD_STORAGE_KEY);
  });

  it("keeps all 558 vehicles out of the share-link registry", () => {
    // The registry's positions are bit indices in the share link, so an entry
    // added here would move every id after it.
    const registry = new Set<string>(ITEM_REGISTRY);
    for (const key of [...baseKeys, ...standoutKeys]) {
      expect(registry.has(key)).toBe(false);
    }
  });

  it("leaves the single vehicle requirement in the registry untouched", () => {
    // The checklist is a detail view of this one requirement, not a
    // replacement for it. It must still be there, in the same place.
    expect(ITEM_REGISTRY).toContain(VEHICLE_REQUIREMENT_ID);
  });
});

describe("keys", () => {
  it("gives every vehicle a distinct key", () => {
    const all = [...baseKeys, ...standoutKeys];
    expect(new Set(all).size).toBe(all.length);
    expect(all).toHaveLength(558);
  });

  it("keeps a base model apart from a one-off of the same name", () => {
    expect(vehicleKey("base", "cheetah")).not.toBe(
      vehicleKey("standout", "cheetah"),
    );
  });

  it("is keyed on the slug, not the Progress tab", () => {
    // A vehicle refiled from Service to Watercraft in a data revision must
    // not lose its tick, so the tab is deliberately absent from the key.
    const vehicle = vehicles.base[0];
    expect(vehicleKey("base", vehicle.slug)).not.toContain(vehicle.tab);
  });
});

describe("parsing stored ticks", () => {
  it("treats nothing stored as nothing scanned", () => {
    expect(parseVehicleProgress(null).scanned).toEqual([]);
    expect(parseVehicleProgress("").scanned).toEqual([]);
  });

  it("survives anything in storage", () => {
    for (const raw of [
      "not json",
      "null",
      "[]",
      "42",
      '{"version":99,"scanned":["base/x"]}',
      '{"version":1}',
      '{"version":1,"scanned":"base/x"}',
      '{"version":1,"scanned":[1,2,3]}',
    ]) {
      expect(parseVehicleProgress(raw).scanned, raw).toEqual([]);
    }
  });

  it("drops duplicates on read, so nobody is told they passed 200 early", () => {
    const parsed = parseVehicleProgress(
      '{"version":1,"scanned":["base/a","base/a","base/b"]}',
    );
    expect(parsed.scanned).toEqual(["base/a", "base/b"]);
  });

  it("round-trips", () => {
    const progress = setManyVehicles(
      emptyVehicleProgress(),
      ["base/a", "standout/b"],
      true,
    );
    expect(parseVehicleProgress(serialiseVehicleProgress(progress))).toEqual(
      progress,
    );
  });
});

describe("ticking", () => {
  it("toggles one vehicle both ways", () => {
    const on = toggleVehicle(emptyVehicleProgress(), "base/a");
    expect(isScanned(on, "base/a")).toBe(true);

    const off = toggleVehicle(on, "base/a");
    expect(isScanned(off, "base/a")).toBe(false);
  });

  it("ticks and clears a whole list without disturbing the rest", () => {
    const start = setManyVehicles(
      emptyVehicleProgress(),
      ["base/a", "base/b", "standout/c"],
      true,
    );

    const cleared = setManyVehicles(start, ["base/a", "base/b"], false);
    expect(cleared.scanned).toEqual(["standout/c"]);
  });

  it("does not double-count a vehicle already ticked", () => {
    const once = setManyVehicles(emptyVehicleProgress(), ["base/a"], true);
    const twice = setManyVehicles(once, ["base/a", "base/b"], true);
    expect(twice.scanned).toEqual(["base/a", "base/b"]);
  });

  it("counts only the keys it was asked about", () => {
    const progress = setManyVehicles(
      emptyVehicleProgress(),
      ["base/a", "standout/c"],
      true,
    );
    expect(countScanned(progress, ["base/a", "base/b"])).toBe(1);
  });

  it("reports ticks that no longer match a vehicle", () => {
    const progress = setManyVehicles(
      emptyVehicleProgress(),
      ["base/a", "base/renamed"],
      true,
    );
    expect(orphanedVehicleKeys(progress, ["base/a"])).toEqual(["base/renamed"]);
  });

  it("does not call a standout an orphan when given every key", () => {
    // The panel compares against base + standout together. Passing one page's
    // worth would make every vehicle on the other page look lost.
    const progress = setManyVehicles(
      emptyVehicleProgress(),
      [baseKeys[0], standoutKeys[0]],
      true,
    );
    expect(
      orphanedVehicleKeys(progress, [...baseKeys, ...standoutKeys]),
    ).toEqual([]);
  });
});

describe("progress toward the requirement", () => {
  const scan = (n: number) =>
    setManyVehicles(emptyVehicleProgress(), baseKeys.slice(0, n), true);

  it("measures against the 200 needed, not the 277 that exist", () => {
    const summary = scanSummary(scan(143), baseKeys, 200);

    expect(summary.scanned).toBe(143);
    expect(summary.total).toBe(277);
    expect(summary.required).toBe(200);
    expect(summary.remaining).toBe(57);
    expect(summary.spare).toBe(77);
    expect(summary.met).toBe(false);
    // 143/200, not 143/277 — the difference between "72%" and "52%" is the
    // whole reason this panel exists.
    expect(summary.percent).toBe(72);
  });

  it("counts nothing as nothing", () => {
    const summary = scanSummary(emptyVehicleProgress(), baseKeys, 200);
    expect(summary.scanned).toBe(0);
    expect(summary.remaining).toBe(200);
    expect(summary.percent).toBe(0);
    expect(summary.met).toBe(false);
  });

  it("says the requirement is met at exactly 200", () => {
    const summary = scanSummary(scan(200), baseKeys, 200);
    expect(summary.met).toBe(true);
    expect(summary.remaining).toBe(0);
    expect(summary.percent).toBe(100);
  });

  it("never goes past 100% or below zero to go", () => {
    const summary = scanSummary(scan(277), baseKeys, 200);
    expect(summary.percent).toBe(100);
    expect(summary.remaining).toBe(0);
    expect(summary.scanned).toBe(277);
  });

  it("ignores standout ticks entirely", () => {
    // Standouts do not count toward 100%, so finding all 281 must leave the
    // requirement at zero.
    const progress = setManyVehicles(
      emptyVehicleProgress(),
      standoutKeys,
      true,
    );
    expect(scanSummary(progress, baseKeys, 200).scanned).toBe(0);
  });

  it("does not report a negative spare if the data ever shrank", () => {
    const summary = scanSummary(
      emptyVehicleProgress(),
      baseKeys.slice(0, 50),
      200,
    );
    expect(summary.spare).toBe(0);
  });
});

describe("the target comes from the requirement", () => {
  it("matches the 200 of 277 the 100% page states", () => {
    // The hub reads `required` off this requirement rather than hardcoding
    // it, and falls back to 200 only if it has vanished. This is the test
    // that keeps the fallback unreachable.
    const file = JSON.parse(
      fs.readFileSync(
        path.join(process.cwd(), "content", "requirements.json"),
        "utf8",
      ),
    ) as {
      groups: {
        requirements: {
          id: string;
          required: number;
          totalAvailable?: number;
        }[];
      }[];
    };

    const requirement = file.groups
      .flatMap((group) => group.requirements)
      .find((entry) => entry.id === VEHICLE_REQUIREMENT_ID);

    expect(requirement, VEHICLE_REQUIREMENT_ID).toBeDefined();
    expect(requirement?.required).toBe(200);
    // The checklist has one box per base model, so the requirement's own
    // total and the vehicle data must agree or the panel would say "143 of
    // 277" under a requirement that thinks there are fewer.
    expect(requirement?.totalAvailable).toBe(vehicles.base.length);
  });

  it("builds a slug that findRequirement can look up", () => {
    expect(requirementSlug(VEHICLE_REQUIREMENT_ID)).toBe(
      "base-vehicles-scanned",
    );
  });
});

describe("the stored shape", () => {
  it("is version 1", () => {
    expect(VEHICLE_STORAGE_VERSION).toBe(1);
    expect(emptyVehicleProgress().version).toBe(1);
  });
});
