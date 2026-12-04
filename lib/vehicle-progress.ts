/**
 * Which vehicles a player has scanned.
 *
 * Like the card ticks, and for the same reason, this is deliberately NOT part
 * of the `Progress` record in lib/progress.ts.
 *
 * The 100% checklist has one box for vehicles: "scan 200 of the 277 base
 * models". That is one id in the share-link registry and one bit in the
 * export. Putting 558 vehicles into the same record would push 558 ids
 * through that registry, change the size of every share link anybody has
 * already made, and make a player's percentage depend on per-vehicle data the
 * requirement does not ask for. So vehicle ticks live under their own key,
 * with their own version number, and the tracker never reads them.
 *
 * What they do instead is answer the question the single box cannot: which
 * 200, and how many more. The ticks are yours, the requirement box is still
 * yours to tick, and this file is the only thing that knows about either.
 *
 * The cost of the separation is real and the UI says so: these ticks are not
 * in the progress export. Wiring them in means changing the export format,
 * which is not a decision to take as a side effect of adding a checklist.
 */

export const VEHICLE_STORAGE_KEY = "gta6-vehicles";

/** Bumped only if the stored shape changes. */
export const VEHICLE_STORAGE_VERSION = 1 as const;

/** The requirement id this checklist is the detail view of. */
export const VEHICLE_REQUIREMENT_ID = "r-base-vehicles-scanned";

export type VehicleKind = "base" | "standout";

export type VehicleProgress = {
  version: typeof VEHICLE_STORAGE_VERSION;
  /** `base/<slug>` or `standout/<slug>` for every vehicle scanned. */
  scanned: string[];
};

export function emptyVehicleProgress(): VehicleProgress {
  return { version: VEHICLE_STORAGE_VERSION, scanned: [] };
}

/**
 * The key a vehicle is stored under.
 *
 * Prefixed by kind rather than by Progress tab, which is the obvious
 * alternative since it would match the URL. A tab is a property of the
 * vehicle and could be corrected in a data revision; the slug is its
 * identity. Keying on the tab would turn "we filed the Dinghy under
 * Watercraft instead of Service" into a player losing a tick. The prefix is
 * still needed because a base model and a one-off may share a slug.
 */
export function vehicleKey(kind: VehicleKind, slug: string): string {
  return `${kind}/${slug}`;
}

/**
 * Reads a stored record, tolerating anything.
 *
 * Returns an empty record rather than throwing on malformed data: a player
 * whose storage got corrupted should see an empty checklist they can re-tick,
 * not a page that will not render. Unknown future versions are also treated
 * as empty, because guessing at a shape we do not know is how data gets lost.
 */
export function parseVehicleProgress(raw: string | null): VehicleProgress {
  if (raw === null || raw === "") return emptyVehicleProgress();

  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) {
      return emptyVehicleProgress();
    }

    const record = parsed as { version?: unknown; scanned?: unknown };
    if (record.version !== VEHICLE_STORAGE_VERSION) {
      return emptyVehicleProgress();
    }
    if (!Array.isArray(record.scanned)) return emptyVehicleProgress();

    const scanned = record.scanned.filter(
      (entry): entry is string => typeof entry === "string" && entry !== "",
    );

    // De-duplicated on read as well as on write, so a hand-edited record or
    // an interrupted save cannot double-count a vehicle — which here would
    // mean telling somebody they have passed 200 when they have not.
    return {
      version: VEHICLE_STORAGE_VERSION,
      scanned: [...new Set(scanned)],
    };
  } catch {
    return emptyVehicleProgress();
  }
}

export function serialiseVehicleProgress(progress: VehicleProgress): string {
  return JSON.stringify(progress);
}

export function isScanned(progress: VehicleProgress, key: string): boolean {
  return progress.scanned.includes(key);
}

export function toggleVehicle(
  progress: VehicleProgress,
  key: string,
): VehicleProgress {
  const scanned = isScanned(progress, key)
    ? progress.scanned.filter((entry) => entry !== key)
    : [...progress.scanned, key];

  return { version: VEHICLE_STORAGE_VERSION, scanned };
}

/** Marks or clears every key at once, for a tick-all button. */
export function setManyVehicles(
  progress: VehicleProgress,
  keys: readonly string[],
  scanned: boolean,
): VehicleProgress {
  if (scanned) {
    return {
      version: VEHICLE_STORAGE_VERSION,
      scanned: [...new Set([...progress.scanned, ...keys])],
    };
  }

  const removing = new Set(keys);
  return {
    version: VEHICLE_STORAGE_VERSION,
    scanned: progress.scanned.filter((entry) => !removing.has(entry)),
  };
}

/** How many of the given keys are ticked. */
export function countScanned(
  progress: VehicleProgress,
  keys: readonly string[],
): number {
  const scanned = new Set(progress.scanned);
  let n = 0;
  for (const key of keys) if (scanned.has(key)) n += 1;
  return n;
}

/**
 * Keys that are stored but do not exist in the current vehicle data.
 *
 * Surfaced rather than silently dropped. A vehicle renamed in a CSV revision
 * would otherwise look like lost progress, and a player deserves to be told
 * "two ticks no longer match any vehicle" instead of quietly losing them.
 *
 * Pass the full set of known keys, not one page's worth, or every vehicle on
 * another page counts as an orphan.
 */
export function orphanedVehicleKeys(
  progress: VehicleProgress,
  known: readonly string[],
): string[] {
  const valid = new Set(known);
  return progress.scanned.filter((entry) => !valid.has(entry));
}

export type ScanSummary = {
  /** Ticked base models that still exist in the data. */
  scanned: number;
  /** Base models in the game: 277. */
  total: number;
  /** What the requirement asks for: 200. */
  required: number;
  /** Still to scan before the requirement is met. Never below zero. */
  remaining: number;
  /** Base models you never have to touch: 77. */
  spare: number;
  met: boolean;
  /** Progress toward the 200, capped at 100. */
  percent: number;
};

/**
 * The arithmetic the whole feature exists for, in one place.
 *
 * Progress is measured against the 200 the requirement asks for, not against
 * the 277 that exist. Showing "143 of 277, 52%" would be telling somebody
 * they are half done when they are 71% of the way to finished, and the gap
 * between those two numbers is the single most useful thing this page knows.
 */
export function scanSummary(
  progress: VehicleProgress,
  baseKeys: readonly string[],
  required: number,
): ScanSummary {
  const total = baseKeys.length;
  const scanned = countScanned(progress, baseKeys);
  // Guarded rather than trusted: a data revision that lowered the total below
  // the requirement would otherwise report a negative spare.
  const spare = Math.max(0, total - required);

  return {
    scanned,
    total,
    required,
    remaining: Math.max(0, required - scanned),
    spare,
    met: scanned >= required,
    percent: required === 0 ? 100 : Math.min(100, Math.round((scanned / required) * 100)),
  };
}
