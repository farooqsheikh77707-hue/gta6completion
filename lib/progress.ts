import { CURRENT_STORAGE_SCHEMA } from "./types";
import type {
  Playthrough,
  Progress,
  ProgressExport,
  ProgressSettings,
} from "./types";

/**
 * Progress lives in one localStorage key as a set of checked ids.
 *
 * Three versions are kept strictly apart:
 *   - storageSchema  : the shape of the saved object (migrated)
 *   - contentVersion : the game data (never touches saved progress)
 *   - item ids       : permanent
 *
 * Unknown ids are always preserved: a content update must never change whether
 * an existing id is checked.
 */

export const STORAGE_KEY = "gta6-progress";
export const BACKUP_KEY = "gta6-progress-backup";
const PROBE_KEY = "gta6-storage-probe";

export const DEFAULT_SETTINGS: ProgressSettings = {
  /** Spoiler-free mode is on by default. */
  spoilers: true,
  hideCompleted: false,
};

export type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export type LoadSource =
  /** An existing record was read and parsed. */
  | "ok"
  /** Nothing was stored yet. */
  | "fresh"
  /** Stored data was unreadable; the raw string was backed up and reset. */
  | "recovered"
  /** Storage could not be read at all (private mode, blocked, no window). */
  | "unavailable";

export type LoadResult = {
  progress: Progress;
  source: LoadSource;
  /** False when saves will not stick — the UI shows a quiet banner. */
  canPersist: boolean;
};

