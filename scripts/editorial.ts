/**
 * The editorial report: what needs work, and what is pretending to be solid.
 *
 * The specification puts this behind an admin UI at /admin, backed by Postgres
 * with revision history and a review queue. There is no database wired up, so
 * the parts that do not need one are here instead, against the content files:
 * duplicate detection, an evidence and verification breakdown, the thin pages,
 * and what is blocking each page from being indexed.
 *
 * This is the half of the CMS that actually changes decisions. CRUD, uploads
 * and the review queue need the database and object storage, and are not
 * faked here.
 *
 *   npm run editorial
 *   npm run editorial -- --json
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  collectContentIssues,
  parseContentBundle,
} from "../lib/content-core";
import type { ContentBundle, RawContent } from "../lib/content-core";
import {
  catalogueGroupIsIndexable,
  groupIsIndexable,
  missionsPageIsIndexable,
  requirementsPageIsIndexable,
  trophiesPageIsIndexable,
} from "../lib/indexable";
import { buildSearchIndex } from "../lib/search-index";
import { isConfirmed, isCrossChecked } from "../lib/types";
import type { TrackedGroup, VerificationStatus } from "../lib/types";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const CONTENT_DIR = path.join(ROOT, "content");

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

/* -------------------------------------------------------------------------- */
/* Duplicate detection                                                        */
/* -------------------------------------------------------------------------- */

/**
 * Two entities with the same name are usually one entity entered twice. Names
 * are compared normalised, so "Cocaine Flamingos" and "cocaine flamingos"
 * count as the same, but a real pair of same-named things in different
 * categories is reported rather than merged — that is a judgement call, not
 * something a script should make.
 */
function findDuplicateNames(bundle: ContentBundle) {
  const byName = new Map<string, { id: string; where: string }[]>();

  const add = (name: string, id: string, where: string) => {
    const key = name.trim().toLowerCase().replace(/\s+/g, " ");
    const list = byName.get(key) ?? [];
    list.push({ id, where });
    byName.set(key, list);
  };

  for (const group of bundle.allGroups) {
    for (const item of group.items) {
      if (item.status !== "active") continue;
      add(item.name, item.id, group.name);
    }
  }
  for (const group of bundle.requirementGroups) {
    for (const requirement of group.requirements) {
      if (requirement.status !== "active") continue;
      add(requirement.name, requirement.id, "requirements");
    }
  }
  for (const trophy of bundle.trophies) {
    if (trophy.status !== "active") continue;
    add(trophy.name, trophy.id, "trophies");
  }

  return [...byName.entries()]
    .filter(([, entries]) => entries.length > 1)
    .map(([name, entries]) => ({ name, entries }));
}

/* -------------------------------------------------------------------------- */
/* Evidence standing                                                          */
/* -------------------------------------------------------------------------- */

type Standing = {
  confirmed: number;
  crossChecked: number;
  single: number;
  none: number;
};

function standingOf(
  entities: readonly {
    verification: { status: string };
    evidence: { agreement: number } | null;
  }[],
): Standing {
  const standing: Standing = {
    confirmed: 0,
    crossChecked: 0,
    single: 0,
    none: 0,
  };

  for (const entity of entities) {
    if (isConfirmed(entity.verification.status as VerificationStatus)) {
      standing.confirmed += 1;
    } else if (isCrossChecked(entity.evidence as never)) {
      standing.crossChecked += 1;
    } else if ((entity.evidence?.agreement ?? 0) > 0) {
      standing.single += 1;
    } else {
      standing.none += 1;
    }
  }

  return standing;
}

/* -------------------------------------------------------------------------- */
/* Report                                                                     */
/* -------------------------------------------------------------------------- */

function indexBlockers(bundle: ContentBundle) {
  const rows: { page: string; indexable: boolean; reason: string }[] = [];

  const push = (page: string, decision: { indexable: boolean; reason: string }) =>
    rows.push({ page, ...decision });

  push(
    "/gta-6-100-percent-completion",
    requirementsPageIsIndexable(bundle.requirementGroups),
  );
  push("/missions", missionsPageIsIndexable(bundle.missions));
  push("/trophies", trophiesPageIsIndexable(bundle.trophies));

  for (const group of bundle.collectibles) {
    push(`/collectibles/${group.slug}`, groupIsIndexable(group));
  }
  for (const group of bundle.catalogue) {
    push(`/catalogue/${group.slug}`, catalogueGroupIsIndexable(group));
  }

  return rows;
}

