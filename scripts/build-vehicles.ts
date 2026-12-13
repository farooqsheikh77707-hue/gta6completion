/**
 * Turns data/vehicles/*.csv into content/vehicles.json.
 *
 * Same shape as scripts/build-cards.ts and for the same reasons: the CSVs are
 * the source of truth and stay in the repo, the generated file is never
 * hand-edited, and everything the script knows that the CSVs do not — what a
 * host is called, which tab is which — sits in an explicit table rather than
 * in a regex.
 *
 * It refuses to write a file it cannot vouch for. It fails when:
 *
 *   - the base row count is not 277, or a tab's count disagrees with the
 *     breakdown already published in content/collectibles.json
 *   - a standout names a base model that does not exist
 *   - a source host has no label in GUIDE_LABELS
 *   - two vehicles in the same tab would get the same slug
 *   - a status value is not one we know
 *
 * The tab check is the one worth having. The site has published "277 base
 * models, Cars 157, Service 47, Bikes 29, Watercraft 28, Aircraft 16" from
 * three checklists. This dataset arrived from a different direction — 277
 * individually named vehicles — and agrees on every one of those figures.
 * That agreement is now a build gate rather than a lucky observation.
 *
 * Run: npm run build:vehicles
 */

import fs from "node:fs";
import path from "node:path";
import process from "node:process";

const ROOT = process.cwd();
const CSV_DIR = path.join(ROOT, "data", "vehicles");
const OUT_FILE = path.join(ROOT, "content", "vehicles.json");
const CATALOGUE_FILE = path.join(ROOT, "content", "catalogue.json");

/* -------------------------------------------------------------------------- */
/* Tables the CSVs do not carry                                               */
/* -------------------------------------------------------------------------- */

/**
 * What each publication is called, keyed by host. A host with no entry fails
 * the build: an unlabelled source renders as a bare domain, and a reader
 * deciding whether to drive across the map deserves to know whose claim it is.
 */
const GUIDE_LABELS: Record<string, string> = {
  "allthings.how": "All Things How",
  "gameta.gg": "Gameta",
  "gta6gang.com": "GTA6 Gang",
  "techwiser.com": "TechWiser",
  "www.ofzenandcomputing.com": "Of Zen and Computing",
  "gta6info.app": "GTA6 Info",
  "gtabay.com": "GTABay",
  "showgamer.com": "ShowGamer",
  "prodigygamers.com": "Prodigy Gamers",
  "www.gamebrief.net": "GameBrief",
  "gtascoop.com": "GTAScoop",
  "conquestcapped.com": "Conquest Capped",
  "www.redbull.com": "Red Bull",
  "libertycity.net": "LibertyCity",
  "cybersport.metaratings.ru": "Cybersport",
  "viceboard.com": "ViceBoard",
  "www.gtabase.com": "GTABase",
  "www.theclick.gg": "The Click",
};

/** CSV tab -> the slug and name this site uses. */
const TABS: Record<string, { slug: string; name: string }> = {
  Cars: { slug: "cars", name: "Cars" },
  Bikes: { slug: "bikes", name: "Bikes" },
  Watercraft: { slug: "watercraft", name: "Watercraft" },
  Aircraft: { slug: "aircraft", name: "Aircraft" },
  Service: { slug: "service", name: "Service vehicles" },
};

/**
 * The breakdown rows in content/collectibles.json this script checks itself
 * against. Keyed by CSV tab.
 */
const BREAKDOWN_NAMES: Record<string, string> = {
  Cars: "Cars",
  Bikes: "Bikes",
  Watercraft: "Watercraft",
  Aircraft: "Aircraft",
  Service: "Service vehicles",
};

const AGREEMENT: Record<string, string> = {
  verified_3plus: "three-plus",
  two_sources: "two",
  one_source: "one",
  conflict: "conflict",
};

/** `where_status` adds one value the agreement scale does not have. */
const NOT_REPORTED = "not_reported";

/* -------------------------------------------------------------------------- */
/* CSV                                                                        */
/* -------------------------------------------------------------------------- */

/** RFC 4180 reader. Same one as scripts/build-cards.ts. */
function parseCsv(text: string): Record<string, string>[] {
  const clean = text.replace(/^﻿/, "").replace(/\r\n/g, "\n");
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;

  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i];

    if (quoted) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          quoted = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      quoted = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }

  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  const [header, ...body] = rows;
  if (!header) return [];

  return body
    .filter((cells) => cells.some((cell) => cell.trim() !== ""))
    .map((cells) => {
      const record: Record<string, string> = {};
      header.forEach((key, index) => {
        record[key] = (cells[index] ?? "").trim();
      });
      return record;
    });
}

