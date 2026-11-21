/**
 * Applies the SQL migrations in supabase/migrations to a Supabase project.
 *
 *   npm run migrate -- --target staging --dry-run
 *   npm run migrate -- --target staging
 *   npm run migrate -- --target production
 *
 * Deliberately a small script rather than the Supabase CLI: the CLI wants
 * Docker for the local stack and a linked project for `db push`, and all we
 * actually need is "run these files in order, once each, and tell me exactly
 * what happened". Fewer moving parts to misread when something fails.
 *
 * Safety properties, in order of how much they matter:
 *
 *   1. `--target` is required and never defaults. There is no way to hit
 *      production by forgetting a flag.
 *   2. Each file runs inside its own transaction. A failure rolls that file
 *      back, so the schema is never left half-built — which is the state
 *      that makes the next attempt much harder to reason about.
 *   3. Applied files are recorded in `schema_migrations` with a checksum, so
 *      re-running is a no-op and an edited file that has already been applied
 *      is reported rather than silently skipped or re-run.
 *   4. Nothing is ever dropped or deleted. This script only moves forward;
 *      rolling back is a deliberate, human act.
 */

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { Client } from "pg";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const MIGRATIONS_DIR = path.join(ROOT, "supabase", "migrations");

type Target = "staging" | "production";

/* -------------------------------------------------------------------------- */
/* Environment                                                                */
/* -------------------------------------------------------------------------- */

/**
 * Reads .env.local directly. tsx does not load it, and pulling in dotenv for
 * one file would be a dependency for nothing.
 */
function readEnvLocal(): Record<string, string> {
  const file = path.join(ROOT, ".env.local");
  if (!fs.existsSync(file)) {
    fail(".env.local not found. See docs/supabase-setup.md.");
  }

  const env: Record<string, string> = {};
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const match = /^([A-Z][A-Z0-9_]*)=(.*)$/.exec(line.trim());
    if (!match) continue;
    // First occurrence wins, which is what dotenv does.
    if (!(match[1] in env)) env[match[1]] = match[2].trim();
  }
  return env;
}

function connectionStringFor(target: Target): string {
  const env = readEnvLocal();
  const name =
    target === "production" ? "SUPABASE_DB_URL" : "STAGING_SUPABASE_DB_URL";

  const value = env[name];
  if (!value) fail(`${name} is not set in .env.local.`);

  // The mistakes that otherwise surface as a confusing timeout.
  if (value.includes("[YOUR-PASSWORD]")) {
    fail(`${name} still contains the [YOUR-PASSWORD] placeholder.`);
  }
  if (value.includes(":6543/")) {
    fail(
      `${name} points at the transaction pooler (port 6543). Migrations need ` +
        `session-level features, so use the session pooler on 5432.`,
    );
  }

  return value;
}

/* -------------------------------------------------------------------------- */
/* Migration files                                                            */
/* -------------------------------------------------------------------------- */

type Migration = { name: string; sql: string; checksum: string };

function loadMigrations(): Migration[] {
  if (!fs.existsSync(MIGRATIONS_DIR)) fail(`No ${MIGRATIONS_DIR}`);

  return fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((name) => name.endsWith(".sql"))
    // Lexical order, which is why the files are numbered.
    .sort()
    .map((name) => {
      const sql = fs
        .readFileSync(path.join(MIGRATIONS_DIR, name), "utf8")
        .replace(/^﻿/, "");

      return {
        name,
        sql,
        checksum: crypto.createHash("sha256").update(sql).digest("hex"),
      };
    });
}

/* -------------------------------------------------------------------------- */
/* Run                                                                        */
/* -------------------------------------------------------------------------- */

function fail(message: string): never {
  console.error(`\n  ${message}\n`);
  process.exit(1);
}

function parseTarget(): Target {
  const index = process.argv.indexOf("--target");
  const value = index === -1 ? null : process.argv[index + 1];

  if (value !== "staging" && value !== "production") {
    fail(
      "Pass --target staging or --target production. There is no default, so " +
        "production cannot be reached by forgetting a flag.",
    );
  }
  return value;
}

