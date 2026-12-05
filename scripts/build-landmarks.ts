/**
 * Turn the gtadb landmark dataset into something the atlas can plot.
 *
 * Source: https://raw.githubusercontent.com/rolux/gtadb.org/main/map/data/6/landmarks.json
 * Licence: CC BY 4.0 (the repository's LICENSE-DATA covers data as well as
 * images and tiles). Attribution: "GTA VI Landmarks Data (CC BY 4.0) —
 * https://map.gtadb.org", which the map renders in its attribution control.
 *
 * The raw records are positional arrays, nine elements each, with no field
 * names:
 *
 *   [0] "Name, District, Region"   (a bare "?" where the name is unknown)
 *   [1] [x, y] in-game coordinates
 *   [2] [w, h] of the in-game photo      (confirmed, see below)
 *   [3] real-world street address
 *   [4] [lat, lng] of the real building
 *   [5] [w, h] of the real-world photo   (same pattern as [2])
 *   [6] tags
 *   [7] six hex characters               meaning not established
 *   [8] three unix timestamps            meaning not established
 *
 * Positions 2 and 5 were "meaning not established" until the photo set was
 * found. Each landmark has up to two files at map/photos/6/<id>,ig.jpg and
 * <id>,rl.jpg; downloading five of the ig files gave pixel dimensions
 * matching position 2 exactly in all five cases, including a 3840x1728 and a
 * 748x874, which is not a coincidence available to chance. So position 2
 * reads as the in-game capture's size and position 5 as the real-world one's.
 * Useful beyond tidiness: it says how big a photo is before downloading it,
 * which is how scripts/fetch-landmark-photo.ts rejects thumbnail-sized
 * captures without fetching them.
 *
 * They are still dropped from the output, along with 7 and 8, because the
 * map does not need them. The real-world address and latitude are dropped on
 * principle rather than for space: this is a map of Leonida, and a page that
 * quietly pairs each landmark with a real Miami address invites the reader to
 * treat the two as the same place.
 *
 * The coordinate transform was not invented here. `lib/region-boxes.json` was
 * derived from this same dataset earlier and says its values are "normalised
 * 0-1 against the landmark coordinate extent"; recomputing from the raw file
 * reproduces 25 of its 28 region boxes exactly once y is flipped, and the
 * three that differ do so only in x because the dataset has gained records
 * since. So: normalise against the extent of all landmark coordinates, then
 * flip y so 0 is the top, which is the space the existing region rectangles
 * already use.
 *
 * Run with: npx tsx scripts/build-landmarks.ts
 */

import fs from "node:fs";
import path from "node:path";

const SOURCE = "lib/gtadb/landmarks-raw.json";
const OUT = "public/data/landmarks.json";
/**
 * A handful of counts, written beside the dataset.
 *
 * The map page fetches the full 564KB file in the browser. The homepage only
 * needs to say how many locations there are, and importing half a megabyte
 * of coordinates into a server component to call `.length` on it would be
 * absurd. Both now come out of this one script, which is what "the homepage
 * count and the map count share a source of truth" has to mean in practice —
 * tests/landmarks.test.ts asserts the summary still matches the dataset.
 */
const SUMMARY = "lib/landmark-summary.json";

/**
 * Which region each district sits in, counted from the points themselves.
 *
 * Written so a server component can resolve a place name — "Washington
 * Beach", "Stockyard" — to a region that `lib/region-boxes.json` has a
 * rectangle for, without importing 564KB of coordinates to do it. The
 * vehicle pages use it to turn a standout's reported area into a link that
 * opens the map there.
 *
 * Counts rather than a single answer per district, because the dataset does
 * not always agree with itself: Washington Beach has points filed under both
 * Vice Beach and Vice City. Keeping both lets the reader of this file decide
 * what to do about that, which is better than this script picking a winner
 * and the disagreement disappearing.
 */
const DISTRICTS = "lib/landmark-districts.json";

/** Tags that say what kind of place it is. */
const CATEGORY_PREFIX = "#";
/** Tags the project uses for its own editing. Not ours to republish as fact. */
const INTERNAL_PREFIX = "//";
/** Layer hints for their own renderer, e.g. l1, l4, l8. */
const LAYER_TAG = /^l\d+$/;

/**
 * Tags that qualify whether the place is really there. Kept and surfaced
 * rather than filtered out: a map that shows a demolished building as a
 * destination is worse than one that says it is gone.
 */
const STATUS_TAGS = new Set([
  "unconfirmed",
  "demolished",
  "closed",
  "construction",
  "reused",
  "mirrored",
  "may-not-exist",
]);

type RawRecord = [
  string,
  [number, number] | null,
  unknown,
  string,
  unknown,
  unknown,
  string[],
  unknown,
  unknown,
];

const raw = JSON.parse(fs.readFileSync(SOURCE, "utf8")) as Record<string, RawRecord>;

type Point = {
  id: string;
  /** Name, or null where the source records "?". */
  name: string | null;
  district: string | null;
  region: string | null;
  /** 0-1, y measured from the top, matching lib/region-boxes.json. */
  x: number;
  y: number;
  /** "#"-prefixed tags, without the hash. */
  categories: string[];
  /** Plain descriptive tags: retail, hotel, residential. */
  types: string[];
  /** Doubts about the place, from STATUS_TAGS. */
  status: string[];
};

const usable: { id: string; r: RawRecord; x: number; y: number }[] = [];
for (const [id, r] of Object.entries(raw)) {
  const xy = r[1];
  if (!Array.isArray(xy) || !Number.isFinite(xy[0]) || !Number.isFinite(xy[1])) {
    continue;
  }
  usable.push({ id, r, x: xy[0], y: xy[1] });
}

