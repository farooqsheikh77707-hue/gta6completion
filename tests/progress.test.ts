import { describe, expect, it } from "vitest";

import {
  applyImport,
  BACKUP_KEY,
  backupThreshold,
  buildExport,
  canPersistTo,
  clearProgress,
  createProgress,
  DEFAULT_SETTINGS,
  exportFilename,
  isStoredProgress,
  loadProgress,
  mergeChecked,
  migrateProgress,
  previewImport,
  runMigrations,
  saveProgress,
  setChecked,
  setLastSeenContentVersion,
  STORAGE_KEY,
  toggleChecked,
  updateSettings,
} from "../lib/progress";
import type { MigrationStep } from "../lib/progress";
import { parseImportFile } from "../lib/progress-import";
import { CURRENT_STORAGE_SCHEMA, progressSchema } from "../lib/schema";

import { mockStorage } from "./helpers";

describe("defaults", () => {
  it("starts with spoiler-free mode on", () => {
    expect(DEFAULT_SETTINGS.spoilers).toBe(true);
    expect(createProgress(1).settings.spoilers).toBe(true);
  });

  it("records the content version it was created against", () => {
    expect(createProgress(7).lastSeenContentVersion).toBe(7);
  });
});

describe("isStoredProgress agrees with the Zod progress schema", () => {
  const valid = createProgress(3);

  const cases: Array<[string, unknown]> = [
    ["a freshly created record", valid],
    ["a record with checked ids", { ...valid, checked: ["a", "b"] }],
    ["a record with a last category", { ...valid, lastCategory: "signals" }],
    ["lastSeenContentVersion of 0", { ...valid, lastSeenContentVersion: 0 }],

    ["null", null],
    ["a string", "nope"],
    ["an array", []],
    ["an empty object", {}],
    ["a wrong storage schema", { ...valid, storageSchema: 2 }],
    ["a missing storage schema", omit(valid, "storageSchema")],
    ["a missing settings object", omit(valid, "settings")],
    ["a missing checked array", omit(valid, "checked")],
    ["checked as a string", { ...valid, checked: "a,b" }],
    ["a non-string id in checked", { ...valid, checked: ["a", 7] }],
    ["an empty-string id in checked", { ...valid, checked: [""] }],
    ["a non-integer content version", { ...valid, lastSeenContentVersion: 1.5 }],
    ["a negative content version", { ...valid, lastSeenContentVersion: -1 }],
    ["a numeric lastCategory", { ...valid, lastCategory: 3 }],
    ["an unparseable updatedAt", { ...valid, updatedAt: "not a date" }],
    ["an empty updatedAt", { ...valid, updatedAt: "" }],
    ["a non-boolean setting", {
      ...valid,
      settings: { spoilers: "yes", hideCompleted: false },
    }],
    ["a missing setting", { ...valid, settings: { spoilers: true } }],
    ["an unknown top-level key", { ...valid, surprise: 1 }],
    ["an unknown settings key", {
      ...valid,
      settings: { ...valid.settings, surprise: 1 },
    }],
  ];

  it.each(cases)("treats %s the same way", (_label, input) => {
    expect(isStoredProgress(input)).toBe(progressSchema.safeParse(input).success);
  });
});

function omit<T extends object>(value: T, key: keyof T): Partial<T> {
  const copy = { ...value };
  delete copy[key];
  return copy;
}

describe("load and save", () => {
  it("round-trips through storage", () => {
    const store = mockStorage();
    const progress = setChecked(createProgress(1), "a", true);

    expect(saveProgress(progress, store).ok).toBe(true);

    const loaded = loadProgress(1, store);
    expect(loaded.source).toBe("ok");
    expect(loaded.progress.checked).toEqual(["a"]);
    expect(loaded.canPersist).toBe(true);
  });

  it("reports a fresh start when nothing is stored", () => {
    const loaded = loadProgress(3, mockStorage());

    expect(loaded.source).toBe("fresh");
    expect(loaded.progress.checked).toEqual([]);
  });

  it("does not crash and cannot persist when storage is missing", () => {
    const loaded = loadProgress(1, null);

    expect(loaded.source).toBe("unavailable");
    expect(loaded.canPersist).toBe(false);
    expect(loaded.progress.checked).toEqual([]);
  });

  it("reports a failed save instead of throwing when writes are rejected", () => {
    const store = mockStorage({}, { failWrites: true });

    expect(canPersistTo(store)).toBe(false);

    const result = saveProgress(createProgress(1), store);
    expect(result.ok).toBe(false);
    expect(result.error).toBe("QuotaExceededError");
  });

  it("keeps the raw string under a backup key before resetting", () => {
    const store = mockStorage({ [STORAGE_KEY]: "{ this is not json" });

    const loaded = loadProgress(1, store);

    expect(loaded.source).toBe("recovered");
    expect(store.data[BACKUP_KEY]).toBe("{ this is not json");
    expect(loaded.progress.checked).toEqual([]);
  });

  it("backs up a record that parses but does not match the schema", () => {
    const bad = JSON.stringify({ storageSchema: 1, checked: "not-an-array" });
    const store = mockStorage({ [STORAGE_KEY]: bad });

    const loaded = loadProgress(1, store);

    expect(loaded.source).toBe("recovered");
    expect(store.data[BACKUP_KEY]).toBe(bad);
  });

  it("clears the key on reset without touching the backup", () => {
    const store = mockStorage({
      [STORAGE_KEY]: "x",
      [BACKUP_KEY]: "keep-me",
    });

    clearProgress(store);

    expect(store.data[STORAGE_KEY]).toBeUndefined();
    expect(store.data[BACKUP_KEY]).toBe("keep-me");
  });
});

