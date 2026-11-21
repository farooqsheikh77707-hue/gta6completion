import { describe, expect, it } from "vitest";

import {
  activePlaythrough,
  BACKUP_KEY,
  createProgress,
  setChecked,
  STORAGE_KEY,
} from "../lib/progress";
import type { Progress } from "../lib/types";
import {
  backupBeforeReplace,
  CURRENT_KEY,
  loadFromStores,
  readReplaceBackup,
  REPLACE_BACKUP_KEY,
  saveToStore,
} from "../lib/progress-store";
import type { KeyValueStore } from "../lib/progress-store";

/** An in-memory stand-in for IndexedDB or localStorage. */
function fakeStore(
  initial: Record<string, string> = {},
  options: { failWrites?: boolean; failReads?: boolean } = {},
): KeyValueStore & { data: Record<string, string> } {
  const data: Record<string, string> = { ...initial };

  return {
    data,
    async get(key) {
      if (options.failReads) throw new Error("read blocked");
      return key in data ? data[key] : null;
    },
    async set(key, value) {
      if (options.failWrites) throw new Error("quota");
      data[key] = value;
    },
    async remove(key) {
      delete data[key];
    },
  };
}

const saved = (checked: string[], contentVersion = 6) => {
  let progress = createProgress(contentVersion);
  for (const id of checked) progress = setChecked(progress, id, true);
  return JSON.stringify(progress);
};

describe("migrating localStorage into IndexedDB", () => {
  it("adopts an existing localStorage record on first load", async () => {
    const idb = fakeStore();
    const ls = fakeStore({ [CURRENT_KEY]: saved(["a", "b"]) });

    const result = await loadFromStores(6, idb, ls);

    expect(result.migrated).toBe(true);
    expect(result.backend).toBe("indexeddb");
    expect(activePlaythrough(result.progress).checked).toEqual(["a", "b"]);
  });

  it("copies the record into IndexedDB so later loads read from there", async () => {
    const idb = fakeStore();
    const ls = fakeStore({ [CURRENT_KEY]: saved(["a"]) });

    await loadFromStores(6, idb, ls);

    expect(idb.data[CURRENT_KEY]).toBeDefined();
    // The copy is a full progress record, so the ids sit inside the active
    // playthrough rather than at the top level.
    expect(
      activePlaythrough(JSON.parse(idb.data[CURRENT_KEY]) as Progress).checked,
    ).toEqual(["a"]);
  });

  it("LEAVES the localStorage copy in place, so nothing can be lost", async () => {
    const original = saved(["a", "b", "c"]);
    const idb = fakeStore();
    const ls = fakeStore({ [CURRENT_KEY]: original });

    await loadFromStores(6, idb, ls);

    expect(ls.data[CURRENT_KEY]).toBe(original);
  });

  it("migrates exactly once, then reads IndexedDB", async () => {
    const idb = fakeStore();
    const ls = fakeStore({ [CURRENT_KEY]: saved(["a"]) });

    await loadFromStores(6, idb, ls);
    const second = await loadFromStores(6, idb, ls);

    expect(second.migrated).toBe(false);
    expect(activePlaythrough(second.progress).checked).toEqual(["a"]);
  });

  it("prefers IndexedDB when both hold a record", async () => {
    const idb = fakeStore({ [CURRENT_KEY]: saved(["newer"]) });
    const ls = fakeStore({ [CURRENT_KEY]: saved(["older"]) });

    const result = await loadFromStores(6, idb, ls);

    expect(activePlaythrough(result.progress).checked).toEqual(["newer"]);
    expect(result.migrated).toBe(false);
  });

  it("keeps unknown ids through the migration", async () => {
    const idb = fakeStore();
    const ls = fakeStore({ [CURRENT_KEY]: saved(["a", "id-from-the-future"]) });

    const result = await loadFromStores(6, idb, ls);

    expect(activePlaythrough(result.progress).checked).toContain("id-from-the-future");
  });

  it("still migrates a record written under an older storage schema", async () => {
    const schema1 = JSON.stringify({
      storageSchema: 1,
      lastSeenContentVersion: 2,
      lastCategory: null,
      checked: ["a", "b"],
      updatedAt: "2026-11-19T10:00:00.000Z",
      settings: { spoilers: true, hideCompleted: false },
    });
    const idb = fakeStore();
    const ls = fakeStore({ [CURRENT_KEY]: schema1 });

    const result = await loadFromStores(6, idb, ls);

    expect(result.migrated).toBe(true);
    // Through both steps: 1 -> 2 added counts, 2 -> 3 moved progress into a
    // playthrough. The ids survive both.
    expect(result.progress.storageSchema).toBe(3);
    expect(activePlaythrough(result.progress).checked).toEqual(["a", "b"]);
    expect(activePlaythrough(result.progress).counts).toEqual({});
    expect(result.progress.playthroughs).toHaveLength(1);
  });
});

