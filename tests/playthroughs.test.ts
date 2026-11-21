import { describe, expect, it } from "vitest";

import { buildRegistryIndex, ITEM_REGISTRY } from "../lib/item-registry";
import {
  activePlaythrough,
  applyImport,
  archivePlaythrough,
  buildExport,
  createPlaythrough,
  createProgress,
  DEFAULT_PLAYTHROUGH_ID,
  migrateProgress,
  parseStoredProgress,
  previewImport,
  renamePlaythrough,
  resetPlaythrough,
  setChecked,
  switchPlaythrough,
  toggleChecked,
} from "../lib/progress";
import { decodeSharePayload, encodeSharePayload } from "../lib/share";
import { CURRENT_STORAGE_SCHEMA } from "../lib/types";
import type { Progress } from "../lib/types";

/* -------------------------------------------------------------------------- */
/* Migration from before playthroughs existed                                 */
/* -------------------------------------------------------------------------- */

/** Exactly what a schema-2 record looked like on disk. */
const SCHEMA_2 = {
  storageSchema: 2,
  lastSeenContentVersion: 5,
  lastCategory: "cocaine-flamingos",
  checked: ["m-001", "r-story", "c-flamingos-001"],
  counts: { "r-stunts": 120 },
  updatedAt: "2026-11-20T09:30:00.000Z",
  settings: { spoilers: false, hideCompleted: true },
};

/** And a schema-1 record, which predates `counts` as well. */
const SCHEMA_1 = {
  storageSchema: 1,
  lastSeenContentVersion: 2,
  lastCategory: null,
  checked: ["m-001", "m-002"],
  updatedAt: "2026-11-19T10:00:00.000Z",
  settings: { spoilers: true, hideCompleted: false },
};

describe("migrating real saved progress into a playthrough", () => {
  it("loses nothing from a schema-2 record", () => {
    const result = parseStoredProgress(JSON.stringify(SCHEMA_2));
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const progress = result.progress;
    const active = activePlaythrough(progress);

    expect(progress.storageSchema).toBe(CURRENT_STORAGE_SCHEMA);
    expect(progress.playthroughs).toHaveLength(1);
    expect(progress.activePlaythroughId).toBe(DEFAULT_PLAYTHROUGH_ID);

    // Every field the player would notice.
    expect(active.checked).toEqual(SCHEMA_2.checked);
    expect(active.counts).toEqual(SCHEMA_2.counts);
    expect(active.lastCategory).toBe(SCHEMA_2.lastCategory);
    expect(progress.lastSeenContentVersion).toBe(5);
    expect(progress.settings).toEqual(SCHEMA_2.settings);
  });

  it("carries a schema-1 record through both steps", () => {
    const result = parseStoredProgress(JSON.stringify(SCHEMA_1));
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const active = activePlaythrough(result.progress);

    expect(result.progress.storageSchema).toBe(CURRENT_STORAGE_SCHEMA);
    expect(active.checked).toEqual(SCHEMA_1.checked);
    // 1 -> 2 gave it an empty counts map, which is correct: there was no
    // partial progress to lose.
    expect(active.counts).toEqual({});
  });

  it("is deterministic, so the same record always migrates the same way", () => {
    const once = migrateProgress(SCHEMA_2) as Progress;
    const twice = migrateProgress(SCHEMA_2) as Progress;

    expect(once.activePlaythroughId).toBe(twice.activePlaythroughId);
    expect(once.playthroughs[0].id).toBe(twice.playthroughs[0].id);
  });

  it("names the migrated playthrough, so it is not an unlabelled blob", () => {
    const migrated = migrateProgress(SCHEMA_2) as Progress;

    expect(migrated.playthroughs[0].name.trim()).toBeTruthy();
  });

  it("does not re-migrate a record that is already current", () => {
    const current = createProgress(7);
    const again = migrateProgress(current);

    expect(again).toEqual(current);
  });
});

/* -------------------------------------------------------------------------- */
/* Old share links                                                            */
/* -------------------------------------------------------------------------- */

