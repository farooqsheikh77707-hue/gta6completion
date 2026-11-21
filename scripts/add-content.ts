/**
 * Bulk-add verified items from a tab-separated file.
 *
 * Entering items by hand means editing a JSON file, appending the id to
 * lib/item-registry.ts, re-snapshotting and bumping the manifest — four places,
 * in the right order, without typos. This does all of it from one line per item,
 * which is what you can realistically type while playing.
 *
 *   npm run add -- drafts/day1.tsv
 *   npm run add -- drafts/day1.tsv --dry-run
 *   npm run add -- drafts/day1.tsv --summary "Chapter 1 confirmed in game"
 *
 * The file is tab-separated with a header row. Required columns:
 *
 *   kind          mission | collectible | activity
 *   group         kebab-case group id, e.g. ch01 or signals
 *   name          the item's display name
 *   verification  confirmed-in-game | officially-confirmed
 *                 | community-reported | unverified
 *
 * Optional columns:
 *
 *   groupName     display name, used only when the group is new
 *   groupRequired true | false | unknown  (only when the group is new)
 *   required      true | false | unknown  (overrides the group for this item)
 *   target        a positive whole number for a requirement counted in units,
 *                 e.g. 200 for "scan 200 vehicles". Leave blank for a plain
 *                 one-tick item.
 *   hint          short location hint, in your own words
 *   notes         short original tip, in your own words
 *   region        region slug
 *   character     character name
 *   spoiler       true | false
 *
 * Re-running the same file is safe: an item whose name already exists in that
 * group is skipped rather than duplicated.
 *
 * It never invents anything. Whatever is not in the file is left unset, and
 * `verification` is whatever you state it is.
 */

import fs from "node:fs";
import path from "node:path";
import process from "node:process";

import { CONFIRMED_STATUSES } from "../lib/types";

const ROOT = process.cwd();
const CONTENT_DIR = path.join(ROOT, "content");
const REGISTRY_FILE = path.join(ROOT, "lib", "item-registry.ts");

type Kind = "mission" | "collectible" | "activity";

const KIND_FILE: Record<Kind, string> = {
  mission: "missions.json",
  collectible: "collectibles.json",
  activity: "activities.json",
};

const KIND_KEY: Record<Kind, "chapters" | "categories"> = {
  mission: "chapters",
  collectible: "categories",
  activity: "categories",
};

const KIND_PREFIX: Record<Kind, string> = {
  mission: "m",
  collectible: "c",
  activity: "a",
};

/**
 * What bulk import accepts. `gameplay-verified` and `disputed` are left out
 * deliberately: both require an evidence claim with a link, which a flat TSV
 * row has nowhere to put. They are set by the evidence hunter, which writes
 * the claim at the same time — see docs/evidence/README.md.
 */
const VERIFICATIONS = [
  "confirmed-in-game",
  "officially-confirmed",
  "community-reported",
  "unverified",
];

type Row = Record<string, string>;

type JsonItem = Record<string, unknown>;
type JsonGroup = {
  id: string;
  name: string;
  requiredFor100?: boolean | null;
  total?: number | null;
  totalConfirmed?: boolean;
  blurb?: string | null;
  items: JsonItem[];
};

function die(message: string, details: string[] = []): never {
  console.error(`\n✗ ${message}\n`);
  for (const line of details) console.error(`  - ${line}`);
  if (details.length > 0) console.error("");
  process.exit(1);
}

function readJson<T>(file: string): T {
  const full = path.join(CONTENT_DIR, file);
  return JSON.parse(
    fs.readFileSync(full, "utf8").replace(/^﻿/, ""),
  ) as T;
}

function writeJson(file: string, value: unknown): void {
  fs.writeFileSync(
    path.join(CONTENT_DIR, file),
    `${JSON.stringify(value, null, 2)}\n`,
    "utf8",
  );
}