if (usable.length === 0) throw new Error("no landmarks with coordinates");

const minX = Math.min(...usable.map((u) => u.x));
const maxX = Math.max(...usable.map((u) => u.x));
const minY = Math.min(...usable.map((u) => u.y));
const maxY = Math.max(...usable.map((u) => u.y));

const round = (v: number) => Math.round(v * 100000) / 100000;

const points: Point[] = usable.map(({ id, r, x, y }) => {
  const label = (r[0] ?? "").trim();
  const parts = label
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const name = parts[0] && parts[0] !== "?" ? parts[0] : null;
  const region = parts.length > 1 ? parts[parts.length - 1] : null;
  const district = parts.length > 2 ? parts[parts.length - 2] : null;

  const categories: string[] = [];
  const types: string[] = [];
  const status: string[] = [];

  for (const tag of r[6] ?? []) {
    if (tag.startsWith(INTERNAL_PREFIX)) {
      // Their editorial notes — //todo, //pink. Not facts about the world.
      const bare = tag.slice(INTERNAL_PREFIX.length);
      if (STATUS_TAGS.has(bare)) status.push(bare);
      continue;
    }
    if (LAYER_TAG.test(tag)) continue;
    if (tag.startsWith(CATEGORY_PREFIX)) {
      categories.push(tag.slice(CATEGORY_PREFIX.length));
      continue;
    }
    if (STATUS_TAGS.has(tag)) {
      status.push(tag);
      continue;
    }
    types.push(tag);
  }

  return {
    id,
    name,
    district,
    region,
    x: round((x - minX) / (maxX - minX)),
    // Flip: 0 is the top, which is the space the region rectangles use.
    y: round(1 - (y - minY) / (maxY - minY)),
    categories,
    types,
    status,
  };
});

/** Counts for the filter panel, so the UI never has to scan 4,000 points. */
const tally = (pick: (p: Point) => string[]) => {
  const counts = new Map<string, number>();
  for (const p of points) {
    for (const key of pick(p)) counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return Object.fromEntries(
    [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])),
  );
};

const out = {
  note:
    "Landmarks of Leonida, built from the gtadb.org dataset by scripts/build-landmarks.ts. " +
    "Coordinates are normalised 0-1 against the extent of all landmark coordinates, with y " +
    "measured from the top, which is the same space as lib/region-boxes.json. Real-world " +
    "addresses and latitudes in the source are deliberately not carried over.",
  attribution: "GTA VI Landmarks Data (CC BY 4.0) - https://map.gtadb.org",
  licence: "https://creativecommons.org/licenses/by/4.0/",
  builtAt: new Date().toISOString().slice(0, 10),
  sourceRecords: Object.keys(raw).length,
  categories: tally((p) => p.categories),
  types: tally((p) => p.types),
  regions: tally((p) => (p.region ? [p.region] : [])),
  points,
};

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(out), "utf8");

fs.writeFileSync(
  SUMMARY,
  `${JSON.stringify(
    {
      note:
        "Counts only, generated by scripts/build-landmarks.ts beside public/data/landmarks.json. " +
        "The homepage reads these so it cannot disagree with the map page, which reads the dataset itself.",
      points: points.length,
      named: points.filter((p) => p.name).length,
      doubted: points.filter((p) => p.status.length > 0).length,
      categories: Object.keys(out.categories).length,
      types: Object.keys(out.types).length,
      regions: Object.keys(out.regions).length,
      /*
       * Per-category counts, so the homepage can offer "gun shops (6)" as a
       * link into the map without importing 564KB of coordinates to count
       * them, and without anybody typing the number in by hand. Small: 41
       * keys. tests/landmarks.test.ts checks these against the dataset.
       */
      categoryCounts: out.categories,
      builtAt: out.builtAt,
    },
    null,
    2,
  )}\n`,
  "utf8",
);

/* district -> { region: points }, sorted so the file is stable between runs. */
const districts: Record<string, Record<string, number>> = {};
for (const point of points) {
  if (!point.district || !point.region) continue;
  const entry = (districts[point.district] ??= {});
  entry[point.region] = (entry[point.region] ?? 0) + 1;
}

const sortedDistricts = Object.fromEntries(
  Object.keys(districts)
    .sort((a, b) => a.localeCompare(b))
    .map((name) => [
      name,
      Object.fromEntries(
        Object.entries(districts[name]).sort(
          (a, b) => b[1] - a[1] || a[0].localeCompare(b[0]),
        ),
      ),
    ]),
);

fs.writeFileSync(
  DISTRICTS,
  `${JSON.stringify(
    {
      note:
        "District -> region -> number of landmarks, generated by " +
        "scripts/build-landmarks.ts. Used to resolve a place name to a region " +
        "that lib/region-boxes.json has a rectangle for. A district listed " +
        "under more than one region is a disagreement in the source data, not " +
        "a bug here.",
      attribution: out.attribution,
      builtAt: out.builtAt,
      districts: sortedDistricts,
    },
    null,
    2,
  )}\n`,
  "utf8",
);

const kb = Math.round(fs.statSync(OUT).size / 1024);
console.log(`${OUT} — ${points.length} points of ${out.sourceRecords} records, ${kb}KB`);
console.log(`  named: ${points.filter((p) => p.name).length}`);
console.log(`  categories: ${Object.keys(out.categories).length}`);
console.log(`  types: ${Object.keys(out.types).length}`);
console.log(`  regions: ${Object.keys(out.regions).length}`);
console.log(`  districts: ${Object.keys(sortedDistricts).length} -> ${DISTRICTS}`);
console.log(`  carrying a doubt: ${points.filter((p) => p.status.length > 0).length}`);
