/**
 * Fetch one landmark's in-game photograph from the gtadb.org repository.
 *
 * The photo set lives beside the landmark data we already use, at
 * map/photos/6/<landmarkId>,ig.jpg, and the repository's LICENSE-DATA puts
 * map/photos/**.jpg under CC BY 4.0 — commercial use permitted, credit
 * required. The credit is rendered under every image by MissionImages.
 *
 * Only the ",ig" files, never the ",rl" ones. The paired ",rl" file is a
 * Google Street View capture of the real building the place is modelled on
 * and carries Google's watermark. gtadb cannot license Google's imagery
 * onward whatever its own licence file says about image files, so the ",rl"
 * half of this set is off limits and this script will not fetch it.
 *
 * Their readme asks people to use git rather than hammering the live site, so
 * this pulls individual files from the git host, one request each, rather
 * than crawling map.gtadb.org.
 *
 * Resolution is worth checking before downloading. Position 2 of each raw
 * landmark record is the in-game photo's [width, height] — verified by
 * downloading and measuring — so `npx tsx scripts/fetch-landmark-photo.ts
 * --check L266 L1909` reports what you would get without fetching it. Several
 * landmarks have only a thumbnail-sized capture; L1909 is 236x150, which is
 * not a usable illustration.
 *
 * Usage:
 *   npx tsx scripts/fetch-landmark-photo.ts --check L266 L325
 *   npx tsx scripts/fetch-landmark-photo.ts L266=place-jasons-house
 */

import fs from "node:fs";
import path from "node:path";

import sharp from "sharp";

const RAW = "lib/gtadb/landmarks-raw.json";
const OUT_DIR = "public/landmarks";
const BASE =
  "https://raw.githubusercontent.com/rolux/gtadb.org/main/map/photos/6";

/**
 * Only 3840-wide captures, and this is a provenance rule before it is a
 * quality one.
 *
 * The threshold started at 700, as a guard against thumbnails. Then a
 * 1760x893 capture of a Salton metro station came back carrying an NVIDIA
 * driver overlay across the top, a mouse cursor and a red "Preview"
 * watermark — a pre-release development build, which is to say the 2022
 * Rockstar breach. gtadb cannot license Rockstar's leaked internal build to
 * anyone, whatever its own LICENSE-DATA says about image files, so that is
 * not a picture this site can publish however it is credited.
 *
 * The sorting turned out to be mechanical. Every capture accepted into the
 * repo so far is exactly 3840 wide, 3840x2160 or 3840x1728, which are
 * official trailer frames. Every one rejected on sight — the wanted-level
 * HUD, the dev overlay, the blurred night shot — came in under it. So the
 * bar is 3840: it keeps the set to trailer-resolution material and drops
 * gameplay and development captures without needing anyone to spot a
 * watermark.
 *
 * This is a filter, not a clearance. Resolution is evidence about where a
 * frame came from, not proof, so every image still gets looked at before it
 * is used.
 */
const MIN_WIDTH = 3840;
/** Repo hygiene: nothing here needs to be wider than a retina content column. */
const MAX_WIDTH = 1600;

type RawRecord = [string, unknown, [number, number] | null, ...unknown[]];

const raw = JSON.parse(fs.readFileSync(RAW, "utf8")) as Record<string, RawRecord>;

function describe(id: string) {
  const record = raw[id];
  if (!record) return null;
  const label = String(record[0] ?? "").trim();
  const dims = record[2];
  return {
    label,
    width: Array.isArray(dims) ? dims[0] : null,
    height: Array.isArray(dims) ? dims[1] : null,
  };
}

async function main() {
  const args = process.argv.slice(2);
  const checkOnly = args.includes("--check");
  const targets = args.filter((a) => !a.startsWith("--"));

  if (targets.length === 0) {
    console.error("give at least one landmark id, e.g. L266=place-jasons-house");
    process.exitCode = 1;
    return;
  }

  for (const target of targets) {
    const [id, name] = target.split("=");
    const info = describe(id);

    if (!info) {
      console.log(`${id}: not in ${RAW}`);
      continue;
    }

    const size =
      info.width && info.height ? `${info.width}x${info.height}` : "unknown";
    const tooSmall = info.width !== null && info.width < MIN_WIDTH;

    if (checkOnly) {
      console.log(
        `${id.padEnd(6)} ${size.padEnd(11)} ${tooSmall ? "TOO SMALL" : "ok       "} ${info.label}`,
      );
      continue;
    }

    if (tooSmall) {
      console.log(`${id}: skipped — in-game capture is only ${size}`);
      continue;
    }

    if (!name) {
      console.log(`${id}: give an output name, e.g. ${id}=place-something`);
      continue;
    }

    const url = `${BASE}/${id},ig.jpg`;
    const response = await fetch(url);
    if (!response.ok) {
      console.log(`${id}: ${response.status} fetching ${url}`);
      continue;
    }

    const body = Buffer.from(await response.arrayBuffer());
    const out = path.join(OUT_DIR, `${name}.jpg`);

    /*
     * Re-encoded through sharp rather than written straight to disk. That
     * resizes the 4K captures down to something a web page should carry, and
     * it means a file that is not actually a JPEG fails here instead of
     * becoming a broken image on a mission page.
     */
    const image = sharp(body);
    const meta = await image.metadata();

    await image
      .resize({ width: Math.min(MAX_WIDTH, meta.width ?? MAX_WIDTH), withoutEnlargement: true })
      .jpeg({ quality: 82, progressive: true })
      .toFile(out);

    const kb = Math.round(fs.statSync(out).size / 1024);
    const after = await sharp(out).metadata();
    console.log(
      `${id} -> ${out}  source ${meta.width}x${meta.height} (record says ${size}), saved ${after.width}x${after.height}, ${kb}KB  — ${info.label}`,
    );
  }
}

void main();
