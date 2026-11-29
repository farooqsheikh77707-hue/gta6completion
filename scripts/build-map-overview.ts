/**
 * Stitch the zoom-0 tiles into one overview image.
 *
 * The mission pages that have no photograph need a small map instead, and a
 * small map wants one image rather than twelve tile requests per page. Zoom 0
 * is a 3x4 grid of 256px tiles, so the result is 768x1024 — the whole of
 * Leonida, which is all a thumbnail-sized locator map needs.
 *
 * Source: the same gtadb.org tile set already self-hosted under
 * public/map-tiles, CC BY 4.0. Stitching does not change the licence, and the
 * credit rides on every component that renders this.
 *
 * Run with: npx tsx scripts/build-map-overview.ts
 */

import fs from "node:fs";
import path from "node:path";

import sharp, { type OverlayOptions } from "sharp";

const TILE = 256;
const COLS = 3;
const ROWS = 4;
const SRC = "public/map-tiles/0";
const OUT = "public/map-overview.jpg";

async function main() {
  const composites: OverlayOptions[] = [];

  for (let y = 0; y < ROWS; y += 1) {
    for (let x = 0; x < COLS; x += 1) {
      // Tiles are named {z},{y},{x}.jpg, origin top-left.
      const file = path.join(SRC, `0,${y},${x}.jpg`);
      if (!fs.existsSync(file)) {
        throw new Error(`missing tile ${file}`);
      }
      composites.push({ input: file, left: x * TILE, top: y * TILE });
    }
  }

  await sharp({
    create: {
      width: COLS * TILE,
      height: ROWS * TILE,
      channels: 3,
      background: { r: 10, g: 14, b: 20 },
    },
  })
    .composite(composites)
    .jpeg({ quality: 82, progressive: true })
    .toFile(OUT);

  const kb = Math.round(fs.statSync(OUT).size / 1024);
  const meta = await sharp(OUT).metadata();
  console.log(`${OUT} — ${meta.width}x${meta.height}, ${kb}KB`);
}

void main();
