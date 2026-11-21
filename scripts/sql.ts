/**
 * Runs a SQL file or an inline statement against a target project.
 *
 *   npm run sql -- --target staging --file scripts/sql/probe.sql
 *   npm run sql -- --target staging --query "select 1"
 *
 * For diagnostics and for the row-level-security tests, which need to run
 * statements as different roles and check that the wrong ones are refused.
 * Deliberately separate from the migration runner: this one does not record
 * anything and makes no claim to be repeatable.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { Client } from "pg";

const ROOT = fileURLToPath(new URL("..", import.meta.url));

function fail(message: string): never {
  console.error(`\n  ${message}\n`);
  process.exit(1);
}

function arg(name: string): string | null {
  const index = process.argv.indexOf(`--${name}`);
  return index === -1 ? null : (process.argv[index + 1] ?? null);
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

async function main(): Promise<void> {
  const target = arg("target");
  if (target !== "staging" && target !== "production") {
    fail("Pass --target staging or --target production.");
  }

  const file = arg("file");
  const query = arg("query");
  if (!file && !query) fail("Pass --file <path> or --query <sql>.");

  const sql = file
    ? fs.readFileSync(path.join(ROOT, file), "utf8").replace(/^﻿/, "")
    : (query as string);

  const env = readEnvLocal();
  const name =
    target === "production" ? "SUPABASE_DB_URL" : "STAGING_SUPABASE_DB_URL";
  const connectionString = env[name];
  if (!connectionString) fail(`${name} is not set.`);

  const client = new Client({
    connectionString,
    ssl: { rejectUnauthorized: false },
    connectionTimeoutMillis: 15_000,
    statement_timeout: 60_000,
  });

  // RAISE NOTICE is how the RLS tests report PASS/FAIL, so these have to be
  // surfaced rather than swallowed.
  client.on("notice", (notice) => {
    console.log(`  NOTICE: ${notice.message ?? ""}`);
  });

  await client.connect();

  try {
    // `simple` protocol so a file with several statements works, and so the
    // results of each come back separately.
    const results = await client.query({ text: sql, rowMode: "array" as never });
    const list = Array.isArray(results) ? results : [results];

    for (const result of list) {
      const typed = result as unknown as {
        command?: string;
        rowCount: number | null;
        fields?: { name: string }[];
        rows: unknown[][];
      };

      if (typed.fields && typed.fields.length > 0 && typed.rows.length > 0) {
        console.log(`\n  ${typed.fields.map((f) => f.name).join(" | ")}`);
        console.log(`  ${"-".repeat(40)}`);
        for (const row of typed.rows) {
          console.log(`  ${row.map((v) => String(v ?? "")).join(" | ")}`);
        }
      } else {
        console.log(`  ${typed.command ?? "ok"} (${typed.rowCount ?? 0} rows)`);
      }
    }
    console.log("");
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const extra = error as { detail?: string; hint?: string; code?: string };
    console.error(`\n  ERROR ${extra.code ?? ""}: ${message}`);
    if (extra.detail) console.error(`  detail: ${extra.detail}`);
    if (extra.hint) console.error(`  hint:   ${extra.hint}`);
    console.error("");
    process.exitCode = 1;
  } finally {
    await client.end();
  }
}

void main();