function slug(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function parseTsv(text: string): Row[] {
  const lines = text
    .replace(/^﻿/, "")
    .split(/\r?\n/)
    .filter((line) => line.trim() !== "" && !line.startsWith("#"));

  if (lines.length < 2) die("the file needs a header row and at least one item");

  const header = lines[0].split("\t").map((h) => h.trim());

  return lines.slice(1).map((line, index) => {
    const cells = line.split("\t");
    const row: Row = { __line: String(index + 2) };
    header.forEach((key, i) => {
      row[key] = (cells[i] ?? "").trim();
    });
    return row;
  });
}

/** true | false | unknown -> boolean | null | undefined (undefined = inherit) */
function parseTriState(
  value: string | undefined,
  where: string,
  problems: string[],
): boolean | null | undefined {
  if (value === undefined || value === "") return undefined;
  if (value === "true") return true;
  if (value === "false") return false;
  if (value === "unknown") return null;
  problems.push(`${where}: expected true, false or unknown, got "${value}"`);
  return undefined;
}

function main(): void {
  const args = process.argv.slice(2);
  const file = args.find((arg) => !arg.startsWith("--"));
  const dryRun = args.includes("--dry-run");
  const summaryArg = args.indexOf("--summary");
  const summary =
    summaryArg !== -1 ? (args[summaryArg + 1] ?? "") : "";

  if (!file) {
    die("pass the .tsv file to add, e.g. `npm run add -- drafts/day1.tsv`");
  }

  const source = path.isAbsolute(file) ? file : path.join(ROOT, file);
  if (!fs.existsSync(source)) die(`no such file: ${file}`);

  const rows = parseTsv(fs.readFileSync(source, "utf8"));
  const problems: string[] = [];

  // ---- validate every row before touching a single file --------------------

  for (const row of rows) {
    const at = `line ${row.__line}`;

    if (!(row.kind in KIND_FILE)) {
      problems.push(
        `${at}: kind must be mission, collectible or activity (got "${row.kind}")`,
      );
    }
    if (!row.group) problems.push(`${at}: group is required`);
    else if (slug(row.group) !== row.group) {
      problems.push(
        `${at}: group "${row.group}" must be kebab-case (try "${slug(row.group)}")`,
      );
    }
    if (!row.name) problems.push(`${at}: name is required`);
    if (!VERIFICATIONS.includes(row.verification)) {
      problems.push(
        `${at}: verification must be one of ${VERIFICATIONS.join(", ")} (got "${row.verification}")`,
      );
    }
    parseTriState(row.required, `${at}: required`, problems);
    parseTriState(row.groupRequired, `${at}: groupRequired`, problems);
    if (row.spoiler && !["true", "false"].includes(row.spoiler)) {
      problems.push(`${at}: spoiler must be true or false`);
    }
    if (row.target) {
      const target = Number(row.target);
      if (!Number.isInteger(target) || target < 1) {
        problems.push(
          `${at}: target must be a positive whole number (got "${row.target}")`,
        );
      }
    }
  }

  if (problems.length > 0) die("the file has problems", problems);

  // ---- load current content -------------------------------------------------

  const manifest = readJson<{ contentVersion: number; updatedAt: string }>(
    "manifest.json",
  );
  const changelog = readJson<{
    entries: { contentVersion: number; date: string; summary: string }[];
  }>("changelog.json");

  const files = new Map<Kind, Record<string, JsonGroup[]>>();
  for (const kind of Object.keys(KIND_FILE) as Kind[]) {
    files.set(kind, readJson(KIND_FILE[kind]));
  }

  const nextVersion = manifest.contentVersion + 1;
  const today = new Date().toISOString().slice(0, 10);

  const addedIds: string[] = [];
  const createdGroups: string[] = [];
  const skipped: string[] = [];

  // ---- apply ----------------------------------------------------------------

  for (const row of rows) {
    const kind = row.kind as Kind;
    const container = files.get(kind) as Record<string, JsonGroup[]>;
    const groups = container[KIND_KEY[kind]];

    let group = groups.find((candidate) => candidate.id === row.group);

    if (!group) {
      group = {
        id: row.group,
        name: row.groupName || row.group,
        // Unknown unless stated. Never assume a group counts toward 100%.
        requiredFor100: parseTriState(row.groupRequired, "", []) ?? null,
        items: [],
      };
      groups.push(group);
      createdGroups.push(`${kind}/${group.id}`);
    }

    const already = group.items.some(
      (item) =>
        String(item.name).toLowerCase() === row.name.toLowerCase(),
    );
    if (already) {
      skipped.push(`${group.id}: ${row.name}`);
      continue;
    }

    // Ids are permanent, so they are derived from position and never reused.
    const used = new Set(group.items.map((item) => String(item.id)));
    let n = group.items.length + 1;
    let id = "";
    do {
      id = `${KIND_PREFIX[kind]}-${group.id}-${String(n).padStart(3, "0")}`;
      n += 1;
    } while (used.has(id));

    const confirmed = CONFIRMED_STATUSES.includes(
      row.verification as (typeof CONFIRMED_STATUSES)[number],
    );

    const item: JsonItem = {
      id,
      status: "active",
      name: row.name,
      addedIn: nextVersion,
      verification: {
        status: row.verification,
        // The validator requires a date for confirmed items and forbids
        // claiming verification we do not have for the rest.
        verifiedAt: confirmed ? today : null,
      },
    };

    const required = parseTriState(row.required, "", []);
    if (required !== undefined) item.requiredFor100 = required;
    if (row.hint) item.hint = row.hint;
    if (row.notes) item.notes = row.notes;
    if (row.region) item.region = row.region;
    if (row.character) item.character = row.character;
    if (row.spoiler === "true") item.spoiler = true;
    if (row.target) item.target = Number(row.target);
    if (confirmed) item.verifiedIn = nextVersion;

    group.items.push(item);
    addedIds.push(id);
  }

  if (addedIds.length === 0) {
    console.log(
      `Nothing to add — all ${rows.length} rows already exist. Content left unchanged.`,
    );
    return;
  }

  // ---- report ---------------------------------------------------------------

  console.log(`\nAdding ${addedIds.length} item(s) as content version ${nextVersion}:`);
  for (const id of addedIds) console.log(`  + ${id}`);
  if (createdGroups.length > 0) {
    console.log(`\nNew groups: ${createdGroups.join(", ")}`);
    console.log(
      "  Set their requiredFor100 and total/totalConfirmed by hand once you know them.",
    );
  }
  if (skipped.length > 0) {
    console.log(`\nAlready present, skipped (${skipped.length}):`);
    for (const entry of skipped) console.log(`  = ${entry}`);
  }

  if (dryRun) {
    console.log("\n--dry-run: nothing written.\n");
    return;
  }

  // ---- write ----------------------------------------------------------------

  for (const kind of Object.keys(KIND_FILE) as Kind[]) {
    writeJson(KIND_FILE[kind], files.get(kind));
  }

  appendToRegistry(addedIds);

  manifest.contentVersion = nextVersion;
  manifest.updatedAt = today;
  writeJson("manifest.json", manifest);

  changelog.entries.push({
    contentVersion: nextVersion,
    date: today,
    summary:
      summary ||
      `Added ${addedIds.length} verified item${addedIds.length === 1 ? "" : "s"}.`,
  });
  writeJson("changelog.json", changelog);

  console.log(
    `\n✓ Written. Now run:\n` +
      `    npm run registry:snapshot\n` +
      `    npm run validate\n`,
  );
}

/** Append ids to the END of ITEM_REGISTRY, never anywhere else. */
function appendToRegistry(ids: string[]): void {
  const source = fs.readFileSync(REGISTRY_FILE, "utf8");

  const open = source.indexOf("Object.freeze([");
  if (open === -1) die("could not find ITEM_REGISTRY in lib/item-registry.ts");

  const bodyStart = open + "Object.freeze([".length;
  const close = source.indexOf("]);", bodyStart);
  if (close === -1) die("could not find the end of ITEM_REGISTRY");

  const body = source.slice(bodyStart, close).replace(/\s+$/, "");
  const additions = ids.map((id) => `  "${id}",`).join("\n");

  fs.writeFileSync(
    REGISTRY_FILE,
    `${source.slice(0, bodyStart)}${body}\n${additions}\n${source.slice(close)}`,
    "utf8",
  );
}

main();
