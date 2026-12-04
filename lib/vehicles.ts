import { compareAgreement } from "./agreement";
import type {
  BaseVehicle,
  SourceAgreement,
  StandoutVehicle,
  VehiclesData,
} from "./types";

/**
 * Everything derived from the vehicle data, kept out of the components so it
 * can be tested without a browser.
 *
 * Same rule as lib/cards.ts: nothing here invents a figure. The counts are
 * counts, a vehicle with no published spawn stays without one, and where a
 * judgement would be needed the inputs are handed to the reader instead.
 *
 * The one thing worth stating up front, because it is the question this
 * dataset exists to answer: 215 of the 277 base models have no reported
 * location. That is not a gap to be filled in later with something
 * plausible — most of them are ordinary traffic cars that spawn everywhere,
 * and "drives around Vice City" is not a location.
 */

export type VehicleTotals = {
  base: number;
  standout: number;
  /** Base models with a spawn somebody has published. */
  located: number;
  /** Base models with no published spawn, which is most of them. */
  unlocated: number;
  /** Standouts whose base model the guides could not agree on. */
  unlinkedStandouts: number;
  guides: number;
};

export function vehicleTotals(data: VehiclesData): VehicleTotals {
  return {
    base: data.base.length,
    standout: data.standout.length,
    located: data.base.filter((vehicle) => vehicle.whereFound !== null).length,
    unlocated: data.base.filter((vehicle) => vehicle.whereFound === null).length,
    unlinkedStandouts: data.standout.filter(
      (entry) => entry.baseSlug === null,
    ).length,
    guides: data.guides.length,
  };
}

/* -------------------------------------------------------------------------- */
/* Slicing                                                                    */
/* -------------------------------------------------------------------------- */

export function vehiclesInClass(
  data: VehiclesData,
  classSlug: string,
): BaseVehicle[] {
  return data.base.filter((vehicle) => vehicle.tab === classSlug);
}

export function standoutsInClass(
  data: VehiclesData,
  classSlug: string,
): StandoutVehicle[] {
  return data.standout.filter((entry) => entry.tab === classSlug);
}

export function findVehicle(
  data: VehiclesData,
  slug: string,
): BaseVehicle | undefined {
  return data.base.find((vehicle) => vehicle.slug === slug);
}

/** The one-offs built on a given base model. */
export function standoutsOf(
  data: VehiclesData,
  baseSlug: string,
): StandoutVehicle[] {
  return data.standout.filter((entry) => entry.baseSlug === baseSlug);
}

/* -------------------------------------------------------------------------- */
/* Grouping                                                                   */
/* -------------------------------------------------------------------------- */

export type NamedGroup<T> = { name: string; entries: T[] };

/**
 * Maker, then model, then year — the order a reader looking one up expects.
 *
 * Sorting on the display name files "'20 Declasse Impaler" under an
 * apostrophe and separates it from the '80 Impaler. The build script writes
 * the file in this order and this keeps any re-grouping in step with it.
 */
export function compareVehicles(a: BaseVehicle, b: BaseVehicle): number {
  return (
    (a.manufacturer ?? "").localeCompare(b.manufacturer ?? "") ||
    a.model.localeCompare(b.model) ||
    (a.modelYear ?? "").localeCompare(b.modelYear ?? "")
  );
}

/**
 * Vehicles grouped by the finer class the game uses inside a tab — Coupes,
 * Muscle Cars, Supercars. Groups are ordered largest first, then by name, so
 * a page reads as a list rather than as whatever order the CSV happened to be
 * in.
 */
export function byGameClass(vehicles: readonly BaseVehicle[]): NamedGroup<BaseVehicle>[] {
  const groups = new Map<string, BaseVehicle[]>();

  for (const vehicle of vehicles) {
    const list = groups.get(vehicle.gameClass) ?? [];
    list.push(vehicle);
    groups.set(vehicle.gameClass, list);
  }

  return [...groups.entries()]
    .map(([name, entries]) => ({
      name,
      entries: entries.slice().sort(compareVehicles),
    }))
    .sort(
      (a, b) =>
        b.entries.length - a.entries.length || a.name.localeCompare(b.name),
    );
}

/** The bucket for standouts no guide places in a named area. */
export const NO_AREA = "No fixed area reported";