async function main(): Promise<void> {
  const target = parseTarget();
  const dryRun = process.argv.includes("--dry-run");
  const migrations = loadMigrations();

  console.log(`\n  target:     ${target}${dryRun ? "  (dry run)" : ""}`);
  console.log(`  migrations: ${migrations.length} file(s) on disk`);

  const client = new Client({
    connectionString: connectionStringFor(target),
    // Supabase requires TLS. Verification is relaxed because the pooler
    // presents a cert this script has no pinned CA for; the exposure is a
    // one-off admin connection from the maintainer's own machine. To harden
    // it, download the project CA from the dashboard and pass it as `ca`.
    ssl: { rejectUnauthorized: false },
    // Fail fast rather than hanging on an IPv6-only direct connection.
    connectionTimeoutMillis: 15_000,
    statement_timeout: 120_000,
  });

  try {
    await client.connect();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    fail(
      `Could not connect: ${message}\n\n` +
        `  Most likely causes:\n` +
        `    - the connection string is the direct one, which is IPv6-only\n` +
        `    - the database password is wrong or was reset\n` +
        `    - the project is paused (free tier pauses after a week idle)`,
    );
  }

  const server = await client.query<{ version: string; db: string }>(
    "select version() as version, current_database() as db",
  );
  console.log(`  connected:  ${server.rows[0].version.split(" ")[1]}\n`);

  // The ledger. Created outside a migration so it exists before the first one.
  await client.query(`
    create table if not exists schema_migrations (
      name        text primary key,
      checksum    text not null,
      applied_at  timestamptz not null default now()
    )
  `);

  const applied = new Map<string, string>(
    (
      await client.query<{ name: string; checksum: string }>(
        "select name, checksum from schema_migrations",
      )
    ).rows.map((row) => [row.name, row.checksum]),
  );

  let ran = 0;
  let skipped = 0;
  const drifted: string[] = [];

  for (const migration of migrations) {
    const previous = applied.get(migration.name);

    if (previous !== undefined) {
      if (previous !== migration.checksum) {
        // Editing an applied migration is a real problem: the database and
        // the file no longer agree. Reported, never silently re-run.
        drifted.push(migration.name);
        console.log(`  CHANGED  ${migration.name}  (already applied, file edited)`);
      } else {
        skipped += 1;
        console.log(`  skip     ${migration.name}`);
      }
      continue;
    }

    if (dryRun) {
      console.log(`  would run ${migration.name}  (${migration.sql.length} bytes)`);
      ran += 1;
      continue;
    }

    process.stdout.write(`  running  ${migration.name} ... `);

    try {
      await client.query("begin");
      await client.query(migration.sql);
      await client.query(
        "insert into schema_migrations (name, checksum) values ($1, $2)",
        [migration.name, migration.checksum],
      );
      await client.query("commit");
      console.log("ok");
      ran += 1;
    } catch (error) {
      await client.query("rollback").catch(() => undefined);
      console.log("FAILED");

      const message = error instanceof Error ? error.message : String(error);
      const detail = (error as { detail?: string; hint?: string; position?: string });

      console.error(`\n  ${migration.name} failed and was rolled back.`);
      console.error(`  error:    ${message}`);
      if (detail.detail) console.error(`  detail:   ${detail.detail}`);
      if (detail.hint) console.error(`  hint:     ${detail.hint}`);
      if (detail.position) {
        const upto = migration.sql.slice(0, Number(detail.position));
        console.error(`  at line:  ${upto.split("\n").length}`);
      }
      console.error(
        `\n  Nothing from this file was kept, so the schema is unchanged by it.\n`,
      );
      await client.end();
      process.exit(1);
    }
  }

  await client.end();

  console.log(
    `\n  ${dryRun ? "would run" : "applied"} ${ran}, skipped ${skipped}` +
      (drifted.length > 0 ? `, ${drifted.length} changed since applied` : ""),
  );

  if (drifted.length > 0) {
    console.error(
      `\n  These files were edited after being applied:\n` +
        drifted.map((name) => `    - ${name}`).join("\n") +
        `\n\n  The database no longer matches the file. Write a new migration ` +
        `with the change rather than editing an applied one.\n`,
    );
    process.exitCode = 1;
    return;
  }

  console.log("");
}

void main();
