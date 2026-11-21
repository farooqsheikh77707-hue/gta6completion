/**
 * Imports the published JSON content into Supabase.
 *
 *   npm run import:dataset -- --target staging --dry-run
 *   npm run import:dataset -- --target staging
 *   npm run import:dataset -- --target production
 *
 * Properties, in the order they matter:
 *
 *   1. IDEMPOTENT. Every write is an upsert keyed on the permanent id, so
 *      running it twice changes nothing the second time. That is what makes
 *      it safe to re-run after a partial failure.
 *   2. NEVER DELETES. A row that has left the content files is left alone.
 *      Removed items arrive with is_removed = true and editorial_status
 *      'archived', which is a tombstone, not a deletion — progress and share
 *      links still reference those ids.
 *   3. VALIDATED FIRST. The content goes through the same Zod parse and the
 *      same cross-file checks the build gate uses. Nothing reaches the
 *      database that would not pass `npm run validate`.
 *   4. REVISIONS RECORDED. Where an existing row's field differs from the
 *      incoming value, the change is written to content_revisions with an
 *      import id, so published facts have a correction history.
 *   5. ONE TRANSACTION. Either the whole import lands or none of it does.
 */

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { Client } from "pg";

import {
  collectContentIssues,
  parseContentBundle,
} from "../lib/content-core";
import type { ContentBundle, RawContent } from "../lib/content-core";
import {
  ENTITY_TYPES,
  entityTypeFor,
  spoilerLevel,
  toCategoryRow,
  toCompletionMethod,
  toDbVerification,
  toEntityRow,
} from "../lib/import-map";

const ROOT = fileURLToPath(new URL("..", import.meta.url));

function fail(message: string): never {
  console.error(`\n  ${message}\n`);
  process.exit(1);
}

function arg(name: string): string | null {
  const index = process.argv.indexOf(`--${name}`);
  return index === -1 ? null : (process.argv[index + 1] ?? null);
}

/* -------------------------------------------------------------------------- */
/* Content                                                                    */
/* -------------------------------------------------------------------------- */

function loadBundle(dir: string): ContentBundle {
  const read = (file: string): unknown =>
    JSON.parse(
      fs.readFileSync(path.join(ROOT, dir, file), "utf8").replace(/^﻿/, ""),
    ) as unknown;

  const raw: RawContent = {
    manifest: read("manifest.json"),
    missions: read("missions.json"),
    collectibles: read("collectibles.json"),
    activities: read("activities.json"),
    catalogue: read("catalogue.json"),
    changelog: read("changelog.json"),
    sizes: read("sizes.json"),
    sources: read("sources.json"),
    requirements: read("requirements.json"),
    trophies: read("trophies.json"),
    regions: read("regions.json"),
  };

  const bundle = parseContentBundle(raw);

  const issues = collectContentIssues(bundle);
  if (issues.length > 0) {
    fail(
      `Content has ${issues.length} cross-file issue(s); refusing to import:\n` +
        issues.map((issue) => `    - ${issue}`).join("\n"),
    );
  }

  return bundle;
}

function readEnvLocal(): Record<string, string> {
  const file = path.join(ROOT, ".env.local");
  if (!fs.existsSync(file)) fail(".env.local not found.");

  const env: Record<string, string> = {};
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const match = /^([A-Z][A-Z0-9_]*)=(.*)$/.exec(line.trim());
    if (match && !(match[1] in env)) env[match[1]] = match[2].trim();
  }
  return env;
}

/* -------------------------------------------------------------------------- */
/* Upsert helper                                                              */
/* -------------------------------------------------------------------------- */

type Counts = { inserted: number; updated: number; unchanged: number };

class Importer {
  readonly counts = new Map<string, Counts>();
  readonly revisions: string[] = [];

  constructor(
    private readonly client: Client,
    private readonly importId: string,
    private readonly dryRun: boolean,
  ) {}

  private bump(table: string, kind: keyof Counts): void {
    const current =
      this.counts.get(table) ?? { inserted: 0, updated: 0, unchanged: 0 };
    current[kind] += 1;
    this.counts.set(table, current);
  }

