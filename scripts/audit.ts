/**
 * Release audit. Checks the invariants that must hold before promoting a
 * build: registry positions, share-link compatibility, the separation of the
 * completion systems, and per-requirement provenance.
 *
 *   npx tsx scripts/audit.ts
 *
 * Read-only. It never writes content, progress or the registry.
 */

import fs from "node:fs";
import path from "node:path";
import process from "node:process";

import { computeCompletion } from "../lib/completion";
import { parseContentBundle, toSlimGroups } from "../lib/content-core";
import type { RawContent } from "../lib/content-core";
import { findIdsMissingFromRegistry, ITEM_REGISTRY } from "../lib/item-registry";
import { evaluateRequirements } from "../lib/requirements";
import {
  decodeSharePayload,
  encodeSharePayload,
  SHARE_VERSION,
} from "../lib/share";
import { isCrossChecked } from "../lib/types";

const ROOT = process.cwd();

function readJson(file: string): unknown {
  return JSON.parse(
    fs
      .readFileSync(path.join(ROOT, "content", file), "utf8")
      .replace(/^﻿/, ""),
  ) as unknown;
}

const raw: RawContent = {
  manifest: readJson("manifest.json"),
  missions: readJson("missions.json"),
  collectibles: readJson("collectibles.json"),
  activities: readJson("activities.json"),
  changelog: readJson("changelog.json"),
  sizes: readJson("sizes.json"),
  sources: readJson("sources.json"),
  requirements: readJson("requirements.json"),
};

const bundle = parseContentBundle(raw);
const requirements = bundle.requirementGroups.flatMap((g) => g.requirements);
const sourceById = new Map(bundle.sources.map((s) => [s.id, s]));

let failures = 0;
function check(label: string, ok: boolean, detail = ""): void {
  if (!ok) failures += 1;
  console.log(`  ${ok ? "PASS" : "FAIL"}  ${label}${detail ? ` — ${detail}` : ""}`);
}

console.log(`\n=== 1. Requirements load and ids are registered ===`);
check("35 requirements loaded", requirements.length === 35, `${requirements.length}`);
check(
  "all active",
  requirements.every((r) => r.status === "active"),
);
const missing = findIdsMissingFromRegistry(
  requirements.map((r) => r.id),
  ITEM_REGISTRY,
);
check("every requirement id is in the registry", missing.length === 0, missing.join(", "));
check(
  "no duplicate requirement ids",
  new Set(requirements.map((r) => r.id)).size === requirements.length,
);

console.log(`\n=== 2. Registry bit positions ===`);
const positions = requirements.map((r) => ({
  id: r.id,
  bit: ITEM_REGISTRY.indexOf(r.id),
}));
console.log(
  `  first: ${positions[0].id} @ ${positions[0].bit}   last: ${
    positions[positions.length - 1].id
  } @ ${positions[positions.length - 1].bit}`,
);
check(
  "positions are contiguous 0..34 in file order",
  positions.every((p, i) => p.bit === i),
);

console.log(`\n=== 3. Share-link compatibility ===`);
// A link made BEFORE any ids existed (registry was empty at contentVersion 1).
const legacy = encodeSharePayload([], []);
if (!legacy.ok) throw new Error("could not build the legacy payload");
const legacyDecoded = decodeSharePayload(
  legacy.payload,
  SHARE_VERSION,
  ITEM_REGISTRY,
);
check(
  "a link made against the empty registry still decodes",
  legacyDecoded.ok,
  legacyDecoded.ok ? `${legacyDecoded.checked.length} ids` : legacyDecoded.reason,
);

const sample = ["r-story", "r-stunts", "r-animals-studied"];
const encoded = encodeSharePayload(sample, ITEM_REGISTRY);
if (!encoded.ok) throw new Error(`encode failed: ${encoded.reason}`);
const decoded = decodeSharePayload(encoded.payload, SHARE_VERSION, ITEM_REGISTRY);
check(
  "round trip returns exactly what went in",
  decoded.ok && [...decoded.checked].sort().join() === [...sample].sort().join(),
  encoded.payload,
);

// Appending future ids must not move existing bits.
const future = [...ITEM_REGISTRY, ...Array.from({ length: 50 }, (_, i) => `future-${i}`)];
const afterAppend = decodeSharePayload(encoded.payload, SHARE_VERSION, future);
check(
  "today's link still decodes after 50 more ids are appended",
  afterAppend.ok &&
    [...afterAppend.checked].sort().join() === [...sample].sort().join(),
);

console.log(`\n=== 4. Completion across states ===`);
const groups = bundle.requirementGroups;
const none = evaluateRequirements(groups, {
  checked: new Set(),
  counts: {},
  storyComplete: false,
});
check("nothing done reads 0 of 35", none.met === 0 && none.total === 35);

