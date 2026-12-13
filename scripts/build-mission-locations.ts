/**
 * Resolve the places our walkthroughs name into map coordinates.
 *
 * Why this exists. Seventeen mission pages carried no visual at all, because
 * their `region` is null and the photo set is keyed by region. But their
 * walkthroughs do name places — "the Rusty Anchor", "Ajax Gym", "the note at
 * the Y Hotel front desk" — and the CC BY landmark dataset has 1,051 named
 * points with exact coordinates. Matching one against the other gives a
 * sourced location for pages that had nothing.
 *
 * Three of those pages get a photograph instead, because gtadb has a good
 * in-game capture of the building (see scripts/fetch-landmark-photo.ts). The
 * ones here get a locator map, which for several of them is the better
 * answer anyway: a pin on the exact building beats a photograph of the
 * surrounding region, and the region photo for Vice Beach is a rooftop
 * cocktail bar that has nothing to do with a gym.
 *
 * The mapping below is reviewed by hand, not generated. Fuzzy name matching
 * produced obvious rubbish — "Warehouse" occurs seven times in the dataset
 * and "Containers" matched a mission set on a cargo ship — so every entry
 * here was read against the walkthrough text that justifies it, and the
 * rejected candidates are recorded with their reason so nobody re-proposes
 * them.
 *
 * Coordinates are resolved from the dataset at build time rather than typed
 * in, so they cannot drift from it by transcription. tests/mission-locations
 * re-checks them against the dataset.
 *
 * Run with: npx tsx scripts/build-mission-locations.ts
 */

import fs from "node:fs";

const DATA = "public/data/landmarks.json";
const MISSIONS = "content/missions.json";
const OUT = "lib/mission-locations.json";

type Entry = {
  /** Landmark id in the gtadb dataset, or a region name for an area. */
  landmarkId?: string;
  region?: string;
  /** 1-based walkthrough step that names it. */
  step: number;
  /** The exact words in our walkthrough that this resolves. */
  quote: string;
};

/**
 * Reviewed mission -> place mapping.
 *
 * Every entry's `quote` is text that actually appears in that mission's
 * walkthrough, and the landmark's name in the dataset matches it. Where our
 * wording and theirs differ at all, it is noted on the entry.
 */
const REVIEWED: Record<string, { note?: string; places: Entry[] }> = {
  "m-heavy-lifting": {
    places: [
      { landmarkId: "L1869", step: 4, quote: "Ajax Gym" },
    ],
  },
  "m-team-building": {
    places: [
      { landmarkId: "L1869", step: 1, quote: "Kordell calls Lucia to Ajax Gym" },
    ],
    note: "The cage fight itself is in a warehouse on Northwest 8th Avenue that is not a named landmark, so only the starting point is marked.",
  },
  "m-tie-up-loose-ends": {
    places: [
      { landmarkId: "L16", step: 6, quote: "The note at the Y Hotel front desk" },
    ],
    note: "The dataset calls it Y Vice City and tags it as a hotel; our walkthrough calls it the Y Hotel.",
  },
  "m-yasmanis-jewelry-jobs": {
    places: [
      { landmarkId: "L1909", step: 6, quote: "Donovan Banks & Co." },
    ],
  },
  "m-starting-from-zero": {
    places: [
      { landmarkId: "L524", step: 1, quote: "Buckme" },
    ],
    note: "Later steps name the Aqua Stadium and Big House Storage Inc. Neither is marked yet, because we have not matched them to the landmark dataset.",
  },
  "m-kitty-litter-labs": {
    places: [
      { region: "Grayson", step: 8, quote: "meet Tyrone at the diner outside Grayson" },
      { region: "Balsero", step: 6, quote: "The Balsero lab has a keypad" },
    ],
    note: "Labs appear across the map and no source publishes their positions. These are the only two the walkthrough names, so the map shows where those are rather than claiming to be a complete lab map.",
  },
};

/**
 * Candidates considered and rejected, so the reasoning is not lost.
 *
 * Several are tempting and wrong, which is the point of writing them down.
 */
const REJECTED: Record<string, string> = {
  "m-making-gainz":
    "Moves between Ajax Gym, its Trauma Floor and Raul's Stockyard planning room. The December 2026 rewrite names Ajax Gym, which the dataset has, but pins for the deeper Chapter 4 and 5 guides have not been reviewed yet, so it keeps its step shape.",
  "m-blood-sweat-and-gear": "The Trauma Floor inside Ajax Gym. Same as Making Gainz: the gym is now named in the steps, but the pin has not been reviewed yet.",
  "m-another-life":
    "A flashback in Lucia's house. The dataset has a Lucia's Apartment in Crosstown; a house and an apartment are not obviously the same place, so this is left unmarked.",
  "m-lab-fees": "A boutique and Brian's lockup, neither named nor in the dataset.",
  "m-childs-play": "Starts at Megamundo HQ, then a quarry and a factory that are not named. The Megamundo pin has not been reviewed yet.",
  "m-doggie-bag": "A cruise ship, which is not a fixed position.",
  "m-operation-savage-glory":
    "A bridge, a cargo ship and a penthouse. The dataset has a point called Containers that matched on text, but it is in Leonida and the mission's containers are on a ship, so it is a false match.",
  "m-the-end-of-the-road": "Brian's hangar, Giorgio's penthouse and the Fleming Key bridge. None of these is matched to the dataset yet.",
};