export type SaveResult = { ok: boolean; error?: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/* -------------------------------------------------------------------------- */
/* Stored-record validation                                                   */
/* -------------------------------------------------------------------------- */

const PROGRESS_KEYS = [
  "storageSchema",
  "lastSeenContentVersion",
  "activePlaythroughId",
  "playthroughs",
  "updatedAt",
  "settings",
];

const PLAYTHROUGH_KEYS = [
  "id",
  "name",
  "createdAt",
  "archived",
  "checked",
  "counts",
  "lastCategory",
];

const SETTINGS_KEYS = ["spoilers", "hideCompleted"];

function hasOnlyKeys(value: Record<string, unknown>, allowed: string[]): boolean {
  return Object.keys(value).every((key) => allowed.includes(key));
}

/**
 * Hand-written mirror of `progressSchema` in lib/schema.ts.
 *
 * It exists so that reading saved progress — which happens on every page load
 * — does not pull Zod into the critical-path bundle. The two must stay in
 * lockstep, which tests/progress.test.ts enforces by asserting that this guard
 * and `progressSchema` accept and reject exactly the same inputs.
 */
function isStoredPlaythrough(value: unknown): value is Playthrough {
  if (!isRecord(value)) return false;
  if (!hasOnlyKeys(value, PLAYTHROUGH_KEYS)) return false;

  if (typeof value.id !== "string" || value.id.length === 0) return false;
  if (typeof value.name !== "string" || value.name.length === 0) return false;
  if (typeof value.archived !== "boolean") return false;

  if (typeof value.createdAt !== "string" || value.createdAt.length === 0) {
    return false;
  }
  if (Number.isNaN(Date.parse(value.createdAt))) return false;

  if (value.lastCategory !== null && typeof value.lastCategory !== "string") {
    return false;
  }

  if (!Array.isArray(value.checked)) return false;
  if (!value.checked.every((id) => typeof id === "string" && id.length > 0)) {
    return false;
  }

  if (!isRecord(value.counts)) return false;
  for (const [id, count] of Object.entries(value.counts)) {
    if (id.length === 0) return false;
    if (typeof count !== "number" || !Number.isInteger(count) || count < 0) {
      return false;
    }
  }

  return true;
}

export function isStoredProgress(value: unknown): value is Progress {
  if (!isRecord(value)) return false;
  if (!hasOnlyKeys(value, PROGRESS_KEYS)) return false;

  if (value.storageSchema !== CURRENT_STORAGE_SCHEMA) return false;

  if (
    typeof value.lastSeenContentVersion !== "number" ||
    !Number.isInteger(value.lastSeenContentVersion) ||
    value.lastSeenContentVersion < 0
  ) {
    return false;
  }

  if (typeof value.updatedAt !== "string" || value.updatedAt.length === 0) {
    return false;
  }
  if (Number.isNaN(Date.parse(value.updatedAt))) return false;

  // At least one playthrough, always: the rest of the app reads the active
  // one without null-checking, so an empty list must never be storable.
  if (!Array.isArray(value.playthroughs) || value.playthroughs.length === 0) {
    return false;
  }
  if (!value.playthroughs.every(isStoredPlaythrough)) return false;

  const ids = (value.playthroughs as Playthrough[]).map((entry) => entry.id);
  if (new Set(ids).size !== ids.length) return false;

  // The active id must name one that exists, or progress would read as empty.
  if (
    typeof value.activePlaythroughId !== "string" ||
    !ids.includes(value.activePlaythroughId)
  ) {
    return false;
  }

  const settings = value.settings;
  if (!isRecord(settings)) return false;
  if (!hasOnlyKeys(settings, SETTINGS_KEYS)) return false;
  if (typeof settings.spoilers !== "boolean") return false;
  if (typeof settings.hideCompleted !== "boolean") return false;

  return true;
}

function browserStorage(): StorageLike | null {
  try {
    if (typeof window === "undefined") return null;
    return window.localStorage ?? null;
  } catch {
    // Accessing localStorage itself throws when site data is blocked.
    return null;
  }
}

function resolveStorage(storage?: StorageLike | null): StorageLike | null {
  return storage === undefined ? browserStorage() : storage;
}

/** One cheap write/remove to find out whether saves will stick. */
export function canPersistTo(storage?: StorageLike | null): boolean {
  const store = resolveStorage(storage);
  if (!store) return false;
  try {
    store.setItem(PROBE_KEY, "1");
    store.removeItem(PROBE_KEY);
    return true;
  } catch {
    return false;
  }
}

/**
 * The id every pre-playthrough record migrates into.
 *
 * A fixed, readable value rather than a generated one, so a migrated record
 * is recognisable when someone inspects their own storage, and so the
 * migration is deterministic and therefore testable.
 */
export const DEFAULT_PLAYTHROUGH_ID = "playthrough-1";
export const DEFAULT_PLAYTHROUGH_NAME = "First playthrough";

export function createPlaythroughRecord(
  id: string,
  name: string,
  createdAt: string = new Date().toISOString(),
): Playthrough {
  return {
    id,
    name,
    createdAt,
    archived: false,
    checked: [],
    counts: {},
    lastCategory: null,
  };
}

export function createProgress(contentVersion: number): Progress {
  return {
    storageSchema: CURRENT_STORAGE_SCHEMA,
    lastSeenContentVersion: contentVersion,
    activePlaythroughId: DEFAULT_PLAYTHROUGH_ID,
    playthroughs: [
      createPlaythroughRecord(
        DEFAULT_PLAYTHROUGH_ID,
        DEFAULT_PLAYTHROUGH_NAME,
      ),
    ],
    updatedAt: new Date().toISOString(),
    settings: { ...DEFAULT_SETTINGS },
  };
}

/* -------------------------------------------------------------------------- */
/* Playthroughs                                                               */
/* -------------------------------------------------------------------------- */

/**
 * The playthrough everything else reads.
 *
 * Falls back to the first rather than throwing: `isStoredProgress` already
 * guarantees the active id names a real one, and a stored record that somehow
 * disagrees should degrade to showing a playthrough rather than a crash.
 */
export function activePlaythrough(progress: Progress): Playthrough {
  return (
    progress.playthroughs.find(
      (entry) => entry.id === progress.activePlaythroughId,
    ) ?? progress.playthroughs[0]
  );
}

/** Replaces fields on the active playthrough and stamps `updatedAt`. */
function updateActive(
  progress: Progress,
  patch: Partial<Omit<Playthrough, "id">>,
): Progress {
  const activeId = activePlaythrough(progress).id;

  return {
    ...progress,
    playthroughs: progress.playthroughs.map((entry) =>
      entry.id === activeId ? { ...entry, ...patch } : entry,
    ),
    updatedAt: new Date().toISOString(),
  };
}

/** A readable, collision-free id. Playthrough ids are local and never shared. */
function nextPlaythroughId(progress: Progress): string {
  const taken = new Set(progress.playthroughs.map((entry) => entry.id));

  for (let n = progress.playthroughs.length + 1; ; n += 1) {
    const candidate = `playthrough-${n}`;
    if (!taken.has(candidate)) return candidate;
  }
}

export function createPlaythrough(
  progress: Progress,
  name?: string,
): { progress: Progress; id: string } {
  const id = nextPlaythroughId(progress);
  const label =
    name?.trim() || `Playthrough ${progress.playthroughs.length + 1}`;

  return {
    progress: {
      ...progress,
      playthroughs: [
        ...progress.playthroughs,
        createPlaythroughRecord(id, label),
      ],
      // A new playthrough is the one you want to be in.
      activePlaythroughId: id,
      updatedAt: new Date().toISOString(),
    },
    id,
  };
}

export function switchPlaythrough(progress: Progress, id: string): Progress {
  if (!progress.playthroughs.some((entry) => entry.id === id)) return progress;
  if (progress.activePlaythroughId === id) return progress;

  return {
    ...progress,
    activePlaythroughId: id,
    updatedAt: new Date().toISOString(),
  };
}

export function renamePlaythrough(
  progress: Progress,
  id: string,
  name: string,
): Progress {
  const trimmed = name.trim();
  if (trimmed === "") return progress;

  return {
    ...progress,
    playthroughs: progress.playthroughs.map((entry) =>
      entry.id === id ? { ...entry, name: trimmed } : entry,
    ),
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Archives a playthrough. Never deletes it, and never archives the last one
 * standing: progress is the thing this app exists to not lose.
 */
export function archivePlaythrough(
  progress: Progress,
  id: string,
  archived = true,
): Progress {
  const live = progress.playthroughs.filter((entry) => !entry.archived);
  if (archived && live.length <= 1) return progress;

  const next = {
    ...progress,
    playthroughs: progress.playthroughs.map((entry) =>
      entry.id === id ? { ...entry, archived } : entry,
    ),
    updatedAt: new Date().toISOString(),
  };

  // Never leave the active playthrough archived.
  if (archived && next.activePlaythroughId === id) {
    const fallback = next.playthroughs.find((entry) => !entry.archived);
    if (fallback) next.activePlaythroughId = fallback.id;
  }

  return next;
}

/** Clears one playthrough's progress, keeping it and its name. */
export function resetPlaythrough(progress: Progress, id: string): Progress {
  return {
    ...progress,
    playthroughs: progress.playthroughs.map((entry) =>
      entry.id === id
        ? { ...entry, checked: [], counts: {}, lastCategory: null }
        : entry,
    ),
    updatedAt: new Date().toISOString(),
  };
}

/* -------------------------------------------------------------------------- */
/* Migrations                                                                 */
/* -------------------------------------------------------------------------- */

export type MigrationStep = {
  /** The storageSchema this step produces. */
  to: number;
  migrate: (data: Record<string, unknown>) => Record<string, unknown>;
};

/** Ordered migration steps up to CURRENT_STORAGE_SCHEMA. */
export const MIGRATIONS: readonly MigrationStep[] = [
  {
    // Quantity requirements. Everything saved before this had no partial
    // progress, so an empty map is exactly right and nothing is lost.
    to: 2,
    migrate: (data) => ({ ...data, storageSchema: 2, counts: {} }),
  },
  {
    // Playthroughs. Everything that was saved was one run through the game,
    // so it becomes the first playthrough with its progress intact — the
    // same checked ids, the same counts, the same place they left off.
    to: 3,
    migrate: (data) => {
      const createdAt =
        typeof data.updatedAt === "string" && !Number.isNaN(Date.parse(data.updatedAt))
          ? data.updatedAt
          : new Date().toISOString();

      const playthrough: Playthrough = {
        id: DEFAULT_PLAYTHROUGH_ID,
        name: DEFAULT_PLAYTHROUGH_NAME,
        createdAt,
        archived: false,
        checked: Array.isArray(data.checked) ? (data.checked as string[]) : [],
        counts: isRecord(data.counts)
          ? (data.counts as Record<string, number>)
          : {},
        lastCategory:
          typeof data.lastCategory === "string" ? data.lastCategory : null,
      };

      return {
        storageSchema: 3,
        lastSeenContentVersion: data.lastSeenContentVersion,
        activePlaythroughId: DEFAULT_PLAYTHROUGH_ID,
        playthroughs: [playthrough],
        updatedAt: data.updatedAt,
        settings: data.settings,
      };
    },
  },
];

/**
 * Runs ordered steps up to the current schema. Exported with an injectable
 * step list so the entry point is testable before a second schema exists.
 */
export function runMigrations(
  raw: unknown,
  steps: readonly MigrationStep[] = MIGRATIONS,
): unknown {
  if (!isRecord(raw)) return raw;

  let data: Record<string, unknown> = { ...raw };
  let version = typeof data.storageSchema === "number" ? data.storageSchema : 0;

  for (const step of [...steps].sort((a, b) => a.to - b.to)) {
    if (step.to <= version) continue;
    data = step.migrate(data);
    version = step.to;
  }

  return data;
}

/**
 * The single entry point for upgrading a stored record. Runs before schema
 * validation, so it takes and returns `unknown`.
 */
export function migrateProgress(raw: unknown): unknown {
  return runMigrations(raw, MIGRATIONS);
}

/* -------------------------------------------------------------------------- */
/* Load and save                                                              */
/* -------------------------------------------------------------------------- */

export type ParseResult =
  | { ok: true; progress: Progress }
  | { ok: false; reason: string };

export function parseStoredProgress(rawText: string): ParseResult {
  let json: unknown;
  try {
    json = JSON.parse(rawText);
  } catch {
    return { ok: false, reason: "stored progress was not valid JSON" };
  }

  const migrated = migrateProgress(json);
  if (!isStoredProgress(migrated)) {
    return {
      ok: false,
      reason: `stored progress did not match schema ${CURRENT_STORAGE_SCHEMA}`,
    };
  }

  return { ok: true, progress: migrated };
}

export function loadProgress(
  contentVersion: number,
  storage?: StorageLike | null,
): LoadResult {
  const store = resolveStorage(storage);
  if (!store) {
    return {
      progress: createProgress(contentVersion),
      source: "unavailable",
      canPersist: false,
    };
  }

  const canPersist = canPersistTo(store);

  let rawText: string | null = null;
  try {
    rawText = store.getItem(STORAGE_KEY);
  } catch {
    return {
      progress: createProgress(contentVersion),
      source: "unavailable",
      canPersist: false,
    };
  }

  if (rawText === null) {
    return {
      progress: createProgress(contentVersion),
      source: "fresh",
      canPersist,
    };
  }

  const parsed = parseStoredProgress(rawText);
  if (parsed.ok) {
    return { progress: parsed.progress, source: "ok", canPersist };
  }

  // Never throw away data we could not read: keep the raw string first.
  try {
    store.setItem(BACKUP_KEY, rawText);
  } catch {
    // Backing up is best effort; a full or blocked store must not crash.
  }

  return {
    progress: createProgress(contentVersion),
    source: "recovered",
    canPersist,
  };
}

export function saveProgress(
  progress: Progress,
  storage?: StorageLike | null,
): SaveResult {
  const store = resolveStorage(storage);
  if (!store) return { ok: false, error: "storage-unavailable" };

  try {
    store.setItem(STORAGE_KEY, JSON.stringify(progress));
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.name : "write-failed",
    };
  }
}

export function clearProgress(storage?: StorageLike | null): SaveResult {
  const store = resolveStorage(storage);
  if (!store) return { ok: false, error: "storage-unavailable" };
  try {
    store.removeItem(STORAGE_KEY);
    return { ok: true };
  } catch {
    return { ok: false, error: "write-failed" };
  }
}

/* -------------------------------------------------------------------------- */
/* Mutations (all pure: they return a new Progress)                           */
/* -------------------------------------------------------------------------- */

function touch(progress: Progress, patch: Partial<Progress>): Progress {
  return { ...progress, ...patch, updatedAt: new Date().toISOString() };
}

/**
 * Every mutation below acts on the ACTIVE playthrough only. Signatures are
 * unchanged from before playthroughs existed, so call sites did not have to
 * learn about them — and no operation can reach across into another
 * playthrough's progress, which is the rule that matters.
 */
export function toggleChecked(
  progress: Progress,
  id: string,
  target: number | null = null,
): { progress: Progress; nowChecked: boolean } {
  const active = activePlaythrough(progress);
  const checked = new Set(active.checked);
  const nowChecked = !checked.has(id);

  if (nowChecked) checked.add(id);
  else checked.delete(id);

  // Ticking a quantity requirement means "all of them"; clearing it means none.
  const counts = { ...active.counts };
  if (target !== null) {
    if (nowChecked) counts[id] = target;
    else delete counts[id];
  }

  return {
    progress: updateActive(progress, { checked: [...checked], counts }),
    nowChecked,
  };
}

/**
 * Record partial progress on a quantity requirement.
 *
 * `checked` stays the single source of truth for completion, so reaching the
 * target adds the id to it and dropping below removes it. The completion
 * engine never has to know that quantities exist.
 */
export function setCount(
  progress: Progress,
  id: string,
  value: number,
  target: number,
): Progress {
  const active = activePlaythrough(progress);
  const clamped = Math.max(0, Math.min(Math.floor(value), target));

  const counts = { ...active.counts };
  if (clamped === 0) delete counts[id];
  else counts[id] = clamped;

  const checked = new Set(active.checked);
  if (clamped >= target) checked.add(id);
  else checked.delete(id);

  return updateActive(progress, { checked: [...checked], counts });
}

/** Partial progress on an item, defaulting to "all of it" once ticked. */
export function countFor(
  progress: Progress,
  id: string,
  target: number | null,
): number {
  if (target === null) return 0;

  const active = activePlaythrough(progress);
  const stored = active.counts[id];
  if (typeof stored === "number") return Math.min(stored, target);
  return active.checked.includes(id) ? target : 0;
}

export function setChecked(
  progress: Progress,
  id: string,
  value: boolean,
  target: number | null = null,
): Progress {
  const active = activePlaythrough(progress);
  const checked = new Set(active.checked);
  if (value) checked.add(id);
  else checked.delete(id);

  const counts = { ...active.counts };
  if (target !== null) {
    if (value) counts[id] = target;
    else delete counts[id];
  }

  return updateActive(progress, { checked: [...checked], counts });
}

export function updateSettings(
  progress: Progress,
  patch: Partial<ProgressSettings>,
): Progress {
  // Settings are the person's, not the playthrough's, so they stay at the top.
  return touch(progress, { settings: { ...progress.settings, ...patch } });
}

/**
 * A requirement's entered amount.
 *
 * Unbounded above, unlike `setCount`: a requirement's total available is
 * often unknown and a player can exceed what is required, so clamping would
 * throw away a real number they entered.
 */
export function setRequirementAmount(
  progress: Progress,
  id: string,
  value: number,
): Progress {
  const active = activePlaythrough(progress);
  const amount = Math.max(0, Math.floor(value));

  const counts = { ...active.counts };
  if (amount === 0) delete counts[id];
  else counts[id] = amount;

  return updateActive(progress, { counts });
}

/**
 * Records that the user has seen everything up to this content version, so the
 * "what's new" panel only reports changes since their last visit. It never
 * moves backwards.
 */
export function setLastSeenContentVersion(
  progress: Progress,
  version: number,
): Progress {
  if (progress.lastSeenContentVersion >= version) return progress;
  return touch(progress, { lastSeenContentVersion: version });
}

export function setLastCategory(
  progress: Progress,
  groupId: string | null,
): Progress {
  // Per playthrough: where you left off in one run says nothing about another.
  if (activePlaythrough(progress).lastCategory === groupId) return progress;
  return updateActive(progress, { lastCategory: groupId });
}

/* -------------------------------------------------------------------------- */
/* Backup reminder                                                            */
/* -------------------------------------------------------------------------- */

/** Where the dismissal is remembered, deliberately outside the Progress record. */
export const BACKUP_REMINDER_KEY = "gta6-backup-reminder";

/**
 * The reminder threshold a given count has reached: 25 first, then every 50
 * (75, 125, 175, ...). Returns null below the first threshold.
 */
export function backupThreshold(checkedCount: number): number | null {
  if (checkedCount < 25) return null;
  if (checkedCount < 75) return 25;
  return 75 + Math.floor((checkedCount - 75) / 50) * 50;
}

/* -------------------------------------------------------------------------- */
/* Export and import                                                          */
/* -------------------------------------------------------------------------- */

/**
 * Exports the ACTIVE playthrough.
 *
 * `checked` and `counts` stay at the top level rather than nested, so a file
 * written now still imports into any build that predates playthroughs, and so
 * a file written before them still imports here. The playthrough fields are
 * additive.
 */
export function buildExport(
  progress: Progress,
  contentVersion: number,
): ProgressExport {
  const active = activePlaythrough(progress);

  return {
    storageSchema: progress.storageSchema,
    contentVersion,
    checked: [...active.checked],
    counts: { ...active.counts },
    exportedAt: new Date().toISOString(),
    playthroughId: active.id,
    playthroughName: active.name,
  };
}

export function exportFilename(date: Date = new Date()): string {
  return `gta6-progress-${date.toISOString().slice(0, 10)}.json`;
}

export type ImportMode = "merge" | "replace";

export type ParsedImport =
  | { ok: true; data: ProgressExport }
  | { ok: false; message: string };

/** Union, keeping the existing order and appending anything new. */
/* `parseImportFile` lives in lib/progress-import.ts: it is the only place that
 * needs Zod, and keeping it there lets the UI load it on demand. */
export function mergeChecked(
  current: readonly string[],
  incoming: readonly string[],
): string[] {
  const seen = new Set(current);
  const merged = [...new Set(current)];
  for (const id of incoming) {
    if (!seen.has(id)) {
      seen.add(id);
      merged.push(id);
    }
  }
  return merged;
}

export type ImportPreview = {
  /** How many ids are checked right now. */
  currentCount: number;
  /** How many ids the file contains. */
  incomingCount: number;
  /** Resulting count if the user merges. */
  mergedCount: number;
  /** Resulting count if the user replaces. */
  replacedCount: number;
  /** Ids that would be lost by replacing. */
  lostByReplace: number;
  /** The playthrough the file was exported from, where the file says. */
  playthroughName: string | null;
  /** The playthrough it would land in. */
  intoPlaythroughName: string;
  /** True when the file came from a different playthrough than the active one. */
  fromAnotherPlaythrough: boolean;
};

export function previewImport(
  data: ProgressExport,
  current: Progress,
): ImportPreview {
  const active = activePlaythrough(current);
  const incoming = [...new Set(data.checked)];
  const currentSet = new Set(active.checked);
  const incomingSet = new Set(incoming);

  return {
    currentCount: currentSet.size,
    incomingCount: incoming.length,
    mergedCount: mergeChecked(active.checked, incoming).length,
    replacedCount: incoming.length,
    lostByReplace: [...currentSet].filter((id) => !incomingSet.has(id)).length,
    playthroughName: data.playthroughName ?? null,
    intoPlaythroughName: active.name,
    /**
     * A file from a different playthrough is worth warning about: merging it
     * would mix two runs, which is the one thing playthroughs exist to stop.
     */
     fromAnotherPlaythrough:
      data.playthroughId !== undefined && data.playthroughId !== active.id,
  };
}

/**
 * Imports into the ACTIVE playthrough only.
 *
 * Never across playthroughs: merging two runs would silently produce progress
 * that belongs to neither. If the file came from a different playthrough the
 * preview says so, and it is the person's call whether to import it here or
 * switch first.
 */
export function applyImport(
  data: ProgressExport,
  current: Progress,
  mode: ImportMode,
): Progress {
  const active = activePlaythrough(current);
  const incoming = [...new Set(data.checked)];
  const checked =
    mode === "merge" ? mergeChecked(active.checked, incoming) : incoming;

  const incomingCounts = data.counts ?? {};
  const counts =
    mode === "merge"
      ? { ...active.counts, ...incomingCounts }
      : { ...incomingCounts };

  // Note: lastSeenContentVersion is deliberately untouched, so the
  // "what's new" panel still reports correctly after an import.
  return updateActive(current, { checked, counts });
}
