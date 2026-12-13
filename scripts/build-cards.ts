/**
 * Turns the three card CSVs in data/cards/ into content/cards.json.
 *
 * The CSVs are the source of truth and stay in the repo, so this is
 * re-runnable and the generated file is never hand-edited. Everything the
 * script knows that the CSVs do not — what a host is called, which set name is
 * ours, which mission names give the story away — lives in an explicit table
 * below rather than in a regex, so adding a source is a visible decision.
 *
 * It refuses to write a file it cannot vouch for. Specifically it fails when:
 *
 *   - the row count is not 480, or a set's row count disagrees with the total
 *     already published in content/collectibles.json
 *   - a set name in the CSV is not one of our eighteen
 *   - a source host has no label in GUIDE_LABELS
 *   - two cards in a set would get the same slug
 *   - a price is not a plain number
 *
 * The per-set count check is the important one. The site has published "18
 * sets, 480 cards" for weeks, derived from four guides. This data arrived from
 * a different direction entirely — 480 individual card rows — and agrees set
 * for set. That agreement is worth keeping as a build gate rather than a
 * one-off observation, because the next CSV revision could quietly disagree.
 *
 * Run: npm run build:cards
 */

import fs from "node:fs";
import path from "node:path";
import process from "node:process";

const ROOT = process.cwd();
const CSV_DIR = path.join(ROOT, "data", "cards");
const OUT_FILE = path.join(ROOT, "content", "cards.json");
const COLLECTIBLES_FILE = path.join(ROOT, "content", "collectibles.json");
const MISSIONS_FILE = path.join(ROOT, "content", "missions.json");

/* -------------------------------------------------------------------------- */
/* Tables the CSVs do not carry                                               */
/* -------------------------------------------------------------------------- */

/**
 * What each publication is called, keyed by host.
 *
 * A host with no entry fails the build. That is deliberate: an unlabelled
 * source would render as a bare domain, and a reader deciding whether to trust
 * a location deserves to know whose claim it is.
 */
const GUIDE_LABELS: Record<string, string> = {
  "showgamer.com": "ShowGamer",
  "www.theclick.gg": "The Click",
  "bloxodes.com": "Bloxodes",
  "www.thebiglead.com": "The Big Lead",
  "www.noobfeed.com": "NoobFeed",
  "www.gta6heists.com": "GTA6 Heists",
  "gta6location.org": "GTA6 Location",
  "game-checklists.com": "Game Checklists",
  "www.gtabase.com": "GTABase",
  "tracker.gg": "Tracker.gg",
  "metaforge.app": "MetaForge",
  "gta6.wiki.fextralife.com": "Fextralife",
  "www.oslink.io": "OSLink",
  "www.playcentral.de": "PlayCentral",
  "gtadb.net": "GTADB",
  "libertycity.ru": "LibertyCity",
  "www.pushsquare.com": "Push Square",
  "www.sportskeeda.com": "Sportskeeda",
  "www.powerpyx.com": "PowerPyx",
  "gta.wiki": "GTA Wiki",
  "viceguide.de": "ViceGuide",
  "www.keengamer.com": "KeenGamer",
  "gta6encyclopedia.com": "GTA6 Encyclopedia",
  "gta6.house": "GTA6 House",
};

/**
 * CSV set name -> the name this site already publishes.
 *
 * Only one differs, and only by an accent, but mapping all eighteen explicitly
 * means a renamed or misspelled set in a future CSV fails the build instead of
 * silently creating a nineteenth set.
 */