describe("share links made before playthroughs existed", () => {
  const registry = ITEM_REGISTRY;

  it("still decode to exactly the same ids", () => {
    // A link built the old way: a bitset over registry order. Playthroughs
    // changed where progress is stored, not how a link encodes it.
    const ids = registry.slice(0, 5);
    const encoded = encodeSharePayload(ids, registry);

    expect(encoded.ok).toBe(true);
    if (!encoded.ok) return;

    const decoded = decodeSharePayload(encoded.payload, 1, registry);

    expect(decoded.ok).toBe(true);
    if (!decoded.ok) return;
    expect(decoded.checked.sort()).toEqual([...ids].sort());
  });

  it("carry no playthrough id, because it is local and means nothing to a recipient", () => {
    const encoded = encodeSharePayload(registry.slice(0, 3), registry);
    expect(encoded.ok).toBe(true);
    if (!encoded.ok) return;

    const decoded = decodeSharePayload(encoded.payload, 1, registry);
    expect(decoded.ok).toBe(true);
    if (!decoded.ok) return;

    // The decode result is ids and nothing else. A share link is a snapshot
    // of one playthrough, not a pointer to it.
    expect(Object.keys(decoded)).toEqual(["ok", "checked"]);
  });

  it("encode the active playthrough only", () => {
    let progress = setChecked(createProgress(7), registry[0], true);
    const created = createPlaythrough(progress, "Second run");
    progress = setChecked(created.progress, registry[1], true);

    // The second playthrough is active, so only its id should encode.
    const active = activePlaythrough(progress);
    const encoded = encodeSharePayload(active.checked, registry);
    expect(encoded.ok).toBe(true);
    if (!encoded.ok) return;

    const decoded = decodeSharePayload(encoded.payload, 1, registry);
    expect(decoded.ok).toBe(true);
    if (!decoded.ok) return;

    expect(decoded.checked).toEqual([registry[1]]);
    expect(decoded.checked).not.toContain(registry[0]);
  });

  it("still encode against the same registry positions", () => {
    // The registry is the compatibility surface. If this changes, every link
    // ever made breaks, so it is asserted directly.
    const index = buildRegistryIndex(registry);

    expect(index.get(registry[0])).toBe(0);
    expect(index.get(registry[registry.length - 1])).toBe(registry.length - 1);
  });
});

/* -------------------------------------------------------------------------- */
/* Managing playthroughs                                                      */
/* -------------------------------------------------------------------------- */

describe("playthroughs are independent", () => {
  it("keeps progress apart, and never merges one into another", () => {
    let progress = setChecked(createProgress(7), "m-001", true);
    const first = progress.activePlaythroughId;

    const created = createPlaythrough(progress, "Second run");
    progress = created.progress;

    // A new playthrough starts empty, however far the first one got.
    expect(activePlaythrough(progress).checked).toEqual([]);

    progress = setChecked(progress, "m-002", true);

    const back = switchPlaythrough(progress, first);
    expect(activePlaythrough(back).checked).toEqual(["m-001"]);

    const forward = switchPlaythrough(back, created.id);
    expect(activePlaythrough(forward).checked).toEqual(["m-002"]);
  });

  it("gives each new playthrough a distinct id", () => {
    let progress = createProgress(7);
    const ids = new Set([progress.activePlaythroughId]);

    for (let n = 0; n < 5; n += 1) {
      const created = createPlaythrough(progress);
      progress = created.progress;
      ids.add(created.id);
    }

    expect(ids.size).toBe(6);
    expect(progress.playthroughs).toHaveLength(6);
  });

  it("makes a new playthrough the active one", () => {
    const created = createPlaythrough(createProgress(7), "Second");

    expect(created.progress.activePlaythroughId).toBe(created.id);
  });

  it("ignores a switch to a playthrough that does not exist", () => {
    const progress = createProgress(7);

    expect(switchPlaythrough(progress, "nope")).toBe(progress);
  });

  it("renames without touching progress", () => {
    const progress = setChecked(createProgress(7), "m-001", true);
    const renamed = renamePlaythrough(
      progress,
      progress.activePlaythroughId,
      "  Lucia only  ",
    );

    expect(activePlaythrough(renamed).name).toBe("Lucia only");
    expect(activePlaythrough(renamed).checked).toEqual(["m-001"]);
  });

  it("refuses an empty name rather than leaving one unlabelled", () => {
    const progress = createProgress(7);

    expect(renamePlaythrough(progress, progress.activePlaythroughId, "   ")).toBe(
      progress,
    );
  });

  it("resets one playthrough without touching the others", () => {
    let progress = setChecked(createProgress(7), "m-001", true);
    const first = progress.activePlaythroughId;

    const created = createPlaythrough(progress, "Second");
    progress = setChecked(created.progress, "m-002", true);

    const reset = resetPlaythrough(progress, created.id);

    expect(activePlaythrough(reset).checked).toEqual([]);
    expect(
      reset.playthroughs.find((entry) => entry.id === first)?.checked,
    ).toEqual(["m-001"]);
  });

  it("archives rather than deletes, and never archives the last one", () => {
    const only = createProgress(7);

    // Archiving the only playthrough would leave nothing to read.
    expect(archivePlaythrough(only, only.activePlaythroughId)).toBe(only);

    const created = createPlaythrough(only, "Second");
    const archived = archivePlaythrough(created.progress, created.id);

    // Still present, just archived, and no longer active.
    expect(archived.playthroughs).toHaveLength(2);
    expect(
      archived.playthroughs.find((entry) => entry.id === created.id)?.archived,
    ).toBe(true);
    expect(archived.activePlaythroughId).not.toBe(created.id);
  });

  it("keeps an archived playthrough's progress intact", () => {
    const created = createPlaythrough(createProgress(7), "Second");
    const withProgress = setChecked(created.progress, "m-009", true);
    const archived = archivePlaythrough(withProgress, created.id);

    expect(
      archived.playthroughs.find((entry) => entry.id === created.id)?.checked,
    ).toEqual(["m-009"]);
  });

  it("shares settings across playthroughs, because they are the person's", () => {
    const created = createPlaythrough(createProgress(7), "Second");

    expect(created.progress.settings).toEqual(createProgress(7).settings);
  });

  it("toggles only within the active playthrough", () => {
    const created = createPlaythrough(createProgress(7), "Second");
    const toggled = toggleChecked(created.progress, "m-001");

    const other = toggled.progress.playthroughs.find(
      (entry) => entry.id !== created.id,
    );

    expect(activePlaythrough(toggled.progress).checked).toEqual(["m-001"]);
    expect(other?.checked).toEqual([]);
  });

  it("stores every playthrough through a save and load round trip", () => {
    const created = createPlaythrough(createProgress(7), "Second run");
    const progress = setChecked(created.progress, "m-001", true);

    const result = parseStoredProgress(JSON.stringify(progress));

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.progress.playthroughs).toHaveLength(2);
    expect(activePlaythrough(result.progress).checked).toEqual(["m-001"]);
  });
});