  /**
   * Upserts one row and records a revision per changed field.
   *
   * Reads the existing row first rather than relying on a bare upsert,
   * because "what changed" is the thing worth recording and an upsert alone
   * cannot tell you.
   */
  async upsert(
    table: string,
    key: string,
    row: Record<string, unknown>,
  ): Promise<void> {
    const columns = Object.keys(row);
    const existing = await this.client.query(
      `select ${columns.map((c) => `"${c}"`).join(", ")} from ${table} where ${key} = $1`,
      [row[key]],
    );

    if (existing.rows.length > 0) {
      const before = existing.rows[0] as Record<string, unknown>;
      const changed = columns.filter(
        (column) =>
          column !== key &&
          JSON.stringify(normalise(before[column])) !==
            JSON.stringify(normalise(row[column])),
      );

      if (changed.length === 0) {
        this.bump(table, "unchanged");
        return;
      }

      if (!this.dryRun) {
        await this.client.query(
          `update ${table} set ${changed
            .map((c, i) => `"${c}" = $${i + 2}`)
            .join(", ")} where ${key} = $1`,
          [row[key], ...changed.map((c) => row[c])],
        );

        for (const column of changed) {
          await this.client.query(
            `insert into content_revisions
               (entity_id, table_name, field, old_value, new_value, import_id)
             values ($1, $2, $3, $4, $5, $6)`,
            [
              String(row[key]),
              table,
              column,
              JSON.stringify(before[column] ?? null),
              JSON.stringify(row[column] ?? null),
              this.importId,
            ],
          );
        }
      }

      this.revisions.push(
        `${table}/${String(row[key])}: ${changed.join(", ")}`,
      );
      this.bump(table, "updated");
      return;
    }

    if (!this.dryRun) {
      await this.client.query(
        `insert into ${table} (${columns.map((c) => `"${c}"`).join(", ")})
         values (${columns.map((_, i) => `$${i + 1}`).join(", ")})`,
        columns.map((c) => row[c]),
      );
    }
    this.bump(table, "inserted");
  }
}

/**
 * Postgres returns arrays and dates in forms that need levelling before they
 * can be compared with the incoming JSON.
 *
 * Dates use the LOCAL calendar parts, not `toISOString()`. The driver hands
 * back a `DATE` as local midnight, so converting to UTC shifts it backwards a
 * day in any positive offset — in UTC+5, a stored 2026-11-20 came back as
 * "2026-11-19" and every source looked changed on every import. That wrote 14
 * spurious revision rows per run and would have buried real corrections in
 * noise.
 */