/**
 * Standouts grouped by the area they are found in, biggest first — except
 * the ones nobody places, which go last however many there are.
 *
 * Sorting purely by size put "No fixed area reported" at the top, because at
 * 35 entries it is the largest group. Somebody browsing by area is deciding
 * where to drive, so the heading that cannot help them should not be the
 * first thing they read. They are still listed, because "we do not know
 * where" is an answer and dropping them would hide 35 vehicles.
 */
export function byArea(
  entries: readonly StandoutVehicle[],
): NamedGroup<StandoutVehicle>[] {
  const groups = new Map<string, StandoutVehicle[]>();

  for (const entry of entries) {
    const key = entry.area ?? NO_AREA;
    const list = groups.get(key) ?? [];
    list.push(entry);
    groups.set(key, list);
  }

  return [...groups.entries()]
    .map(([name, group]) => ({
      name,
      entries: group.slice().sort((a, b) => a.name.localeCompare(b.name)),
    }))
    .sort((a, b) => {
      if (a.name === NO_AREA) return 1;
      if (b.name === NO_AREA) return -1;
      return b.entries.length - a.entries.length || a.name.localeCompare(b.name);
    });
}

/* -------------------------------------------------------------------------- */
/* Lists worth filtering by                                                   */
/* -------------------------------------------------------------------------- */

export type RequestList = {
  name: string;
  total: number;
  /** How many of those only one guide puts on the list. */
  soleSource: number;
};

/**
 * The in-game request lists — Randy's Wish List, Moses's requests — as
 * something a reader can filter by.
 *
 * `soleSource` is carried separately rather than folded in, because the
 * difference between "every guide agrees these 13 are on Randy's list" and
 * "one guide also mentions these 9" is exactly the sort of thing that gets
 * flattened into a single confident number elsewhere.
 */
export function requestLists(data: VehiclesData): RequestList[] {
  const groups = new Map<string, { total: number; soleSource: number }>();

  for (const vehicle of data.base) {
    if (vehicle.request === null) continue;
    const entry = groups.get(vehicle.request) ?? { total: 0, soleSource: 0 };
    entry.total += 1;
    if (vehicle.requestSoleSource) entry.soleSource += 1;
    groups.set(vehicle.request, entry);
  }

  return [...groups.entries()]
    .map(([name, counts]) => ({ name, ...counts }))
    .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
}

/**
 * Editions other than the base game, so somebody on a standard copy can see
 * what they cannot get.
 */
export function editions(data: VehiclesData): { name: string; total: number }[] {
  const groups = new Map<string, number>();

  for (const vehicle of data.base) {
    if (vehicle.availability === "Base game") continue;
    groups.set(vehicle.availability, (groups.get(vehicle.availability) ?? 0) + 1);
  }
  for (const entry of data.standout) {
    if (entry.availability === "World" || entry.availability === "World (no fixed area)") {
      continue;
    }
    groups.set(entry.availability, (groups.get(entry.availability) ?? 0) + 1);
  }

  return [...groups.entries()]
    .map(([name, total]) => ({ name, total }))
    .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
}

/* -------------------------------------------------------------------------- */
/* Doubt                                                                      */
/* -------------------------------------------------------------------------- */

/** Standouts whose guides contradict each other, worst first. */
export function disputedStandouts(data: VehiclesData): StandoutVehicle[] {
  return data.standout
    .filter((entry) => entry.locationAgreement === "conflict")
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Base models only one guide names, which is where a spelling error hides. */
export function singleSourcedNames(data: VehiclesData): BaseVehicle[] {
  return data.base
    .filter((vehicle) => vehicle.nameAgreement === "one")
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** How a class's names and locations are attested, for the page header. */
export type ClassEvidence = {
  vehicles: number;
  located: number;
  nameAgreement: Record<SourceAgreement, number>;
};

export function classEvidence(vehicles: readonly BaseVehicle[]): ClassEvidence {
  const nameAgreement: Record<SourceAgreement, number> = {
    "three-plus": 0,
    two: 0,
    one: 0,
    conflict: 0,
  };

  for (const vehicle of vehicles) nameAgreement[vehicle.nameAgreement] += 1;

  return {
    vehicles: vehicles.length,
    located: vehicles.filter((vehicle) => vehicle.whereFound !== null).length,
    nameAgreement,
  };
}

/** Least-attested first, for a "what needs checking" list. */
export function byDoubt(vehicles: readonly BaseVehicle[]): BaseVehicle[] {
  return vehicles
    .slice()
    .sort(
      (a, b) =>
        compareAgreement(a.nameAgreement, b.nameAgreement) ||
        a.name.localeCompare(b.name),
    );
}