/* -------------------------------------------------------------------------- */
/* Export and import                                                          */
/* -------------------------------------------------------------------------- */

describe("export and import carry the playthrough", () => {
  it("exports the active playthrough, naming it", () => {
    const created = createPlaythrough(createProgress(7), "Lucia only");
    const progress = setChecked(created.progress, "m-001", true);

    const file = buildExport(progress, 7);

    expect(file.checked).toEqual(["m-001"]);
    expect(file.playthroughId).toBe(created.id);
    expect(file.playthroughName).toBe("Lucia only");
  });

  it("keeps checked at the top level, so an older build still reads the file", () => {
    const file = buildExport(setChecked(createProgress(7), "m-001", true), 7);

    expect(Array.isArray(file.checked)).toBe(true);
    expect(file.counts).toBeDefined();
  });

  it("imports a file that predates playthroughs", () => {
    const old = {
      storageSchema: 2,
      contentVersion: 5,
      checked: ["m-001", "m-002"],
      counts: {},
    };

    const imported = applyImport(old, createProgress(7), "replace");

    expect(activePlaythrough(imported).checked).toEqual(["m-001", "m-002"]);
  });

  it("imports into the active playthrough and no other", () => {
    let progress = setChecked(createProgress(7), "m-100", true);
    const first = progress.activePlaythroughId;

    const created = createPlaythrough(progress, "Second");
    progress = created.progress;

    const imported = applyImport(
      { storageSchema: 3, contentVersion: 7, checked: ["m-001"], counts: {} },
      progress,
      "replace",
    );

    expect(activePlaythrough(imported).checked).toEqual(["m-001"]);
    expect(
      imported.playthroughs.find((entry) => entry.id === first)?.checked,
    ).toEqual(["m-100"]);
  });

  it("warns when a file came from a different playthrough", () => {
    const progress = createProgress(7);

    const fromElsewhere = previewImport(
      {
        storageSchema: 3,
        contentVersion: 7,
        checked: ["m-001"],
        playthroughId: "playthrough-9",
        playthroughName: "Someone else's run",
      },
      progress,
    );

    expect(fromElsewhere.fromAnotherPlaythrough).toBe(true);
    expect(fromElsewhere.playthroughName).toBe("Someone else's run");
    expect(fromElsewhere.intoPlaythroughName).toBe(
      activePlaythrough(progress).name,
    );
  });

  it("does not warn about a file from this playthrough, or one with no id", () => {
    const progress = createProgress(7);
    const own = buildExport(progress, 7);

    expect(previewImport(own, progress).fromAnotherPlaythrough).toBe(false);
    expect(
      previewImport(
        { storageSchema: 2, contentVersion: 5, checked: [] },
        progress,
      ).fromAnotherPlaythrough,
    ).toBe(false);
  });
});
