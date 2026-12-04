/**
 * The data quality report (spec 18.4).
 *
 *   npm run data-quality          # writes docs/data-quality-report.md
 *   npm run data-quality -- --check   # exits non-zero if any problem is found
 *
 * Every number here is computed from the content files. Nothing is
 * hand-maintained, so the report cannot drift from the data it describes —
 * which is the whole point of generating it rather than writing it.
 *
 * The checks are deliberately split into PROBLEMS, which should be fixed, and
 * GAPS, which are honest absences: a null total where no source states one is
 * correct, not a defect, and reporting it as one would push someone toward
 * inventing a number.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { collectContentIssues, parseContentBundle } from "../lib/content-core";
import type { ContentBundle, RawContent } from "../lib/content-core";
import { buildSearchIndex } from "../lib/search-index";
import { isConfirmed, isCrossChecked } from "../lib/types";
import type { VerificationStatus } from "../lib/types";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const CONTENT_DIR = path.join(ROOT, "content");
const OUT_FILE = path.join(ROOT, "docs", "data-quality-report.md");

function readJson(file: string): unknown {
  return JSON.parse(
    fs.readFileSync(path.join(CONTENT_DIR, file), "utf8").replace(/^﻿/, ""),
  ) as unknown;
}

function loadBundle(): ContentBundle {
  const raw: RawContent = {
    manifest: readJson("manifest.json"),
    missions: readJson("missions.json"),
    collectibles: readJson("collectibles.json"),
    activities: readJson("activities.json"),
    catalogue: readJson("catalogue.json"),
    changelog: readJson("changelog.json"),
    sizes: readJson("sizes.json"),
    sources: readJson("sources.json"),
    requirements: readJson("requirements.json"),
    trophies: readJson("trophies.json"),
    regions: readJson("regions.json"),
    cards: readJson("cards.json"),
    vehicles: readJson("vehicles.json"),
  };

  return parseContentBundle(raw);
}

type Row = { check: string; count: number; detail: string };

function main(): void {
  const checkOnly = process.argv.includes("--check");
  const bundle = loadBundle();

  const groups = bundle.allGroups;
  const items = groups.flatMap((group) => group.items);
  const active = items.filter((item) => item.status === "active");
  const requirements = bundle.requirementGroups.flatMap(
    (group) => group.requirements,
  );
  const activeRequirements = requirements.filter(
    (entry) => entry.status === "active",
  );
  const trophies = bundle.trophies.filter((entry) => entry.status === "active");
  const sourceIds = new Set(bundle.sources.map((entry) => entry.id));

  /* ---------------------------------------------------------------- */
  /* Problems: things that should be fixed                            */
  /* ---------------------------------------------------------------- */

  const problems: Row[] = [];

  const add = (check: string, offenders: string[]) => {
    problems.push({
      check,
      count: offenders.length,
      detail: offenders.slice(0, 8).join(", ") || "—",
    });
  };

  const crossFile = collectContentIssues(bundle);
  problems.push({
    check: "Cross-file issues (duplicate ids, dangling references)",
    count: crossFile.length,
    detail: crossFile.slice(0, 4).join(" | ") || "—",
  });

  // Duplicate ids across every entity class at once: an id must be unique
  // site-wide, because progress and share links key on it.
  const allIds = [
    ...items.map((entry) => entry.id),
    ...requirements.map((entry) => entry.id),
    ...trophies.map((entry) => entry.id),
    ...groups.map((entry) => entry.id),
  ];
  const seen = new Set<string>();
  const duplicated = new Set<string>();
  for (const id of allIds) {
    if (seen.has(id)) duplicated.add(id);
    seen.add(id);
  }
  add("Duplicate ids site-wide", [...duplicated]);

  add(
    "Items citing a source that does not exist",
    active
      .filter((item) =>
        (item.evidence?.sources ?? []).some((id) => !sourceIds.has(id)),
      )
      .map((item) => item.id),
  );

  add(
    "Agreement higher than the number of sources cited",
    active
      .filter(
        (item) =>
          item.evidence !== null &&
          item.evidence.agreement > item.evidence.sources.length,
      )
      .map((item) => item.id),
  );

  add(
    "Active items with no verification status",
    active.filter((item) => !item.verification?.status).map((item) => item.id),
  );

  add(
    "Marked confirmed but with no verifiedAt date",
    active
      .filter(
        (item) =>
          isConfirmed(item.verification.status) &&
          !item.verification.verifiedAt,
      )
      .map((item) => item.id),
  );

  add(
    "gameplay-verified with no supporting evidence claim",
    active
      .filter(
        (item) =>
          item.verification.status === "gameplay-verified" &&
          (item.evidence?.claims ?? []).filter((claim) => !claim.contradicts)
            .length === 0,
      )
      .map((item) => item.id),
  );

  add(
    "Evidence claims with no link to the original",
    active
      .filter((item) =>
        (item.evidence?.claims ?? []).some(
          (claim) => !/^https?:\/\//.test(claim.url),
        ),
      )
      .map((item) => item.id),
  );

  // Locations the map would never show must never be in the bundle's public
  // projection. A non-zero count here is a leak, not a gap.
  add(
    "Locations outside the publicly visible accuracies",
    active
      .filter((item) =>
        item.locations.some(
          (location) =>
            !["exact", "high", "approximate"].includes(location.accuracy),
        ),
      )
      .map((item) => item.id),
  );

  add(
    "Coordinates outside the 0-1 atlas range",
    active
      .filter((item) =>
        item.locations.some(
          (location) =>
            location.x < 0 || location.x > 1 || location.y < 0 || location.y > 1,
        ),
      )
      .map((item) => item.id),
  );

  add(
    "Categories tracked via a requirement that does not exist",
    groups
      .filter(
        (group) =>
          group.trackedVia !== null &&
          !activeRequirements.some((entry) => entry.id === group.trackedVia),
      )
      .map((group) => group.id),
  );

  add(
    "Count requirements with a non-positive required amount",
    activeRequirements
      .filter((entry) => entry.type !== "boolean" && entry.required <= 0)
      .map((entry) => entry.id),
  );

  // `total` is the figure sources agree on. Items with `requiredFor100: null`
  // are entries only one source treats as belonging here, carried so they are
  // visible without affecting the percentage — so they are expected to sit
  // ABOVE the agreed total and are excluded from this comparison. Counting
  // them would flag the mission chapters, where that is exactly the design.
  add(
    "Totals lower than the number of agreed items entered",
    groups
      .filter((group) => {
        const agreed = group.items.filter(
          (item) => item.status === "active" && item.requiredFor100 !== null,
        ).length;
        return group.total !== null && agreed > group.total;
      })
      .map((group) => group.id),
  );

  add(
    "Item-less categories claiming a confirmed total",
    groups
      .filter(
        (group) =>
          group.totalConfirmed &&
          !group.items.some((item) => item.status === "active"),
      )
      .map((group) => group.id),
  );

  add(
    "Sources with no URL or no access date",
    bundle.sources
      .filter((entry) => !entry.url || !entry.accessedAt)
      .map((entry) => entry.id),
  );

  add(
    "Trophies with no tier",
    trophies.filter((entry) => !entry.tier).map((entry) => entry.id),
  );

  /* ---------------------------------------------------------------- */
  /* Gaps: honest absences, reported but not failures                 */
  /* ---------------------------------------------------------------- */

  const gaps: Row[] = [
    {
      check: "Categories with no confirmed total",
      count: groups.filter((group) => !group.totalConfirmed).length,
      detail: "Correct where no source states one",
    },
    {
      check: "Items with requiredFor100 not yet known",
      count: active.filter((item) => item.requiredFor100 === null).length,
      detail:
        "Excluded from the percentage and flagged. These sit above a group's agreed total on purpose",
    },
    {
      check: "Items with no location",
      count: active.filter((item) => item.locations.length === 0).length,
      detail: "No verified positions are published yet",
    },
    {
      check: "Items with no writing of our own",
      count: active.filter((item) => !item.hint?.trim() && !item.notes?.trim())
        .length,
      detail: "Blocks a category page from being indexed",
    },
    {
      check: "Trophies with no stated unlock condition",
      count: trophies.filter((entry) => !entry.requirement?.trim()).length,
      detail: "No source states one; left null rather than guessed",
    },
    {
      check: "Requirement groups with no weighting",
      count: bundle.requirementGroups.filter(
        (group) => group.weightPercent === null,
      ).length,
      detail: "Deliberate: the weighting is disputed and unproven",
    },
    {
      check: "Entities carrying a recorded conflict",
      count:
        active.filter((item) => (item.evidence?.conflicts.length ?? 0) > 0)
          .length +
        activeRequirements.filter(
          (entry) => (entry.evidence?.conflicts.length ?? 0) > 0,
        ).length,
      detail: "Published as a disagreement rather than resolved",
    },
    {
      check: "Published walkthroughs",
      count: active.filter((item) => item.walkthrough).length,
      detail: "None: we have not played through and no source publishes steps",
    },
  ];

  /* ---------------------------------------------------------------- */
  /* Evidence standing                                                */
  /* ---------------------------------------------------------------- */

  function standing(
    entities: readonly {
      verification: { status: string };
      evidence: { agreement: number } | null;
    }[],
  ) {
    let confirmed = 0;
    let crossChecked = 0;
    let single = 0;
    let none = 0;

    for (const entity of entities) {
      if (isConfirmed(entity.verification.status as VerificationStatus)) {
        confirmed += 1;
      } else if (isCrossChecked(entity.evidence as never)) crossChecked += 1;
      else if ((entity.evidence?.agreement ?? 0) > 0) single += 1;
      else none += 1;
    }

    return { confirmed, crossChecked, single, none };
  }

  const totalProblems = problems.reduce((sum, row) => sum + row.count, 0);

  if (checkOnly) {
    for (const row of problems) {
      if (row.count > 0) console.log(`${row.count}\t${row.check}: ${row.detail}`);
    }
    console.log(
      totalProblems === 0
        ? "Data quality: no problems found."
        : `Data quality: ${totalProblems} problem(s).`,
    );
    if (totalProblems > 0) process.exitCode = 1;
    return;
  }

  const lines: string[] = [];
  const push = (line = "") => lines.push(line);

  push("# Data quality report");
  push();
  push(
    `Generated by \`npm run data-quality\` from content version ` +
      `**${bundle.manifest.contentVersion}**, updated ${bundle.manifest.updatedAt}. ` +
      `Do not edit by hand — regenerate it.`,
  );
  push();
  push(
    totalProblems === 0
      ? "**No problems found.**"
      : `**${totalProblems} problem(s) found.** See the table below.`,
  );
  push();

  push("## Inventory");
  push();
  push("| | Count |");
  push("| --- | --- |");
  push(`| Groups | ${groups.length} |`);
  push(`| Active items | ${active.length} |`);
  push(`| Removed items (tombstones) | ${items.length - active.length} |`);
  push(`| Requirements | ${activeRequirements.length} |`);
  push(`| Trophies | ${trophies.length} |`);
  push(`| Sources | ${bundle.sources.length} |`);
  push(`| Regions | ${bundle.regions.length} |`);
  push(`| Searchable documents | ${buildSearchIndex(bundle).length} |`);
  push();

  push("## Problems");
  push();
  push("Each of these should be zero. Anything else is a defect.");
  push();
  push("| Check | Count | Examples |");
  push("| --- | --- | --- |");
  for (const row of problems) {
    push(`| ${row.check} | **${row.count}** | ${row.detail} |`);
  }
  push();

  push("## Gaps");
  push();
  push(
    "Honest absences, not defects. A null total where no source states one " +
      "is the correct value, and treating it as a problem would push someone " +
      "toward inventing a number.",
  );
  push();
  push("| Check | Count | Note |");
  push("| --- | --- | --- |");
  for (const row of gaps) {
    push(`| ${row.check} | ${row.count} | ${row.detail} |`);
  }
  push();

  push("## Evidence standing");
  push();
  push("| | Confirmed by us | Cross-checked | Single-sourced | No evidence |");
  push("| --- | --- | --- | --- | --- |");
  for (const [label, entities] of [
    ["Items", active],
    ["Requirements", activeRequirements],
    ["Trophies", trophies],
  ] as const) {
    const row = standing(entities as never);
    push(
      `| ${label} | ${row.confirmed} | ${row.crossChecked} | ${row.single} | ${row.none} |`,
    );
  }
  push();
  push(
    "Cross-checked means three or more publications state the same figure. " +
      "It is **not** three independent investigations: independent origin is " +
      "not established for any source we have only read.",
  );
  push();

  fs.writeFileSync(OUT_FILE, lines.join("\n"), "utf8");
  console.log(
    `Wrote ${path.relative(ROOT, OUT_FILE)} — ${totalProblems} problem(s).`,
  );
  if (totalProblems > 0) process.exitCode = 1;
}

main();