/** A group with items but nothing of ours written against any of them. */
function undocumentedGroups(bundle: ContentBundle): TrackedGroup[] {
  return bundle.allGroups.filter((group) => {
    const active = group.items.filter((item) => item.status === "active");
    if (active.length === 0) return false;

    return active.every((item) => !item.hint?.trim() && !item.notes?.trim());
  });
}

function main(): void {
  const asJson = process.argv.includes("--json");
  const bundle = loadBundle();

  const activeItems = bundle.allGroups
    .flatMap((group) => group.items)
    .filter((item) => item.status === "active");
  const activeRequirements = bundle.requirementGroups
    .flatMap((group) => group.requirements)
    .filter((requirement) => requirement.status === "active");
  const activeTrophies = bundle.trophies.filter(
    (trophy) => trophy.status === "active",
  );

  const report = {
    contentVersion: bundle.manifest.contentVersion,
    updatedAt: bundle.manifest.updatedAt,
    issues: collectContentIssues(bundle),
    counts: {
      groups: bundle.allGroups.length,
      activeItems: activeItems.length,
      requirements: activeRequirements.length,
      trophies: activeTrophies.length,
      sources: bundle.sources.length,
      searchDocuments: buildSearchIndex(bundle).length,
      groupsWithNoItems: bundle.allGroups.filter(
        (group) => !group.items.some((item) => item.status === "active"),
      ).length,
    },
    standing: {
      items: standingOf(activeItems),
      requirements: standingOf(activeRequirements),
      trophies: standingOf(activeTrophies),
    },
    duplicateNames: findDuplicateNames(bundle),
    undocumentedGroups: undocumentedGroups(bundle).map((group) => group.id),
    walkthroughs: activeItems.filter((item) => item.walkthrough).length,
    locations: activeItems.filter((item) => item.locations.length > 0).length,
    indexing: indexBlockers(bundle),
  };

  if (asJson) {
    console.log(JSON.stringify(report, null, 2));
    return;
  }

  console.log(
    `\nEditorial report — content version ${report.contentVersion}, updated ${report.updatedAt}\n`,
  );

  console.log("Counts");
  for (const [key, value] of Object.entries(report.counts)) {
    console.log(`  ${key.padEnd(20)} ${value}`);
  }

  console.log("\nEvidence standing");
  for (const [what, standing] of Object.entries(report.standing)) {
    console.log(
      `  ${what.padEnd(14)} confirmed ${standing.confirmed}, cross-checked ${standing.crossChecked}, ` +
        `single-sourced ${standing.single}, no evidence ${standing.none}`,
    );
  }

  console.log("\nIndexing");
  for (const row of report.indexing) {
    console.log(
      `  ${row.indexable ? "INDEX " : "noindex"} ${row.page.padEnd(42)} ${row.reason}`,
    );
  }

  if (report.duplicateNames.length > 0) {
    console.log("\nPossible duplicates");
    for (const duplicate of report.duplicateNames) {
      console.log(
        `  "${duplicate.name}" — ${duplicate.entries
          .map((entry) => `${entry.id} (${entry.where})`)
          .join(", ")}`,
      );
    }
  } else {
    console.log("\nPossible duplicates: none");
  }

  if (report.undocumentedGroups.length > 0) {
    console.log(
      `\nGroups with items but no writing of ours: ${report.undocumentedGroups.join(", ")}`,
    );
  }

  console.log(
    `\nWalkthroughs published: ${report.walkthroughs}` +
      `\nItems with a location:   ${report.locations}`,
  );

  if (report.issues.length > 0) {
    console.log("\nCross-file issues");
    for (const issue of report.issues) console.log(`  - ${issue}`);
    process.exitCode = 1;
    return;
  }

  console.log("\nNo cross-file issues.\n");
}

main();
