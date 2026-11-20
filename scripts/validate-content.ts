/**
 * Build gate. Runs as `prebuild`, so malformed content can never reach
 * production.
 *
 * It checks, in order:
 *   1. no dev fixture item has leaked into /content
 *   2. every file matches its Zod schema
 *   3. cross-file rules (duplicate ids, totals, version bounds, references)
 *   4. every content id is in the append-only item registry
 *   5. the registry has not shrunk or reordered against its committed snapshot
 *
 * Exits non-zero with every problem listed, so one run tells you everything.
 */

import fs from "node:fs";
import path from "node:path";
import process from "node:process";

import {
  collectContentIssues,
  ContentValidationError,
  findFixtureItemIds,
  parseContentBundle,
} from "../lib/content-core";
import type { RawContent } from "../lib/content-core";
import {
  checkRegistryAgainstSnapshot,
  findIdsMissingFromRegistry,
  ITEM_REGISTRY,
} from "../lib/item-registry";

const ROOT = process.cwd();
const CONTENT_DIR = path.join(ROOT, "content");
const SNAPSHOT_FILE = path.join(ROOT, "lib", "registry-snapshot.json");

function readJson(file: string): unknown {
  const full = path.join(CONTENT_DIR, file);
  try {
    // Strip a UTF-8 BOM: several Windows editors add one when saving JSON,
    // and JSON.parse rejects it with a message that explains nothing.
    return JSON.parse(
      fs.readFileSync(full, "utf8").replace(/^﻿/, ""),
    ) as unknown;
  } catch (error) {
    fail([
      `could not read content/${file}: ${
        error instanceof Error ? error.message : String(error)
      }`,
    ]);
  }
}

function fail(issues: string[]): never {
  console.error("\n✗ Content validation failed\n");
  for (const issue of issues) console.error(`  - ${issue}`);
  console.error("");
  process.exit(1);
}

function main(): void {
  const raw: RawContent = {
    manifest: readJson("manifest.json"),
    missions: readJson("missions.json"),
    collectibles: readJson("collectibles.json"),
    activities: readJson("activities.json"),
    changelog: readJson("changelog.json"),
    sizes: readJson("sizes.json"),
    sources: readJson("sources.json"),
    requirements: readJson("requirements.json"),
    trophies: readJson("trophies.json"),
    // Every content file belongs here. A file left out is a file the build
    // gate does not check: it parses with an empty default instead, so a
    // broken schema or a dangling reference inside it reaches production
    // unnoticed. This list and lib/content.ts must stay in step.
    regions: readJson("regions.json"),
    catalogue: readJson("catalogue.json"),
  };

  // 1. No fake data in production content, ever.
  const fixtures = findFixtureItemIds(raw);
  if (fixtures.length > 0) {
    fail([
      `fixture items found in /content: ${fixtures.join(", ")}`,
      `Placeholder data belongs in /fixtures and is only loaded with USE_FIXTURES=1 in development.`,
    ]);
  }

  // 2. Schemas.
  let bundle;
  try {
    bundle = parseContentBundle(raw);
  } catch (error) {
    if (error instanceof ContentValidationError) fail(error.issues);
    throw error;
  }

  const issues: string[] = [];

  // 3. Cross-file rules.
  issues.push(...collectContentIssues(bundle));

  // 4. Registry membership.
  const missing = findIdsMissingFromRegistry(
    [...bundle.allItemIds, ...bundle.allRequirementIds],
    ITEM_REGISTRY,
  );
  if (missing.length > 0) {
    issues.push(
      `these content ids are not in lib/item-registry.ts: ${missing.join(", ")}`,
      `Append them to the end of ITEM_REGISTRY (never insert or reorder), then run \`npm run registry:snapshot\`.`,
    );
  }

  // 5. Registry is append-only against the committed snapshot.
  let snapshotIds: string[] = [];
  try {
    const snapshot = JSON.parse(fs.readFileSync(SNAPSHOT_FILE, "utf8")) as {
      ids?: unknown;
    };
    if (!Array.isArray(snapshot.ids)) {
      issues.push(`lib/registry-snapshot.json has no "ids" array`);
    } else {
      snapshotIds = snapshot.ids.filter(
        (id): id is string => typeof id === "string",
      );
    }
  } catch (error) {
    issues.push(
      `could not read lib/registry-snapshot.json: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }

  const registryCheck = checkRegistryAgainstSnapshot(
    ITEM_REGISTRY,
    snapshotIds,
  );
  issues.push(...registryCheck.errors);

  if (issues.length > 0) fail(issues);

  const activeItems = bundle.allGroups.reduce(
    (acc, group) =>
      acc + group.items.filter((item) => item.status === "active").length,
    0,
  );
  const appended = ITEM_REGISTRY.length - snapshotIds.length;

  const activeRequirements = bundle.requirementGroups.reduce(
    (acc, group) =>
      acc +
      group.requirements.filter((requirement) => requirement.status === "active")
        .length,
    0,
  );

  console.log(
    `✓ Content valid — contentVersion ${bundle.manifest.contentVersion}, ` +
      `${bundle.allGroups.length} groups, ${activeItems} active items, ` +
      `${activeRequirements} requirements, ` +
      `${bundle.trophies.filter((t) => t.status === "active").length} trophies, ` +
      `${bundle.sources.length} sources, ` +
      `${ITEM_REGISTRY.length} registry ids` +
      (appended > 0 ? ` (${appended} appended since the snapshot)` : ""),
  );
}

main();
