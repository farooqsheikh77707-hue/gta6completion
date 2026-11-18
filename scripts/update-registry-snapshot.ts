/**
 * Accept a deliberate append to the item registry.
 *
 * Run this only after adding ids to the END of ITEM_REGISTRY. It refuses to
 * write a snapshot that would record a shrink or a reorder, because share
 * links decode by position and existing positions can never change.
 */

import fs from "node:fs";
import path from "node:path";
import process from "node:process";

import {
  checkRegistryAgainstSnapshot,
  findDuplicateRegistryIds,
  ITEM_REGISTRY,
} from "../lib/item-registry";

const SNAPSHOT_FILE = path.join(process.cwd(), "lib", "registry-snapshot.json");

const NOTE =
  "Committed snapshot of lib/item-registry.ts. tests/registry.test.ts fails if ITEM_REGISTRY shrinks or reorders against this. Regenerate with `npm run registry:snapshot` only after a deliberate append.";

function main(): void {
  let previous: string[] = [];
  try {
    const parsed = JSON.parse(fs.readFileSync(SNAPSHOT_FILE, "utf8")) as {
      ids?: unknown;
    };
    if (Array.isArray(parsed.ids)) {
      previous = parsed.ids.filter((id): id is string => typeof id === "string");
    }
  } catch {
    console.log("No readable snapshot found; writing a fresh one.");
  }

  const duplicates = findDuplicateRegistryIds(ITEM_REGISTRY);
  if (duplicates.length > 0) {
    console.error(
      `✗ Refusing to write: registry contains duplicate ids: ${duplicates.join(", ")}`,
    );
    process.exit(1);
  }

  const check = checkRegistryAgainstSnapshot(ITEM_REGISTRY, previous);
  if (!check.ok) {
    console.error("✗ Refusing to write the snapshot:\n");
    for (const error of check.errors) console.error(`  - ${error}`);
    console.error(
      "\nThe registry is append-only. Restore the removed or reordered ids first.",
    );
    process.exit(1);
  }

  fs.writeFileSync(
    SNAPSHOT_FILE,
    `${JSON.stringify({ note: NOTE, ids: [...ITEM_REGISTRY] }, null, 2)}\n`,
    "utf8",
  );

  const appended = ITEM_REGISTRY.length - previous.length;
  console.log(
    `✓ Snapshot updated — ${ITEM_REGISTRY.length} ids (${appended} appended).`,
  );
}

main();