function readCsv(name: string): Record<string, string>[] {
  return parseCsv(fs.readFileSync(path.join(CSV_DIR, name), "utf8"));
}

function readJson<T>(file: string): T {
  return JSON.parse(fs.readFileSync(file, "utf8").replace(/^﻿/, "")) as T;
}

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

const problems: string[] = [];
const problem = (message: string) => problems.push(message);

function slugify(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/&/g, " and ")
    .replace(/['"$.!?]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function splitUrls(value: string): string[] {
  return value
    .split("|")
    .map((part) => part.trim())
    .filter((part) => part !== "");
}

function hostOf(url: string): string | null {
  try {
    return new URL(url).host;
  } catch {
    return null;
  }
}

type GuideRegistry = Map<
  string,
  { id: string; host: string; label: string; url: string }
>;

function toGuideIds(
  urls: string[],
  registry: GuideRegistry,
  where: string,
): string[] {
  const ids: string[] = [];

  for (const url of urls) {
    const host = hostOf(url);
    if (host === null) {
      problem(`${where}: "${url}" is not a URL`);
      continue;
    }

    const label = GUIDE_LABELS[host];
    if (label === undefined) {
      problem(
        `${where}: no label for host "${host}". Add it to GUIDE_LABELS in scripts/build-vehicles.ts.`,
      );
      continue;
    }

    // Id from the label, not the host: slugifying a host drops the dot and
    // turns "allthings.how" into "allthingshow".
    const id = slugify(label);
    const existing = registry.get(id);
    if (existing === undefined) {
      registry.set(id, { id, host, label, url: `https://${host}/` });
    } else if (existing.host !== host) {
      problem(
        `hosts "${existing.host}" and "${host}" share the label "${label}"; give one a distinct label`,
      );
    }
    if (!ids.includes(id)) ids.push(id);
  }

  return ids;
}

/** Maker, then model, then year. See the note on `base` in the output. */
function compareVehicles(a: BaseVehicle, b: BaseVehicle): number {
  return (
    (a.manufacturer ?? "").localeCompare(b.manufacturer ?? "") ||
    a.model.localeCompare(b.model) ||
    (a.modelYear ?? "").localeCompare(b.modelYear ?? "")
  );
}

/** The list name, with any "(1 guide)" qualifier taken off the end. */
function requestName(raw: string): string {
  return raw.replace(/\s*\(1 guide\)\s*$/, "").trim();
}

function agreementOf(raw: string, where: string, field: string): string | null {
  if (raw === "" || raw === NOT_REPORTED) return null;
  const value = AGREEMENT[raw];
  if (value === undefined) {
    problem(`${where}: unknown ${field} "${raw}"`);
    return null;
  }
  return value;
}

/* -------------------------------------------------------------------------- */
/* Build                                                                      */
/* -------------------------------------------------------------------------- */

type BaseVehicle = {
  slug: string;
  name: string;
  manufacturer: string | null;
  model: string;
  modelYear: string | null;
  tab: string;
  gameClass: string;
  availability: string;
  /** "Randy's Wish List", "Moses request", "Military" and the like. */
  request: string | null;
  /** True where only one guide puts it on that list. */
  requestSoleSource: boolean;
  nameAgreement: string;
  nameGuides: string[];
  /** Where it has been seen, when any guide has said. */
  whereFound: string | null;
  whereAgreement: string | null;
  whereNote: string | null;
  whereGuides: string[];
};

/**
 * The Spanish for a CSV column, falling back to the English beside it.
 *
 * The twin of the same helper in build-cards.ts. The English column is left
 * untouched: it is the wording the cited guides support, and it is what the
 * later English routes will read rather than having to re-derive it.
 *
 * `availability` is deliberately not routed through this. Its seven values are
 * compared in application code (`vehicle.availability !== "Base game"`), and
 * two of them — "Ultimate Edition", "Vintage Vice City Pack" — are product
 * names. Translating the stored value would invert those comparisons and
 * rename a product; the Spanish for it is a display label in ui.json instead.
 */
function es(row: Record<string, string>, column: string): string {
  const spanish = row[`${column}_es`];
  if (spanish !== undefined && spanish.trim() !== "") return spanish;
  return row[column] ?? "";
}

type StandoutVehicle = {
  slug: string;
  name: string;
  /** The base model it is a one-off of. Null where the year variant is unclear. */
  baseModel: string | null;
  baseSlug: string | null;
  tab: string;
  gameClass: string | null;
  manufacturer: string | null;
  area: string | null;
  location: string | null;
  access: string | null;
  availability: string;
  nameAgreement: string;
  locationAgreement: string | null;
  locationGuides: string[];
  guides: string[];
  note: string | null;
};

function main(): void {
  const baseRows = readCsv("base.csv");
  const standoutRows = readCsv("standout.csv");

  if (baseRows.length !== 277) {
    problem(`expected 277 base vehicles, found ${baseRows.length}`);
  }

  /* The figures the site already publishes, from the catalogue breakdown. */
  type Catalogue = {
    categories: {
      id: string;
      total: number | null;
      breakdown?: { name: string; total: number | null; role?: string | null }[];
    }[];
  };
  const vehiclesCategory = readJson<Catalogue>(CATALOGUE_FILE).categories.find(
    (category) => category.id === "vehicles",
  );
  if (!vehiclesCategory) {
    problem(`content/catalogue.json has no "vehicles" category to check against`);
  }

  const publishedClass = new Map<string, number | null>();
  for (const part of vehiclesCategory?.breakdown ?? []) {
    publishedClass.set(part.name, part.total);
  }

  const guides: GuideRegistry = new Map();
  const base: BaseVehicle[] = [];
  const bySlug = new Map<string, BaseVehicle>();
  const byName = new Map<string, BaseVehicle>();

  for (const row of baseRows) {
    const tab = TABS[row.tab];
    if (tab === undefined) {
      problem(`base.csv: unknown tab "${row.tab}" on "${row.name}"`);
      continue;
    }

    const where = `vehicle "${row.name}"`;

    const nameAgreement = agreementOf(row.name_status, where, "name_status");
    if (nameAgreement === null) {
      problem(`${where}: no name_status, so we cannot say how attested it is`);
      continue;
    }

    const vehicle: BaseVehicle = {
      slug: slugify(row.name),
      name: row.name,
      manufacturer: row.manufacturer === "" ? null : row.manufacturer,
      model: row.model,
      modelYear: row.model_year === "" ? null : row.model_year,
      tab: tab.slug,
      gameClass: row.game_class,
      availability: row.availability === "" ? "Base game" : row.availability,
      /*
       * "Randy's Wish List (1 guide)" is a list name with an agreement level
       * stapled to the end of it. Split, so a filter for Randy's list finds
       * all 22 cars and the 9 single-sourced ones are marked rather than
       * either hidden or quietly promoted.
       */
      request: row.requests === "" ? null : requestName(row.requests),
      requestSoleSource: row.requests.includes("(1 guide)"),
      nameAgreement,
      nameGuides: toGuideIds(splitUrls(row.source_urls), guides, where),
      whereFound: row.where_found === "" ? null : es(row, "where_found"),
      whereAgreement: agreementOf(row.where_status, where, "where_status"),
      whereNote:
        es(row, "where_notes") === "" ? null : es(row, "where_notes"),
      whereGuides: toGuideIds(
        splitUrls(row.where_sources),
        guides,
        `${where} location`,
      ),
    };

    if (vehicle.nameGuides.length === 0) {
      problem(`${where}: no usable source URL for the name`);
    }

    // A location with nobody behind it is a claim with no author.
    if (vehicle.whereFound !== null && vehicle.whereGuides.length === 0) {
      problem(`${where}: has a reported location but no source for it`);
    }
    if (vehicle.whereFound === null && vehicle.whereAgreement !== null) {
      problem(`${where}: has a where_status but no location text`);
    }

    if (bySlug.has(vehicle.slug)) {
      problem(`duplicate vehicle slug "${vehicle.slug}"`);
    }
    bySlug.set(vehicle.slug, vehicle);
    byName.set(vehicle.name, vehicle);
    base.push(vehicle);
  }

  /* Tab counts against what the site already publishes. */
  for (const [csvTab, breakdownName] of Object.entries(BREAKDOWN_NAMES)) {
    const built = base.filter((vehicle) => vehicle.tab === TABS[csvTab].slug).length;
    const published = publishedClass.get(breakdownName);

    if (published === undefined) {
      problem(
        `the vehicles breakdown has no "${breakdownName}" row to check the ${built} ${csvTab} against`,
      );
    } else if (published !== null && published !== built) {
      problem(
        `${csvTab}: content/collectibles.json says ${published}, the CSV has ${built}`,
      );
    }
  }

  /* Standouts. */
  const standout: StandoutVehicle[] = [];
  const standoutSlugs = new Set<string>();

  for (const row of standoutRows) {
    const tab = TABS[row.tab];
    if (tab === undefined) {
      problem(`standout.csv: unknown tab "${row.tab}" on "${row.name}"`);
      continue;
    }

    const where = `standout "${row.name}"`;

    const nameAgreement = agreementOf(row.name_status, where, "name_status");
    if (nameAgreement === null) {
      problem(`${where}: no name_status`);
      continue;
    }

    let baseSlug: string | null = null;
    if (row.base_model !== "") {
      const parent = byName.get(row.base_model);
      if (!parent) {
        problem(
          `${where}: names base model "${row.base_model}", which is not one of the 277`,
        );
      } else {
        baseSlug = parent.slug;
      }
    }

    const slug = slugify(row.name);
    if (standoutSlugs.has(slug)) {
      problem(`duplicate standout slug "${slug}"`);
    }
    standoutSlugs.add(slug);

    const entry: StandoutVehicle = {
      slug,
      name: row.name,
      baseModel: row.base_model === "" ? null : row.base_model,
      baseSlug,
      tab: tab.slug,
      gameClass: row.game_class === "" ? null : row.game_class,
      manufacturer: row.manufacturer === "" ? null : row.manufacturer,
      area: row.area === "" ? null : row.area,
      location:
        row.location_en === ""
          ? null
          : row.location_es?.trim()
            ? row.location_es
            : row.location_en,
      access: es(row, "access") === "" ? null : es(row, "access"),
      availability: row.availability === "" ? "World" : row.availability,
      nameAgreement,
      locationAgreement: agreementOf(
        row.location_status,
        where,
        "location_status",
      ),
      locationGuides: toGuideIds(
        splitUrls(row.location_sources),
        guides,
        `${where} location`,
      ),
      guides: toGuideIds(splitUrls(row.source_urls), guides, where),
      note: es(row, "notes") === "" ? null : es(row, "notes"),
    };

    if (entry.location !== null && entry.locationGuides.length === 0) {
      problem(`${where}: has a location but no source for it`);
    }

    standout.push(entry);
  }

  const out = {
    builtAt: new Date().toISOString().slice(0, 10),
    note:
      "Every vehicle in GTA 6's Progress menu: the 277 base models that count " +
      "toward 100%, and the standout one-offs that do not. Generated from " +
      "data/vehicles/*.csv by scripts/build-vehicles.ts — edit the CSVs, " +
      "never this file.",
    /*
     * Reader-facing: this prints on /vehiculos. The `note` above does not —
     * it is a message to whoever edits the CSVs.
     */
    provenance:
      "Los nombres y las clases están recopilados de las guías publicadas que " +
      "figuran en `guides`, y se acreditan vehículo por vehículo. " +
      "`nameAgreement` registra cuántas de ellas escriben el mismo nombre, y " +
      "nada de esto da por hecho que trabajaran por separado. Las apariciones " +
      "solo están donde una guía ha publicado una: 215 de los 277 modelos " +
      "base no tienen ninguna, y lo dicen en vez de rellenarlo a ojo.",
    guides: [...guides.values()].sort((a, b) => a.id.localeCompare(b.id)),
    classes: Object.values(TABS).map((tab) => ({
      slug: tab.slug,
      name: tab.name,
      total: base.filter((vehicle) => vehicle.tab === tab.slug).length,
    })),
    /*
     * Sorted by maker and model, not by the display name.
     *
     * The game's names start with the model year — "'20 Declasse Impaler" —
     * so sorting on the name alone files every year-prefixed vehicle under
     * an apostrophe and puts the two Buffalos at opposite ends of the list.
     * Somebody looking up a Declasse Impaler expects it under D, with its
     * year variants together.
     */
    base: base.slice().sort(compareVehicles),
    standout: standout.slice().sort((a, b) => a.name.localeCompare(b.name)),
  };

  if (problems.length > 0) {
    console.error("\n✗ Vehicle build failed\n");
    for (const issue of problems) console.error(`  - ${issue}`);
    console.error("");
    process.exit(1);
  }

  fs.writeFileSync(OUT_FILE, `${JSON.stringify(out, null, 2)}\n`, "utf8");

  const located = out.base.filter((v) => v.whereFound !== null).length;
  console.log(
    `✓ content/vehicles.json — ${out.base.length} base models, ` +
      `${out.standout.length} standouts, ${out.guides.length} guides, ` +
      `${located} base models with a reported spawn`,
  );

  // Not an error: the figure we publish for standouts came from one guide and
  // this dataset names one more. Said here so the mismatch is noticed rather
  // than discovered on the page.
  const publishedStandout = publishedClass.get("Standout vehicles (do not count)");
  if (publishedStandout != null && publishedStandout !== out.standout.length) {
    console.log(
      `  note: the catalogue breakdown says ${publishedStandout} standouts; ` +
        `this dataset names ${out.standout.length}.`,
    );
  }

}

main();