const SET_NAMES: Record<string, string> = {
  "America's Next Top Hooker": "America's Next Top Hooker",
  "Backyard Wrestling": "Backyard Wrestling",
  "Delights Dancers": "Delights Dancers",
  "Ed Comics Universe": "Ed Comics Universe",
  "Jack of Hearts Dancers": "Jack of Hearts Dancers",
  "Liberty City Penetrators": "Liberty City Penetrators",
  "Liberty City Swingers": "Liberty City Swingers",
  "Liberty City Wrath": "Liberty City Wrath",
  "Los Santos Corkers": "Los Santos Corkers",
  "Los Santos Panic": "Los Santos Panic",
  "Los Santos Pounders": "Los Santos Pounders",
  "Nine1Nine Dancers": "Nine1Nine Dancers",
  "Right Wing: America's Hero": "Right Wing: America's Hero",
  "The Legends of Ratface": "The Legends of Ratface",
  "Vice City Club De Futbol": "Vice City Club De Fútbol",
  "Vice City Flamingos": "Vice City Flamingos",
  "Vice City Manatees": "Vice City Manatees",
  "Vice City Narcos": "Vice City Narcos",
};

/**
 * The availability note 474 of the 480 rows share.
 *
 * Stored once at the top of the file instead of on every card. Cards that say
 * something different keep their own note.
 */
const DEFAULT_AVAILABILITY = "Available after 'Gone Fishing' (Chapter 1)";

/**
 * The Spanish the site prints for that shared note.
 *
 * Kept as a second constant rather than replacing the first, because the
 * English value is still what the CSV column holds and what the "is this the
 * default?" test compares against. Translating `DEFAULT_AVAILABILITY` in place
 * would have made that test never match, and 474 cards would each have grown
 * their own availability note instead of inheriting the shared one — a
 * difference of 474 rendered lines that nothing would have failed on.
 *
 * "Gone Fishing" is left in English on purpose: it is a mission title, which
 * is to say the game's own name for the thing.
 */
const DEFAULT_AVAILABILITY_ES =
  "Disponible después de 'Gone Fishing' (capítulo 1)";

/**
 * The Spanish for a CSV column, falling back to the English beside it.
 *
 * Every prose column in `data/cards/*.csv` may have an `_es` sibling. The
 * English column stays exactly where it is, which is the whole point: it is
 * the wording the cited guides support, and the later English routes read it
 * from here rather than having to be re-derived from the sources.
 *
 * A missing column reads as `undefined`, not `""`, because `parseCsv` builds
 * its rows from whatever headers the file actually has. Both have to count as
 * "no Spanish yet" or the first file translated would blank the rest.
 */
function es(row: Record<string, string>, column: string): string {
  const spanish = row[`${column}_es`];
  if (spanish !== undefined && spanish.trim() !== "") return spanish;
  return row[column] ?? "";
}

/**
 * The Spanish location for a card or spawn row, falling back to the English.
 *
 * Its own function rather than `es(row, "location_en")`, because the English
 * column carries the `_en` suffix and `es()` would look for `location_en_es`.
 * The Spanish sits in `location_es`, beside the English it was translated from.
 */
function esLocation(row: Record<string, string>): string {
  const spanish = row.location_es;
  if (spanish !== undefined && spanish.trim() !== "") return spanish;
  return row.location_en ?? "";
}

/**
 * Replacement wording for any card text that names a mission we treat as a
 * spoiler, shown in place of the original while spoilers are hidden.
 *
 * Keyed by the exact original string, because a substitution that guessed
 * would eventually mangle a sentence. Both sides of each pair are checked on
 * every build: `assertSpoilerSafety` re-derives the spoiler-flagged mission
 * names from missions.json, fails if a leaking string has no entry here, and
 * fails again if a replacement leaks the same name it was meant to hide.
 *
 * Every replacement keeps the information a player needs — which chapter, and
 * that the card is inside a mission rather than on free roam — and drops only
 * the title.
 */
