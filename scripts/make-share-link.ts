/**
 * Dev helper: print a share payload built from the dev fixtures, so the
 * /share page and /api/og can be exercised without a browser.
 *
 * Usage: tsx scripts/make-share-link.ts [count]
 */

import fs from "node:fs";
import path from "node:path";
import process from "node:process";

import { parseContentBundle } from "../lib/content-core";
import type { RawContent } from "../lib/content-core";
import { composeRegistry, ITEM_REGISTRY } from "../lib/item-registry";
import { buildSharePath, encodeSharePayload } from "../lib/share";

const ROOT = process.cwd();

const read = (file: string): unknown =>
  JSON.parse(
    fs.readFileSync(path.join(ROOT, file), "utf8").replace(/^﻿/, ""),
  ) as unknown;

const raw: RawContent = {
  manifest: read("content/manifest.json"),
  missions: read("fixtures/missions.json"),
  collectibles: read("fixtures/collectibles.json"),
  activities: read("fixtures/activities.json"),
  changelog: read("content/changelog.json"),
  sizes: read("content/sizes.json"),
};

const bundle = parseContentBundle(raw);
const registry = composeRegistry(ITEM_REGISTRY, bundle.allItemIds);

const activeIds = bundle.allGroups.flatMap((group) =>
  group.items.filter((item) => item.status === "active").map((item) => item.id),
);

const count = Number(process.argv[2] ?? "6");
const checked = activeIds.slice(0, Number.isFinite(count) ? count : 6);

const encoded = encodeSharePayload(checked, registry);
if (!encoded.ok) {
  console.error(`encoding failed: ${encoded.reason}`);
  process.exit(1);
}

console.log(`registry:  ${registry.length} ids`);
console.log(`checked:   ${encoded.encodedCount} (${checked.join(", ")})`);
console.log(`payload:   ${encoded.payload}`);
console.log(`path:      ${buildSharePath(encoded.payload)}`);