type Point = {
  id: string;
  name: string | null;
  district: string | null;
  region: string | null;
  x: number;
  y: number;
  types: string[];
  status: string[];
};

const data = JSON.parse(fs.readFileSync(DATA, "utf8")) as { points: Point[] };
const missions = JSON.parse(fs.readFileSync(MISSIONS, "utf8")) as {
  chapters: { items: { id: string; name: string; walkthrough?: { steps: unknown[] } }[] }[];
};

const byId = new Map(data.points.map((p) => [p.id, p]));
const stepCount = new Map<string, number>();
const missionName = new Map<string, string>();
for (const chapter of missions.chapters) {
  for (const item of chapter.items) {
    stepCount.set(item.id, item.walkthrough?.steps?.length ?? 0);
    missionName.set(item.id, item.name);
  }
}

const round = (v: number) => Math.round(v * 100000) / 100000;
const problems: string[] = [];
const out: Record<string, unknown> = {};

for (const [missionId, entry] of Object.entries(REVIEWED)) {
  if (!stepCount.has(missionId)) {
    problems.push(`${missionId}: not a mission in content`);
    continue;
  }

  const places = [];
  for (const place of entry.places) {
    const steps = stepCount.get(missionId) ?? 0;
    if (place.step < 1 || place.step > steps) {
      problems.push(`${missionId}: step ${place.step} outside this mission's ${steps}`);
    }

    if (place.landmarkId) {
      const point = byId.get(place.landmarkId);
      if (!point) {
        problems.push(`${missionId}: no landmark ${place.landmarkId}`);
        continue;
      }
      places.push({
        kind: "point" as const,
        landmarkId: point.id,
        name: point.name,
        district: point.district,
        region: point.region,
        x: point.x,
        y: point.y,
        step: place.step,
        quote: place.quote,
        status: point.status,
      });
      continue;
    }

    // An area: the centre of every landmark the dataset puts in that region.
    const inRegion = data.points.filter((p) => p.region === place.region);
    if (inRegion.length === 0) {
      problems.push(`${missionId}: no landmarks in region "${place.region}"`);
      continue;
    }
    const xs = inRegion.map((p) => p.x);
    const ys = inRegion.map((p) => p.y);
    places.push({
      kind: "area" as const,
      name: place.region ?? null,
      district: null,
      region: place.region ?? null,
      x: round((Math.min(...xs) + Math.max(...xs)) / 2),
      y: round((Math.min(...ys) + Math.max(...ys)) / 2),
      step: place.step,
      quote: place.quote,
      basedOn: inRegion.length,
      status: [] as string[],
    });
  }

  out[missionId] = { note: entry.note ?? null, places };
}

if (problems.length > 0) {
  for (const p of problems) console.error(`  ${p}`);
  throw new Error(`${problems.length} problem(s); nothing written`);
}

fs.writeFileSync(
  OUT,
  `${JSON.stringify(
    {
      note:
        "Places our walkthroughs name, resolved to coordinates in the gtadb landmark dataset. " +
        "Generated by scripts/build-mission-locations.ts, which holds the reviewed mapping and the " +
        "reasoning for every candidate it rejected. Coordinates are normalised 0-1 with y from the " +
        "top, the same space as public/data/landmarks.json and lib/region-boxes.json.",
      attribution: "GTA VI Landmarks Data (CC BY 4.0) - https://map.gtadb.org",
      licence: "https://creativecommons.org/licenses/by/4.0/",
      builtAt: new Date().toISOString().slice(0, 10),
      rejected: REJECTED,
      missions: out,
    },
    null,
    2,
  )}\n`,
  "utf8",
);

console.log(`${OUT} — ${Object.keys(out).length} missions`);
for (const [id, value] of Object.entries(out)) {
  const places = (value as { places: { name: string | null; kind: string }[] }).places;
  console.log(
    `  ${missionName.get(id)}: ${places.map((p) => `${p.name} (${p.kind})`).join(", ")}`,
  );
}
console.log(`  rejected and recorded: ${Object.keys(REJECTED).length}`);
