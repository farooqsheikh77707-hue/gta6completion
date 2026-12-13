import { compareAgreement } from "./agreement";
import { ui } from "./ui";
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
export const NO_AREA = ui.vehicles.noFixedArea;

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
/* Individual pages                                                           */
/* -------------------------------------------------------------------------- */

export function vehicleHref(vehicle: BaseVehicle): string {
  return `/vehiculos/${vehicle.tab}/${vehicle.slug}`;
}

export function standoutHref(entry: StandoutVehicle): string {
  return `/coches-raros/${entry.slug}`;
}

/**
 * Whether a vehicle's own page has earned being indexed.
 *
 * A page carrying a name, a maker and "no spawn published" is a thin page,
 * and 215 of the 277 would be exactly that. Published, they would be 215
 * near-identical pages competing with each other and dragging the rest down.
 *
 * So the page exists for every vehicle — somebody who lands on one should
 * find a real answer, including the answer "nobody has written down where
 * this spawns" — but it is only offered to search once it has something
 * search would be glad to find: a spawn, or the one-offs built on it.
 *
 * Same threshold the card spec set for its 480: a per-item page is indexed
 * when it is filled in, not when it is created.
 *
 * Tightened after the December audit. A base model used to qualify on the
 * standouts built on it alone, which put 85 pages into search whose headline
 * answer — where this model spawns — was "no reported location". The
 * standouts already have their own indexed pages, so the base page added
 * nothing search could not find there. Now only a reported spawn qualifies;
 * the page still exists and still links the standouts, it just waits for a
 * spawn before it is offered to search.
 */
export function vehicleIsIndexable(
  _data: VehiclesData,
  vehicle: BaseVehicle,
): { indexable: boolean; reason: string } {
  if (vehicle.whereFound !== null) {
    return { indexable: true, reason: "has a reported spawn" };
  }

  return {
    indexable: false,
    reason: "no spawn published",
  };
}

/**
 * Whether a standout's own page has earned being indexed.
 *
 * A standout is one fixed car in one fixed place, so the page is worth
 * finding when it says where that place is AND that place is more than one
 * guide's word. 267 of the 281 rest on a single guide, and for nearly all of
 * those the whole page is a name, an area and a two- or three-word location
 * ("Car wash", "Barn"): hundreds of near-identical stubs, which is the shape
 * of thin content that drags a whole site down in search. Cross-checking is
 * what this site sells, so the indexed pages are the ones where two guides
 * agree on the spot. The rest stay published, linked from /coches-raros and
 * noindex, and come back into the index as soon as a second source confirms
 * them: the rule reads the data, so there is nothing to flip by hand.
 */
export function standoutIsIndexable(entry: StandoutVehicle): {
  indexable: boolean;
  reason: string;
} {
  if (!entry.location?.trim()) {
    return { indexable: false, reason: "no reported location" };
  }
  if (entry.locationAgreement !== "two") {
    return { indexable: false, reason: "location rests on one guide" };
  }

  return { indexable: true, reason: "two guides agree on the location" };
}

/**
 * Standouts worth linking from one standout's page: the others parked in the
 * same area, then the others built on the same base model, then the others of
 * the same kind.
 *
 * Internal links between 281 otherwise isolated pages, and genuinely useful —
 * somebody reading about a one-off in Port Gellhorn is already there.
 *
 * The third rung exists because not every standout has an area: a reward car
 * is "solve the Snapmatic puzzles", which is not a place. Without it those
 * pages were dead ends with nothing to click but the breadcrumb.
 */
export function relatedStandouts(
  data: VehiclesData,
  entry: StandoutVehicle,
  limit = 6,
): StandoutVehicle[] {
  const picked: StandoutVehicle[] = [];
  const seen = new Set([entry.slug]);

  const take = (candidates: StandoutVehicle[]) => {
    for (const other of ring(candidates, entry.slug)) {
      if (picked.length >= limit) return;
      if (seen.has(other.slug)) continue;
      seen.add(other.slug);
      picked.push(other);
    }
  };

  if (entry.area !== null) {
    take(data.standout.filter((other) => other.area === entry.area));
  }

  if (entry.baseSlug !== null) {
    take(data.standout.filter((other) => other.baseSlug === entry.baseSlug));
  }

  if (entry.gameClass !== null) {
    take(data.standout.filter((other) => other.gameClass === entry.gameClass));
  }

  if (entry.manufacturer !== null) {
    take(
      data.standout.filter(
        (other) => other.manufacturer === entry.manufacturer,
      ),
    );
  }

  // Three of the 281 have no area, no base model and no class, so every rung
  // above comes back empty for them. Same tab is a weak link, but a weak link
  // beats a page you can only leave backwards.
  take(data.standout.filter((other) => other.tab === entry.tab));

  /*
   * One slot, held back so that no page can be starved of inbound links.
   *
   * Making each rung a ring fixed most of this but not all of it, and the
   * reason is worth writing down: the rungs are tried in order and stop at
   * `limit`. An entry with no area is only reachable from the weakest rung —
   * same tab — but every entry that *has* an area fills all six slots before
   * it ever gets there. So seven of the 281 were still reachable only from
   * the listing, and a ring per group could not reach them.
   *
   * A ring over the whole catalogue can. Every entry has exactly one global
   * predecessor, and that predecessor always spends this slot on it, so
   * coverage is guaranteed by construction rather than by how the data
   * happens to be shaped. It costs the sixth-most-relevant link.
   */
  const successor = ring(data.standout, entry.slug)[0];
  if (successor !== undefined && !seen.has(successor.slug)) {
    picked.splice(limit - 1, 1, successor);
  }

  return picked.slice(0, limit);
}

/**
 * A group reordered to start just after `slug`, wrapping around.
 *
 * This exists because of what an audit of the 774 built pages turned up:
 * eight standout pages and a long tail of vehicle pages had exactly one
 * inbound internal link — their own listing — while the related-vehicle
 * blocks on 281 other pages pointed, over and over, at the same handful.
 *
 * The cause was `take` reading each candidate group from the top. Everything
 * in an area group picks the first six of that area, so entries one to six
 * collect 30-odd inbound links each and entries seven onward collect none.
 * The links existed; they were just all pointing at the same place.
 *
 * Starting after the current entry makes each group a ring: entry *i* links
 * to *i+1* and onward, so every entry is some other entry's first pick and
 * nothing in a group of two or more is left with only its listing. It costs
 * one `findIndex`, and it changes which six a page shows — not how many.
 */
function ring<T extends { slug: string }>(
  candidates: readonly T[],
  slug: string,
): T[] {
  const at = candidates.findIndex((candidate) => candidate.slug === slug);
  if (at < 0) return [...candidates];
  return [...candidates.slice(at + 1), ...candidates.slice(0, at)];
}

/**
 * The other vehicles in the same fine class, for cross-linking.
 *
 * Sorted and then taken as a ring rather than from the top, for the same
 * reason as `relatedStandouts`: `.slice(0, limit)` on a sorted list means a
 * class of thirty vehicles links to the same eight from all thirty pages, and
 * the twenty-two after them are reachable only from the class listing. The
 * sort still decides the order a reader sees; it no longer decides which
 * vehicles are linkable at all.
 */
export function siblingVehicles(
  data: VehiclesData,
  vehicle: BaseVehicle,
  limit = 8,
): BaseVehicle[] {
  const classmates = data.base
    .filter(
      (other) =>
        other.tab === vehicle.tab && other.gameClass === vehicle.gameClass,
    )
    .sort(compareVehicles);

  return ring(classmates, vehicle.slug).slice(0, limit);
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