const SPOILER_SAFE_TEXT: Record<string, string> = {
  "Collect during Chapter 5 mission 'Doggie Bag'":
    "Collect during a Chapter 5 story mission — it cannot be picked up on free roam",
  "Port VC Terminal E baggage room: on the large wooden table (passed during 'Doggie Bag', Chapter 5)":
    "Port VC Terminal E baggage room: on the large wooden table — you walk past it during a Chapter 5 story mission",

  /*
   * The Spanish side of the same pair.
   *
   * Needed because `redact` is keyed by the exact string it is given, and it
   * is now given the Spanish. The mission title inside the Spanish sentence is
   * still 'Doggie Bag' — titles are not translated — so the leak detector
   * still fires on it, correctly, and without an entry here the build would
   * stop. That is the behaviour that caught this: the first run of the
   * translated CSV failed with "names the spoiler-flagged mission(s) Doggie
   * Bag and has no entry in SPOILER_SAFE_TEXT", rather than quietly shipping
   * a card whose spoiler protection had evaporated.
   */
  "Recógela durante la misión 'Doggie Bag' (capítulo 5)":
    "Recógela durante una misión de la historia del capítulo 5: no se puede coger en modo libre",
  "Sala de equipajes de la Terminal E de Port VC: sobre la mesa grande de madera (pasas por ahí durante 'Doggie Bag', capítulo 5)":
    "Sala de equipajes de la Terminal E de Port VC: sobre la mesa grande de madera (pasas por ahí durante una misión de la historia del capítulo 5)",
};

const AGREEMENT: Record<string, string> = {
  verified_3plus: "three-plus",
  two_sources: "two",
  one_source: "one",
  conflict: "conflict",
};

const ACCESS_TAGS = new Set([
  "climb",
  "boat_or_islands",
  "safe",
  "time_limited",
  "restricted_area",
  "break_in",
  "alarm",
  "tool_needed",
]);

/* -------------------------------------------------------------------------- */
/* CSV                                                                        */
/* -------------------------------------------------------------------------- */

/**
 * RFC 4180 reader: quoted fields, embedded commas and newlines, and `""` for a
 * literal quote. Written out rather than pulled from npm because it is twenty
 * lines and the alternative is a dependency in the production install.
 */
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

function problem(message: string): void {
  problems.push(message);
}

/**
 * Slug for a URL fragment or a React key.
 *
 * Punctuation that reads as nothing is dropped before hyphenating, so
 * `MonaLi$a` becomes `monalisa` rather than `monali-a`, and `&` becomes `and`
 * so `Flamer & Right Wing` stays readable.
 */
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

