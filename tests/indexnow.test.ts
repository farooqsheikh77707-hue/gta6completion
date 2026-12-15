import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { RENAMED } from "@/lib/paths";
import {
  buildPayloads,
  DEFAULT_SITE,
  INDEXNOW_KEY,
  isValidKey,
  keyFileUrl,
  normaliseUrls,
  parseSitemapLocs,
} from "@/scripts/indexnow";

/**
 * IndexNow only works if the key file at the site root holds exactly the key
 * the submissions carry. A mismatch fails silently from the site's side (the
 * engine answers 403 to the workflow, nobody looks), so it is pinned here.
 */

const root = fileURLToPath(new URL("..", import.meta.url));
const keyFile = path.join(root, "public", `${INDEXNOW_KEY}.txt`);

describe("the IndexNow key file", () => {
  it("is a valid key", () => {
    expect(isValidKey(INDEXNOW_KEY)).toBe(true);
  });

  it("is served from public/ under its own name and holds only the key", () => {
    expect(fs.existsSync(keyFile)).toBe(true);
    expect(fs.readFileSync(keyFile, "utf8").trim()).toBe(INDEXNOW_KEY);
  });

  it("is the only IndexNow-style key file in public/", () => {
    const keyLike = fs
      .readdirSync(path.join(root, "public"))
      .filter((name) => /^[a-f0-9]{32}\.txt$/.test(name));
    expect(keyLike).toEqual([`${INDEXNOW_KEY}.txt`]);
  });

  it("is not caught by any redirect", () => {
    for (const { from } of RENAMED) {
      expect(from.startsWith(`/${INDEXNOW_KEY}`)).toBe(false);
      expect(from).not.toMatch(/^\/:[a-z]+$/);
    }
  });

  it("is advertised at the site root", () => {
    expect(keyFileUrl(DEFAULT_SITE)).toBe(
      `https://gta6completion.app/${INDEXNOW_KEY}.txt`,
    );
  });
});

describe("the IndexNow submission", () => {
  it("reads every <loc> from a sitemap, entities decoded", () => {
    const xml =
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset>` +
      `<url><loc>https://gta6completion.app/</loc></url>` +
      `<url><loc>\n  https://gta6completion.app/a?x=1&amp;y=2 </loc></url>` +
      `</urlset>`;

    expect(parseSitemapLocs(xml)).toEqual([
      "https://gta6completion.app/",
      "https://gta6completion.app/a?x=1&y=2",
    ]);
  });

  it("keeps only the site's own host, once each", () => {
    expect(
      normaliseUrls(DEFAULT_SITE, [
        "/misiones",
        "https://gta6completion.app/misiones#arriba",
        "https://elsewhere.example/misiones",
        "https://gta6completion.app/",
      ]),
    ).toEqual([
      "https://gta6completion.app/misiones",
      "https://gta6completion.app/",
    ]);
  });

  it("splits into batches under the protocol limit", () => {
    const urls = Array.from(
      { length: 25 },
      (_, i) => `https://gta6completion.app/p/${i}`,
    );
    const payloads = buildPayloads(DEFAULT_SITE, urls, INDEXNOW_KEY, 10);

    expect(payloads.map((p) => p.urlList.length)).toEqual([10, 10, 5]);
    for (const payload of payloads) {
      expect(payload.host).toBe("gta6completion.app");
      expect(payload.key).toBe(INDEXNOW_KEY);
      expect(payload.keyLocation).toBe(keyFileUrl(DEFAULT_SITE));
    }
  });
});