const partial = evaluateRequirements(groups, {
  checked: new Set(),
  // one short of each target, plus one exactly met
  counts: { "r-stunts": 299, "r-animals-studied": 100, "r-marked-bills-fenced": 249999 },
  storyComplete: false,
});
check(
  "299 of 300 stunts is not met",
  !partial.groups
    .flatMap((g) => g.requirements)
    .find((r) => r.requirement.id === "r-stunts")!.met,
);
check(
  "$249,999 of $250,000 is not met",
  !partial.groups
    .flatMap((g) => g.requirements)
    .find((r) => r.requirement.id === "r-marked-bills-fenced")!.met,
);
check("exactly 100 of 255 animals is met", partial.met === 1, `${partial.met} met`);

const derived = evaluateRequirements(groups, {
  checked: new Set(),
  counts: {},
  storyComplete: true,
});
check("story completion derives from missions", derived.met === 1);

const overshoot = evaluateRequirements(groups, {
  checked: new Set(),
  counts: { "r-animals-studied": 255 },
  storyComplete: false,
});
const animals = overshoot.groups
  .flatMap((g) => g.requirements)
  .find((r) => r.requirement.id === "r-animals-studied")!;
check(
  "255 of a required 100 stays met and caps the bar at 100%",
  animals.met && animals.percent === 100 && animals.value === 255,
  `value ${animals.value}, percent ${animals.percent}`,
);

const everything = evaluateRequirements(groups, {
  checked: new Set(requirements.filter((r) => r.type === "boolean").map((r) => r.id)),
  counts: Object.fromEntries(
    requirements.filter((r) => r.type !== "boolean").map((r) => [r.id, r.required]),
  ),
  storyComplete: true,
});
check("everything done reads 35 of 35", everything.met === 35);

const unknownTotals = requirements.filter((r) => r.totalAvailable === null && r.type !== "boolean");
check(
  "requirements with an unconfirmed total are still met at their required amount",
  unknownTotals.length > 0 &&
    unknownTotals.every((r) => {
      const state = everything.groups
        .flatMap((g) => g.requirements)
        .find((s) => s.requirement.id === r.id)!;
      return state.met;
    }),
  `${unknownTotals.length} such: ${unknownTotals.map((r) => r.id).join(", ")}`,
);

console.log(`\n=== 5. The completion systems stay separate ===`);
const slim = toSlimGroups(bundle.allGroups);
const atlasBefore = computeCompletion(slim, new Set());
const atlasAfter = computeCompletion(slim, new Set(requirements.map((r) => r.id)));
check(
  "ticking all 35 requirements does not move the Atlas item percentage",
  atlasBefore.percent === atlasAfter.percent &&
    atlasBefore.requiredCompleted === atlasAfter.requiredCompleted,
  `atlas ${atlasAfter.requiredCompleted}/${atlasAfter.requiredEffectiveTotal}`,
);
check(
  "no requirement id appears in the item content",
  findIdsMissingFromRegistry(requirements.map((r) => r.id), bundle.allItemIds)
    .length === requirements.length,
);
check(
  "the requirements summary exposes no blended percentage",
  !("percent" in none) && !("ratio" in none),
);

console.log(`\n=== 6. Provenance per requirement ===`);
const noEvidence = requirements.filter((r) => !r.evidence);
check("every requirement carries an evidence block", noEvidence.length === 0, noEvidence.map((r) => r.id).join(", "));

const danglingSources = requirements.flatMap((r) =>
  (r.evidence?.sources ?? []).filter((id) => !sourceById.has(id)),
);
check("every cited source resolves", danglingSources.length === 0, danglingSources.join(", "));

check(
  "every requirement is cross-checked (agreement >= 3)",
  requirements.every((r) => isCrossChecked(r.evidence)),
);
check(
  "nothing claims to be confirmed in game",
  requirements.every((r) => r.verification.status === "community-reported"),
);

const missingUrl = bundle.sources.filter((s) => !s.url);
check("every source has a URL", missingUrl.length === 0);
const missingAccessed = bundle.sources.filter((s) => !s.accessedAt);
check("every source has an access date", missingAccessed.length === 0);
// A null publication date is a legitimate recorded fact: some pages state no
// date at all. What would be wrong is inferring one from when we read it.
const undated = bundle.sources.filter((s) => s.publishedAt === null);
check(
  "every source records a publication date or an explicit absence",
  bundle.sources.every((s) => "publishedAt" in s),
);
if (undated.length > 0) {
  console.log(
    `  note: ${undated.length} source(s) state no date of their own: ${undated
      .map((s) => s.id)
      .join(", ")}`,
  );
}

const withConflicts = requirements.filter((r) => (r.evidence?.conflicts ?? []).length > 0);
console.log(`  note: ${withConflicts.length} requirement(s) carry a recorded conflict: ${withConflicts.map((r) => r.id).join(", ")}`);

console.log(`\n${failures === 0 ? "✓ all checks passed" : `✗ ${failures} check(s) failed`}\n`);
process.exit(failures === 0 ? 0 : 1);