function normalise(value: unknown): unknown {
  if (value instanceof Date) {
    const year = value.getFullYear();
    const month = String(value.getMonth() + 1).padStart(2, "0");
    const day = String(value.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }
  if (Array.isArray(value)) return value.map(String);
  if (value === undefined) return null;
  return value;
}

/* -------------------------------------------------------------------------- */
/* Import                                                                     */
/* -------------------------------------------------------------------------- */

async function main(): Promise<void> {
  const target = arg("target");
  if (target !== "staging" && target !== "production") {
    fail("Pass --target staging or --target production. There is no default.");
  }

  const dryRun = process.argv.includes("--dry-run");
  const dir = arg("dir") ?? "content";
  const bundle = loadBundle(dir);

  const importId = `${new Date().toISOString()}-${crypto
    .randomBytes(4)
    .toString("hex")}`;

  console.log(`\n  target:    ${target}${dryRun ? "  (dry run)" : ""}`);
  console.log(`  source:    /${dir}  (content version ${bundle.manifest.contentVersion})`);
  console.log(`  import id: ${importId}\n`);

  const env = readEnvLocal();
  const name =
    target === "production" ? "SUPABASE_DB_URL" : "STAGING_SUPABASE_DB_URL";
  if (!env[name]) fail(`${name} is not set in .env.local.`);

  const client = new Client({
    connectionString: env[name],
    ssl: { rejectUnauthorized: false },
    connectionTimeoutMillis: 15_000,
    statement_timeout: 300_000,
  });

  await client.connect();
  const io = new Importer(client, importId, dryRun);

  try {
    await client.query("begin");

    // --- reference data -------------------------------------------------
    for (const type of ENTITY_TYPES) {
      await io.upsert("entity_types", "id", type);
    }

    for (const region of bundle.regions) {
      await io.upsert("regions", "id", {
        id: region.id,
        name: region.name,
        slug: region.id,
      });
    }

    for (const source of bundle.sources) {
      await io.upsert("sources", "id", {
        id: source.id,
        name: source.name,
        url: source.url,
        accessed_at: source.accessedAt,
        // publishedAt is null where the page states no date; recording the
        // absence is the point, so it is carried through as null.
        notes:
          source.publishedAt === null
            ? "Source states no publication date."
            : `Source states a publication date of ${source.publishedAt}.`,
      });
    }

    // --- groups and items ----------------------------------------------
    for (const group of bundle.allGroups) {
      await io.upsert("categories", "id", toCategoryRow(group));
    }

    for (const group of bundle.allGroups) {
      let sequence = 0;

      for (const item of group.items) {
        sequence += 1;
        await io.upsert("entities", "id", toEntityRow(item, group));

        if (group.kind === "chapter") {
          await io.upsert("missions", "entity_id", {
            entity_id: item.id,
            chapter_id: group.id,
            // A suggested order: sources report the real order varies.
            sequence,
            character: item.character,
            required_for_100: item.requiredFor100,
            is_missable: item.missable !== null,
            missable_locked_after: item.missable?.lockedAfter ?? null,
            // Three-valued: null means sources disagree.
            missable_permanent: item.missable?.permanent ?? null,
            missable_do_before: item.missable?.doBefore ?? null,
            missable_alternative: item.missable?.alternative ?? null,
          });
        }

        if (group.kind === "activity") {
          await io.upsert("activities", "entity_id", {
            entity_id: item.id,
            giver: item.giver,
            trophy_id: null,
            strand: group.name,
          });
        }
      }
    }

    // --- collectible and catalogue sets ---------------------------------
    // The group itself is a trackable thing with a total, so it gets an
    // entity row of its own alongside its category row.
    for (const group of bundle.allGroups) {
      if (group.kind !== "collectible" && group.kind !== "catalogue") continue;

      await io.upsert("entities", "id", {
        id: `set-${group.id}`,
        slug: `set-${group.id}`,
        name: group.name,
        alternative_names: [],
        entity_type: entityTypeFor(group),
        category_id: group.id,
        description: group.blurb,
        region_ids: [],
        spoiler_level: spoilerLevel(false),
        // The set is a container; its members are what you tick.
        is_trackable: false,
        editorial_status: "published",
        verification_status: toDbVerification(
          "community-reported",
          group.evidence?.agreement ?? 0,
        ),
        verified_at: null,
        verified_in: null,
        agreement: group.evidence?.agreement ?? 0,
        conflicts: group.evidence?.conflicts ?? [],
        is_removed: false,
        removed_reason: null,
      });

      await io.upsert("collectible_sets", "entity_id", {
        entity_id: `set-${group.id}`,
        // Null stays null: an unconfirmed total is not a zero.
        total_available: group.total,
        total_confirmed: group.totalConfirmed,
        tracked_via: null,
      });
    }

    // --- requirements ---------------------------------------------------
    for (const rgroup of bundle.requirementGroups) {
      await io.upsert("categories", "id", {
        id: rgroup.id,
        entity_type: "mission",
        name: rgroup.name,
        slug: rgroup.id,
        blurb: rgroup.blurb,
      });

      for (const requirement of rgroup.requirements) {
        await io.upsert("completion_requirements", "id", {
          id: requirement.id,
          scope: "official_100",
          method: toCompletionMethod(requirement.type),
          group_id: rgroup.id,
          name: requirement.name,
          required: String(requirement.required),
          total_available:
            requirement.totalAvailable === null
              ? null
              : String(requirement.totalAvailable),
          unlock_note: requirement.unlockNote,
          derived_from: requirement.derivedFrom,
          // Stays null: the weighting is disputed and unproven.
          weight_percent: null,
          weight_source_count: null,
          editorial_status:
            requirement.status === "removed" ? "archived" : "published",
          verification_status: toDbVerification(
            requirement.verification.status as never,
            requirement.evidence?.agreement ?? 0,
          ),
          agreement: requirement.evidence?.agreement ?? 0,
          conflicts: requirement.evidence?.conflicts ?? [],
        });
      }
    }

    // --- trophies -------------------------------------------------------
    await io.upsert("categories", "id", {
      id: "trophies",
      entity_type: "achievement",
      name: "Trophies",
      slug: "trophies",
      blurb: "Platform trophies and achievements, tracked separately.",
    });

    for (const trophy of bundle.trophies) {
      await io.upsert("entities", "id", {
        id: trophy.id,
        slug: trophy.id,
        name: trophy.name,
        alternative_names: [],
        entity_type: "achievement",
        category_id: "trophies",
        description: trophy.requirement,
        region_ids: [],
        // Hidden trophies are story beats, so they are spoiler-sensitive.
        spoiler_level: spoilerLevel(trophy.hidden),
        is_trackable: true,
        editorial_status: trophy.status === "removed" ? "archived" : "published",
        verification_status: toDbVerification(
          trophy.verification.status as never,
          trophy.evidence?.agreement ?? 0,
        ),
        verified_at: trophy.verification.verifiedAt,
        verified_in: trophy.verifiedIn,
        agreement: trophy.evidence?.agreement ?? 0,
        conflicts: trophy.evidence?.conflicts ?? [],
        is_removed: trophy.status === "removed",
        removed_reason: null,
      });

      await io.upsert("achievements", "entity_id", {
        entity_id: trophy.id,
        tier: trophy.tier,
        is_hidden: trophy.hidden,
        requirement: trophy.requirement,
      });
    }

    // --- evidence claims ------------------------------------------------
    // One row per (entity, field, source), which is what the unique
    // constraint expects. Existence and the figures are separate claims.
    const claims: {
      entity_id: string;
      field: string;
      source_id: string;
      status: string;
      note: string | null;
    }[] = [];

    const knownSources = new Set(bundle.sources.map((s) => s.id));

    for (const group of bundle.allGroups) {
      for (const item of group.items) {
        if (item.status !== "active") continue;
        for (const sourceId of item.evidence?.sources ?? []) {
          if (!knownSources.has(sourceId)) continue;
          claims.push({
            entity_id: item.id,
            field: "existence",
            source_id: sourceId,
            status: toDbVerification(
              item.verification.status,
              item.evidence?.agreement ?? 0,
            ),
            note: null,
          });
        }
      }
    }

    for (const trophy of bundle.trophies) {
      if (trophy.status !== "active") continue;
      for (const sourceId of trophy.evidence?.sources ?? []) {
        if (!knownSources.has(sourceId)) continue;
        claims.push({
          entity_id: trophy.id,
          field: "existence",
          source_id: sourceId,
          status: toDbVerification(
            trophy.verification.status as never,
            trophy.evidence?.agreement ?? 0,
          ),
          note: null,
        });
      }
      for (const sourceId of trophy.missable?.evidence?.sources ?? []) {
        if (!knownSources.has(sourceId)) continue;
        claims.push({
          entity_id: trophy.id,
          field: "missability",
          source_id: sourceId,
          // A disputed missability claim is recorded as disputed, not as the
          // trophy's own status.
          status: trophy.missable?.permanent === null ? "disputed" : "reported",
          note: trophy.missable?.dispute ?? null,
        });
      }
    }

    for (const claim of claims) {
      if (dryRun) continue;
      await client.query(
        `insert into evidence_claims (entity_id, field, source_id, status, note)
         values ($1, $2, $3, $4, $5)
         on conflict (entity_id, field, source_id) do update
           set status = excluded.status, note = excluded.note`,
        [claim.entity_id, claim.field, claim.source_id, claim.status, claim.note],
      );
    }

    if (dryRun) {
      await client.query("rollback");
      console.log("  rolled back (dry run)\n");
    } else {
      await client.query("commit");
    }

    // --- report ---------------------------------------------------------
    console.log("  table                      inserted  updated  unchanged");
    console.log("  " + "-".repeat(55));
    for (const [table, c] of [...io.counts.entries()].sort()) {
      console.log(
        `  ${table.padEnd(26)} ${String(c.inserted).padStart(8)} ${String(
          c.updated,
        ).padStart(8)} ${String(c.unchanged).padStart(10)}`,
      );
    }
    console.log(`\n  evidence claims: ${claims.length}`);

    if (io.revisions.length > 0) {
      console.log(`\n  ${io.revisions.length} field change(s) recorded:`);
      for (const line of io.revisions.slice(0, 15)) console.log(`    ${line}`);
      if (io.revisions.length > 15) {
        console.log(`    ... and ${io.revisions.length - 15} more`);
      }
    }
    console.log("");
  } catch (error) {
    await client.query("rollback").catch(() => undefined);
    const message = error instanceof Error ? error.message : String(error);
    const extra = error as { detail?: string; hint?: string; code?: string };
    console.error(`\n  Import failed and was rolled back. Nothing was written.`);
    console.error(`  error:  ${extra.code ?? ""} ${message}`);
    if (extra.detail) console.error(`  detail: ${extra.detail}`);
    if (extra.hint) console.error(`  hint:   ${extra.hint}`);
    console.error("");
    process.exitCode = 1;
  } finally {
    await client.end();
  }
}

void main();