function splitList(value: string): string[] {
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

/** Source URLs -> guide ids, registering each host as it is seen. */
function toGuideIds(
  urls: string[],
  registry: Map<string, { id: string; host: string; label: string; url: string }>,
  where: string,
): string[] {
  const ids: string[] = [];

  for (const url of urls) {
    const host = hostOf(url);
    if (host === null) {
      problem(`${where}: "${url}" is not a URL`);
      continue;
    }

    // YouTube links are videos, handled separately, and never a guide.
    if (host.endsWith("youtube.com") || host === "youtu.be") continue;

    const label = GUIDE_LABELS[host];
    if (label === undefined) {
      problem(
        `${where}: no label for host "${host}". Add it to GUIDE_LABELS in scripts/build-cards.ts.`,
      );
      continue;
    }

    // The id comes from the label, not the host: slugifying a host strips the
    // dot and turns "theclick.gg" into "theclickgg", which then appears in
    // every card's source list.
    const id = slugify(label);
    const existing = registry.get(id);
    if (existing === undefined) {
      registry.set(id, { id, host, label, url: `https://${host}/` });
    } else if (existing.host !== host) {
      problem(
        `hosts "${existing.host}" and "${host}" share the label "${label}", ` +
          `so both would be credited as the same publication. Give one a ` +
          `distinct label in GUIDE_LABELS.`,
      );
    }
    if (!ids.includes(id)) ids.push(id);
  }

  return ids;
}

function parsePrice(raw: string, where: string): number | null {
  if (raw === "") return null;
  if (!/^\d+$/.test(raw)) {
    problem(`${where}: price "${raw}" is not a plain number`);
    return null;
  }
  return Number(raw);
}

/**
 * Every spoiler-flagged mission name in missions.json.
 *
 * Used to prove that no availability note leaks one. This is re-derived on
 * every build so the check cannot go stale.
 */
function spoilerMissionNames(): string[] {
  type MissionsFile = {
    chapters?: { items?: { name?: string; spoiler?: boolean }[] }[];
  };
  const file = readJson<MissionsFile>(MISSIONS_FILE);
  const names: string[] = [];

  for (const chapter of file.chapters ?? []) {
    for (const item of chapter.items ?? []) {
      if (item.spoiler === true && typeof item.name === "string") {
        names.push(item.name);
      }
    }
  }

  return names;
}

let spoilerNames: string[] = [];

/**
 * The spoiler-free twin of a piece of card text, or null when the text is
 * already safe to print.
 *
 * Called for every location, note and availability line, because the leak is
 * not confined to one field: the first version of this script checked only the
 * availability note and the same mission name was sitting in the location text
 * two lines away.
 */
function redact(text: string, where: string): string | null {
  const leaked = spoilerNames.filter((name) => text.includes(name));
  if (leaked.length === 0) return null;

  const safe = SPOILER_SAFE_TEXT[text];
  if (safe === undefined) {
    problem(
      `${where}: "${text}" names the spoiler-flagged mission(s) ` +
        `${leaked.join(", ")} and has no entry in SPOILER_SAFE_TEXT. ` +
        `Add spoiler-free wording for it in scripts/build-cards.ts.`,
    );
    return null;
  }

  const stillLeaking = spoilerNames.filter((name) => safe.includes(name));
  if (stillLeaking.length > 0) {
    problem(
      `${where}: the SPOILER_SAFE_TEXT replacement still names ` +
        `${stillLeaking.join(", ")}`,
    );
    return null;
  }

  return safe;
}

/* -------------------------------------------------------------------------- */
/* Build                                                                      */
/* -------------------------------------------------------------------------- */

type CardOut = {
  slug: string;
  name: string;
  variant: string;
  menuOrder: number | null;
  region: string;
  regions: string[];
  location: string;
  /** Shown in place of `location` while spoilers are hidden. */
  safeLocation: string | null;
  agreement: string;
  note: string | null;
  safeNote: string | null;
  sellPrice: number | null;
  priceNote: string | null;
  priceGuides: string[];
  access: string[];
  safeCode: string | null;
  availability: { note: string; safeNote: string | null } | null;
  guides: string[];
  spawns: {
    no: number;
    location: string;
    safeLocation: string | null;
    kind: string;
  }[];
};

function main(): void {
  spoilerNames = spoilerMissionNames();
  if (spoilerNames.length === 0) {
    problem(
      `missions.json reported no spoiler-flagged missions, which cannot be ` +
        `right — the spoiler check would silently pass everything.`,
    );
  }

  const locations = readCsv("locations.csv");
  const spawnRows = readCsv("spawns.csv");

  if (locations.length !== 480) {
    problem(`expected 480 card rows, found ${locations.length}`);
  }

  // Totals the site already publishes, from the category breakdown.
  type Collectibles = {
    categories: {
      id: string;
      breakdown: { name: string; total: number | null; type?: string | null }[];
    }[];
  };
  const cardCategory = readJson<Collectibles>(COLLECTIBLES_FILE).categories.find(
    (category) => category.id === "collectible-card-sets",
  );

  if (!cardCategory) {
    problem(
      `content/collectibles.json has no "collectible-card-sets" category to check totals against`,
    );
  }

  const published = new Map<string, { total: number | null; type: string | null }>();
  for (const part of cardCategory?.breakdown ?? []) {
    published.set(part.name, { total: part.total, type: part.type ?? null });
  }

  const guides = new Map<
    string,
    { id: string; host: string; label: string; url: string }
  >();

  // Alternate spawns, keyed the same way the CSVs are.
  const spawnsByCard = new Map<string, CardOut["spawns"]>();
  for (const row of spawnRows) {
    const setName = SET_NAMES[row.set];
    if (setName === undefined) {
      problem(`spawns.csv: unknown set "${row.set}"`);
      continue;
    }
    const key = `${setName}|${row.card_name}|${row.variant}`;
    const list = spawnsByCard.get(key) ?? [];
    list.push({
      no: Number(row.spawn_no),
      location: esLocation(row),
      safeLocation: redact(
        esLocation(row),
        `${key} spawn ${row.spawn_no}`,
      ),
      kind: row.spawn_status === "primary" ? "primary" : "alternate",
    });
    spawnsByCard.set(key, list);
  }

  const sets = new Map<string, { name: string; type: string | null; cards: CardOut[] }>();

  for (const row of locations) {
    const setName = SET_NAMES[row.set];
    if (setName === undefined) {
      problem(
        `locations.csv: "${row.set}" is not one of our eighteen sets. ` +
          `Add it to SET_NAMES if the set was renamed.`,
      );
      continue;
    }

    const where = `${setName} / ${row.card_name} (${row.variant})`;

    const agreement = AGREEMENT[row.status];
    if (agreement === undefined) {
      problem(`${where}: unknown status "${row.status}"`);
      continue;
    }

    const access = splitList(row.access_tags.replace(/,/g, "|"));
    for (const tag of access) {
      if (!ACCESS_TAGS.has(tag)) problem(`${where}: unknown access tag "${tag}"`);
    }

    /*
     * Two values, deliberately. `chapterNote` is what gets printed, so it is
     * the Spanish; `chapterNoteEn` is only ever compared against
     * DEFAULT_AVAILABILITY, because that constant is the English the CSV
     * column holds. Comparing the Spanish against it would never match.
     */
    const chapterNoteEn = row.chapter_note;
    const chapterNote = es(row, "chapter_note");

    const menuOrder = row.menu_order === "" ? null : Number(row.menu_order);
    if (menuOrder !== null && !Number.isInteger(menuOrder)) {
      problem(`${where}: menu_order "${row.menu_order}" is not a whole number`);
    }

    const card: CardOut = {
      slug: slugify(`${row.card_name} ${row.variant}`),
      name: row.card_name,
      variant: row.variant,
      menuOrder,
      region: row.region,
      regions: row.region
        .split("/")
        .map((part) => part.trim())
        .filter((part) => part !== ""),
      location: esLocation(row),
      safeLocation: redact(esLocation(row), `${where} location`),
      agreement,
      note: es(row, "notes") === "" ? null : es(row, "notes"),
      safeNote:
        es(row, "notes") === ""
          ? null
          : redact(es(row, "notes"), `${where} note`),
      sellPrice: parsePrice(row.sell_price, where),
      priceNote: es(row, "price_note") === "" ? null : es(row, "price_note"),
      priceGuides: toGuideIds(
        splitList(row.price_source),
        guides,
        `${where} price`,
      ),
      access,
      safeCode: es(row, "safe_code") === "" ? null : es(row, "safe_code"),
      availability:
        chapterNoteEn === "" || chapterNoteEn === DEFAULT_AVAILABILITY
          ? null
          : {
              note: chapterNote,
              safeNote: redact(chapterNote, `${where} availability`),
            },
      guides: toGuideIds(splitList(row.source_urls), guides, where),
      spawns: (
        spawnsByCard.get(`${setName}|${row.card_name}|${row.variant}`) ?? []
      ).sort((a, b) => a.no - b.no),
    };

    if (card.guides.length === 0) problem(`${where}: no usable source URL`);

    const entry = sets.get(setName) ?? {
      name: setName,
      type: published.get(setName)?.type ?? null,
      cards: [],
    };
    entry.cards.push(card);
    sets.set(setName, entry);
  }

  // Every published set must appear, with the count we already publish.
  for (const [name, record] of published) {
    const built = sets.get(name);
    if (!built) {
      problem(`set "${name}" is in content/collectibles.json but has no cards in the CSV`);
      continue;
    }
    if (record.total !== null && built.cards.length !== record.total) {
      problem(
        `set "${name}": content/collectibles.json says ${record.total} cards, ` +
          `the CSV has ${built.cards.length}`,
      );
    }
  }

  for (const name of sets.keys()) {
    if (!published.has(name)) {
      problem(`set "${name}" has cards but is not in content/collectibles.json`);
    }
  }

  const out = {
    /**
     * When this file was generated.
     *
     * Read by the homepage, which says how fresh each dataset is. Written by
     * the script rather than by hand for the obvious reason: a freshness date
     * somebody has to remember to update is a date that will eventually lie.
     */
    builtAt: new Date().toISOString().slice(0, 10),
    note:
      "Every collectible card in GTA 6, with where each one sits and how well " +
      "that location is corroborated. Generated from data/cards/*.csv by " +
      "scripts/build-cards.ts — edit the CSVs, never this file.",
    /*
     * This one is reader-facing and prints on /cartas, which is why it is
     * Spanish while `note` and `videoNote` above stay English: those two are
     * notes to whoever maintains the CSVs and never reach a page.
     *
     * The backticked `guides` and `agreement` are field names and stay as
     * they are — they name things in the file, not things in the game.
     */
    provenance:
      "Las ubicaciones están recopiladas de las guías publicadas que figuran " +
      "en `guides`, y se acreditan carta por carta. La redacción es nuestra; " +
      "las observaciones son suyas. `agreement` registra cuántas de esas " +
      "guías dicen lo mismo, y nada de esto da por hecho que lo comprobaran " +
      "por separado: varias listas de la semana del lanzamiento podrían estar " +
      "repitiéndose entre ellas, y por eso decimos que tres coinciden en vez " +
      "de decir que está demostrado. Los precios solo están donde una guía ha " +
      "publicado uno; 388 de las 480 cartas no tienen precio reportado, y lo " +
      "dicen en vez de inventarlo.",
    videoNote:
      "data/cards/videos.csv holds a candidate YouTube walkthrough per set. " +
      "None is published yet: the CSV's own status column says to verify the " +
      "embed and its timestamps first, and the channel behind each video could " +
      "not be confirmed, so crediting a creator would be guesswork. Nothing is " +
      "embedded until both are settled.",
    defaultAvailability: DEFAULT_AVAILABILITY_ES,
    guides: [...guides.values()].sort((a, b) => a.id.localeCompare(b.id)),
    sets: [...published.keys()].map((name) => {
      const built = sets.get(name);
      const cards = (built?.cards ?? []).slice().sort(sortCards);

      const slugs = new Set<string>();
      for (const card of cards) {
        if (slugs.has(card.slug)) {
          problem(`set "${name}": two cards both slugify to "${card.slug}"`);
        }
        slugs.add(card.slug);
      }

      return {
        slug: slugify(name),
        name,
        type: published.get(name)?.type ?? null,
        total: cards.length,
        cards,
      };
    }),
  };

  if (problems.length > 0) {
    console.error("\n✗ Card build failed\n");
    for (const issue of problems) console.error(`  - ${issue}`);
    console.error("");
    process.exit(1);
  }

  fs.writeFileSync(OUT_FILE, `${JSON.stringify(out, null, 2)}\n`, "utf8");

  const total = out.sets.reduce((n, set) => n + set.cards.length, 0);
  const priced = out.sets.reduce(
    (n, set) => n + set.cards.filter((card) => card.sellPrice !== null).length,
    0,
  );

  console.log(
    `✓ content/cards.json — ${out.sets.length} sets, ${total} cards, ` +
      `${out.guides.length} guides, ${priced} with a reported price`,
  );
}

/** Menu order where the game gives us one, then name, then variant. */
function sortCards(a: CardOut, b: CardOut): number {
  if (a.menuOrder !== null && b.menuOrder !== null) {
    return a.menuOrder - b.menuOrder;
  }
  if (a.menuOrder !== null) return -1;
  if (b.menuOrder !== null) return 1;
  return a.name.localeCompare(b.name) || a.variant.localeCompare(b.variant);
}

main();