describe("unknown id preservation", () => {
  it("keeps ids that match no known item through a save/load cycle", () => {
    const store = mockStorage();
    let progress = createProgress(1);
    progress = setChecked(progress, "known-a", true);
    progress = setChecked(progress, "id-from-a-later-version", true);

    saveProgress(progress, store);
    const loaded = loadProgress(1, store);

    expect(loaded.progress.checked).toContain("id-from-a-later-version");
  });

  it("never prunes ids when settings change", () => {
    const progress = updateSettings(
      setChecked(createProgress(1), "ghost-id", true),
      { spoilers: false },
    );

    expect(progress.checked).toEqual(["ghost-id"]);
    expect(progress.settings.spoilers).toBe(false);
  });
});

describe("toggling", () => {
  it("adds then removes an id and reports the new state", () => {
    const first = toggleChecked(createProgress(1), "a");
    expect(first.nowChecked).toBe(true);
    expect(first.progress.checked).toEqual(["a"]);

    const second = toggleChecked(first.progress, "a");
    expect(second.nowChecked).toBe(false);
    expect(second.progress.checked).toEqual([]);
  });

  it("never stores a duplicate id", () => {
    let progress = createProgress(1);
    progress = setChecked(progress, "a", true);
    progress = setChecked(progress, "a", true);

    expect(progress.checked).toEqual(["a"]);
  });
});

describe("migrate entry point", () => {
  it("passes a current record through unchanged when there are no steps", () => {
    const progress = createProgress(1);

    expect(migrateProgress(progress)).toEqual(progress);
  });

  it("leaves a non-object untouched", () => {
    expect(migrateProgress("nonsense")).toBe("nonsense");
    expect(migrateProgress(null)).toBeNull();
  });

  it("runs steps in order and skips ones already applied", () => {
    const applied: number[] = [];
    const steps: MigrationStep[] = [
      {
        to: 3,
        migrate: (data) => {
          applied.push(3);
          return { ...data, storageSchema: 3, third: true };
        },
      },
      {
        to: 2,
        migrate: (data) => {
          applied.push(2);
          return { ...data, storageSchema: 2, second: true };
        },
      },
    ];

    const result = runMigrations({ storageSchema: 1, checked: [] }, steps) as Record<
      string,
      unknown
    >;

    expect(applied).toEqual([2, 3]);
    expect(result.storageSchema).toBe(3);
    expect(result.second).toBe(true);
    expect(result.third).toBe(true);
  });

  it("skips a step whose target is already reached", () => {
    const steps: MigrationStep[] = [
      { to: 2, migrate: () => ({ storageSchema: 2, ran: true }) },
    ];

    const result = runMigrations({ storageSchema: 2 }, steps) as Record<
      string,
      unknown
    >;

    expect(result.ran).toBeUndefined();
  });

  it("treats a record with no storageSchema as version 0", () => {
    const steps: MigrationStep[] = [
      { to: 1, migrate: (data) => ({ ...data, storageSchema: 1, ran: true }) },
    ];

    const result = runMigrations({ checked: ["a"] }, steps) as Record<
      string,
      unknown
    >;

    expect(result.ran).toBe(true);
  });
});

describe("export", () => {
  it("writes the storage schema, content version and checked ids", () => {
    const progress = setChecked(createProgress(4), "a", true);

    const file = buildExport(progress, 9);

    expect(file.storageSchema).toBe(CURRENT_STORAGE_SCHEMA);
    expect(file.contentVersion).toBe(9);
    expect(file.checked).toEqual(["a"]);
  });

  it("names the file by date", () => {
    expect(exportFilename(new Date("2026-11-19T10:00:00Z"))).toBe(
      "gta6-progress-2026-11-19.json",
    );
  });
});