describe("falling back when IndexedDB is unavailable", () => {
  it("uses localStorage and reports that backend", async () => {
    const ls = fakeStore({ [CURRENT_KEY]: saved(["a"]) });

    const result = await loadFromStores(6, null, ls);

    expect(result.backend).toBe("localstorage");
    expect(activePlaythrough(result.progress).checked).toEqual(["a"]);
    expect(result.migrated).toBe(false);
  });

  it("starts fresh and cannot persist when neither store works", async () => {
    const result = await loadFromStores(6, null, null);

    expect(result.backend).toBe("none");
    expect(result.canPersist).toBe(false);
    expect(activePlaythrough(result.progress).checked).toEqual([]);
  });

  it("does not crash when the store throws on read", async () => {
    const idb = fakeStore({}, { failReads: true });

    const result = await loadFromStores(6, idb, null);

    expect(activePlaythrough(result.progress).checked).toEqual([]);
  });

  it("reports a failed write rather than throwing", async () => {
    const idb = fakeStore({}, { failWrites: true });

    expect(await saveToStore(idb, createProgress(6))).toMatchObject({
      ok: false,
    });
  });
});

describe("unreadable data is kept, never discarded", () => {
  it("backs up a corrupt record before starting fresh", async () => {
    const idb = fakeStore({ [CURRENT_KEY]: "{ not json" });

    const result = await loadFromStores(6, idb, null);

    expect(result.recovered).toBe(true);
    expect(idb.data[BACKUP_KEY]).toBe("{ not json");
    expect(activePlaythrough(result.progress).checked).toEqual([]);
  });

  it("backs up a corrupt legacy record rather than migrating it", async () => {
    const idb = fakeStore();
    const ls = fakeStore({ [CURRENT_KEY]: "{ also not json" });

    const result = await loadFromStores(6, idb, ls);

    expect(result.recovered).toBe(true);
    expect(result.migrated).toBe(false);
    expect(ls.data[BACKUP_KEY]).toBe("{ also not json");
  });
});

describe("the automatic backup before a destructive action", () => {
  it("stores the progress that is about to be overwritten", async () => {
    const store = fakeStore();
    const progress = setChecked(createProgress(6), "a", true);

    expect(await backupBeforeReplace(store, progress)).toBe(true);
    expect(store.data[REPLACE_BACKUP_KEY]).toBeDefined();
  });

  it("can be read back as real progress", async () => {
    const store = fakeStore();
    const progress = setChecked(createProgress(6), "a", true);

    await backupBeforeReplace(store, progress);

    const restored = await readReplaceBackup(store);

    expect(restored).not.toBeNull();
    expect(activePlaythrough(restored as Progress).checked).toEqual(["a"]);
  });

  it("does not sit in the same slot as the live record", async () => {
    expect(REPLACE_BACKUP_KEY).not.toBe(CURRENT_KEY);
    expect(REPLACE_BACKUP_KEY).not.toBe(STORAGE_KEY);
  });

  it("reports failure instead of throwing when the store refuses", async () => {
    const store = fakeStore({}, { failWrites: true });

    expect(await backupBeforeReplace(store, createProgress(6))).toBe(false);
  });

  it("returns null when there is no backup", async () => {
    expect(await readReplaceBackup(fakeStore())).toBeNull();
  });
});