describe("import", () => {
  const makeFile = (checked: string[]) =>
    JSON.stringify({ storageSchema: 1, contentVersion: 1, checked });

  it("round-trips an export back into progress", () => {
    const original = setChecked(
      setChecked(createProgress(1), "a", true),
      "b",
      true,
    );
    const text = JSON.stringify(buildExport(original, 1));

    const parsed = parseImportFile(text);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const restored = applyImport(parsed.data, createProgress(1), "replace");
    expect(restored.checked.sort()).toEqual(["a", "b"]);
  });

  it("rejects a file that is not JSON, with a readable message", () => {
    const parsed = parseImportFile("<html>nope</html>");

    expect(parsed.ok).toBe(false);
    if (parsed.ok) return;
    expect(parsed.message).toMatch(/valid JSON/i);
  });

  it("rejects JSON that is not a progress export", () => {
    const parsed = parseImportFile(JSON.stringify({ hello: "world" }));

    expect(parsed.ok).toBe(false);
    if (parsed.ok) return;
    expect(parsed.message).toMatch(/progress export/i);
  });

  it("rejects a file written by a newer storage schema", () => {
    const parsed = parseImportFile(
      JSON.stringify({ storageSchema: 99, contentVersion: 1, checked: [] }),
    );

    expect(parsed.ok).toBe(false);
    if (parsed.ok) return;
    expect(parsed.message).toMatch(/newer version/i);
  });

  it("accepts a file with no contentVersion, since the ids are what matter", () => {
    const parsed = parseImportFile(
      JSON.stringify({ storageSchema: 1, checked: ["a"] }),
    );

    expect(parsed.ok).toBe(true);
  });

  it("merges as a union by default", () => {
    const current = setChecked(
      setChecked(createProgress(1), "a", true),
      "b",
      true,
    );
    const parsed = parseImportFile(makeFile(["b", "c"]));
    if (!parsed.ok) throw new Error("expected a valid file");

    const merged = applyImport(parsed.data, current, "merge");

    expect(merged.checked).toEqual(["a", "b", "c"]);
  });

  it("replaces, dropping ids that are not in the file", () => {
    const current = setChecked(
      setChecked(createProgress(1), "a", true),
      "b",
      true,
    );
    const parsed = parseImportFile(makeFile(["c"]));
    if (!parsed.ok) throw new Error("expected a valid file");

    const replaced = applyImport(parsed.data, current, "replace");

    expect(replaced.checked).toEqual(["c"]);
  });

  it("previews the before and after counts that the confirmation shows", () => {
    const current = {
      ...createProgress(1),
      checked: Array.from({ length: 70 }, (_, i) => `id-${i}`),
    };
    const parsed = parseImportFile(
      makeFile(Array.from({ length: 40 }, (_, i) => `id-${i}`)),
    );
    if (!parsed.ok) throw new Error("expected a valid file");

    const preview = previewImport(parsed.data, current);

    expect(preview.currentCount).toBe(70);
    expect(preview.replacedCount).toBe(40);
    expect(preview.mergedCount).toBe(70);
    expect(preview.lostByReplace).toBe(30);
  });

  it("leaves lastSeenContentVersion alone so 'what's new' still works", () => {
    const current = { ...createProgress(1), lastSeenContentVersion: 2 };
    const parsed = parseImportFile(makeFile(["a"]));
    if (!parsed.ok) throw new Error("expected a valid file");

    const imported = applyImport(parsed.data, current, "merge");

    expect(imported.lastSeenContentVersion).toBe(2);
  });

  it("de-duplicates ids inside the imported file", () => {
    const parsed = parseImportFile(makeFile(["a", "a", "b"]));
    if (!parsed.ok) throw new Error("expected a valid file");

    const imported = applyImport(parsed.data, createProgress(1), "replace");

    expect(imported.checked).toEqual(["a", "b"]);
  });
});

describe("backup reminder thresholds", () => {
  it("stays quiet below 25", () => {
    expect(backupThreshold(0)).toBeNull();
    expect(backupThreshold(24)).toBeNull();
  });

  it("fires first at 25, then every 50", () => {
    expect(backupThreshold(25)).toBe(25);
    expect(backupThreshold(74)).toBe(25);
    expect(backupThreshold(75)).toBe(75);
    expect(backupThreshold(124)).toBe(75);
    expect(backupThreshold(125)).toBe(125);
    expect(backupThreshold(174)).toBe(125);
    expect(backupThreshold(175)).toBe(175);
  });

  it("never goes backwards as the count grows", () => {
    let previous = 0;
    for (let count = 0; count < 400; count += 1) {
      const threshold = backupThreshold(count) ?? 0;
      expect(threshold).toBeGreaterThanOrEqual(previous);
      previous = threshold;
    }
  });
});

describe("setLastSeenContentVersion", () => {
  it("moves forward and refreshes the timestamp", () => {
    const progress = { ...createProgress(1), lastSeenContentVersion: 1 };

    expect(setLastSeenContentVersion(progress, 3).lastSeenContentVersion).toBe(
      3,
    );
  });

  it("never moves backwards, and returns the same object", () => {
    const progress = { ...createProgress(5), lastSeenContentVersion: 5 };

    expect(setLastSeenContentVersion(progress, 2)).toBe(progress);
  });

  it("is a no-op at the same version", () => {
    const progress = createProgress(4);

    expect(setLastSeenContentVersion(progress, 4)).toBe(progress);
  });
});

describe("mergeChecked", () => {
  it("keeps existing order and appends new ids", () => {
    expect(mergeChecked(["b", "a"], ["a", "c"])).toEqual(["b", "a", "c"]);
  });

  it("de-duplicates the existing list", () => {
    expect(mergeChecked(["a", "a"], [])).toEqual(["a"]);
  });
});
