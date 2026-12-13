import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { LEGAL_PAGES } from "@/lib/legal";
import {
  awaitingTranslation,
  PATHS,
  PENDING_PATHS,
  RENAMED,
  RETIRED_PREFIXES,
} from "@/lib/paths";

/**
 * The Spanish routes, and the English ones they replaced.
 *
 * Renaming a route is the kind of change that looks finished long before it
 * is. A `<Link href="/cards">` is a string: nothing type-checks it, nothing
 * fails on it, and the 404 only shows up when somebody clicks. There were 372
 * such strings in 87 files when this phase started.
 *
 * So the completeness of the rename is asserted here rather than reviewed by
 * eye, and so is the redirect table that catches whatever still points at the
 * old addresses.
 */

const ROOT = process.cwd();
const APP = path.join(ROOT, "app");

function sources(dir: string, acc: string[] = []): string[] {
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    if (fs.statSync(full).isDirectory()) sources(full, acc);
    else if (/\.tsx?$/.test(name)) acc.push(full);
  }
  return acc;
}

const FILES = [
  ...sources(APP),
  ...sources(path.join(ROOT, "components")),
  ...sources(path.join(ROOT, "lib")),
];

describe("the Spanish route table", () => {
  it("uses ASCII slugs only", () => {
    // "vehiculos", never "vehículos". A percent-encoded accent reads badly in
    // a search result and travels badly when pasted.
    for (const value of Object.values(PATHS)) {
      expect(value, value).toMatch(/^\/(?:[a-z0-9]+(?:-[a-z0-9]+)*\/?)*$/);
      expect(value.normalize("NFD"), value).toBe(value);
    }
  });

  it("points every entry at a route that exists", () => {
    for (const value of Object.values(PATHS)) {
      if (value === "/") continue;
      // Route groups are transparent in the URL, so the folder can be under
      // any of them: find the page file wherever it lives.
      const found = sources(APP).some((file) => {
        const url = path
          .relative(APP, file)
          .replace(/\\/g, "/")
          .replace(/\/page\.tsx$/, "")
          .replace(/\([^/]+\)\//g, "");
        return `/${url}` === value;
      });
      expect(found, `no page.tsx for ${value}`).toBe(true);
    }
  });
});

describe("the retired English routes", () => {
  it("appear nowhere in the source", () => {
    // The lookbehind drops module specifiers (`@/lib/cards`, `./trophies`) and
    // `/catalogue/vehicles`, which is a different route whose category slug
    // happens to be the English word.
    // "map" is in here and carries real risk: the trailing guard is what
    // keeps it off /mapa, /map-tiles and the two /api/map/* routes, and the
    // leading one keeps it off every `@/lib/map` import.
    const retired =
      /(?<![\w@/.-])\/(?:cards|vehicles|trophies|map|missions|gta-6-100-percent-completion|activities|catalogue|changelog|collectibles|how-it-works|missables|overlay-setup|regions|requirements|search|stuck-at-99|true-completion|what-next)(?![\w-])/;
    // public/regions/*.jpg is still where the region photos live, so an image
    // path is not a link to the retired /regions page.
    const image = /\/regions\/[\w-]+\.(?:jpg|png|webp)/g;

    const found: string[] = [];
    for (const file of FILES) {
      // lib/paths.ts is the register of what was retired, so it is the one
      // file allowed to name the old paths — it does so in prose, explaining
      // the redirect order. It holds no links of its own.
      if (file.endsWith(`lib${path.sep}paths.ts`)) continue;

      fs.readFileSync(file, "utf8")
        .split("\n")
        .forEach((line, i) => {
          if (!retired.test(line.replace(image, ""))) return;
          found.push(
            `${path.relative(ROOT, file).replace(/\\/g, "/")}:${i + 1}  ${line.trim()}`,
          );
        });
    }

    expect(found, `still pointing at retired paths:\n${found.join("\n")}`).toEqual(
      [],
    );
  });

  it("each has a redirect", () => {
    for (const prefix of RETIRED_PREFIXES) {
      expect(
        RENAMED.some((entry) => entry.from === prefix),
        `${prefix} has no redirect`,
      ).toBe(true);
    }
  });

  /*
   * The tripwire for a mistake already made once.
   *
   * The codemod that moved the other 149 call sites was run over the whole
   * source tree, lib/paths.ts included, and rewrote this table's English
   * sources into their Spanish replacements — turning every redirect into
   * `/cartas -> /cartas`. It type-checks, it builds, and it sends a browser
   * into a loop. Hence the split strings in lib/paths.ts, and hence this.
   */
  it("never redirects a path to itself", () => {
    for (const { from, to } of RENAMED) {
      expect(to, `${from} redirects to itself`).not.toBe(from);
    }
  });

  it("orders redirects so the specific ones match first", () => {
    // Next stops at the first matching redirect, so a general pattern placed
    // above a specific one swallows it: `/cards/:set` before
    // `/cards/safe-codes` would send the safe-codes page to /cartas/safe-codes.
    RENAMED.forEach((entry, i) => {
      for (const later of RENAMED.slice(i + 1)) {
        expect(
          later.from.startsWith(`${entry.from}/`),
          `${later.from} is more specific than ${entry.from} and must come before it`,
        ).toBe(false);
      }
    });
  });

  it("sends old region pages to /regiones but leaves the region photos alone", () => {
    const regionPage = RENAMED.find((entry) => entry.to === `${PATHS.regions}/:slug`);
    expect(regionPage, "no redirect for region pages").toBeDefined();
    // Next matches `:slug(pattern)` against the whole segment, so a pattern
    // without a dot can never match `vice-city-l2473.jpg`.
    const pattern = /\(([^)]*)\)/.exec(regionPage!.from)![1];
    const segment = new RegExp(`^${pattern}$`);
    expect(segment.test("vice-city")).toBe(true);
    expect(segment.test("vice-city-l2473.jpg")).toBe(false);
  });

  it("is what next.config.ts actually serves", async () => {
    const config = (await import("../next.config")).default;
    const redirects = await config.redirects!();

    expect(redirects).toHaveLength(RENAMED.length);
    for (const redirect of redirects) {
      expect(redirect.permanent).toBe(true);
      expect(redirect.destination).not.toBe(redirect.source);
      expect(RENAMED.some((entry) => entry.from === redirect.source)).toBe(true);
    }
  });
});

describe("the translation gate", () => {
  it("lets the translated routes through", () => {
    for (const value of Object.values(PATHS)) {
      expect(awaitingTranslation(value), value).toBe(false);
    }
    // And a child of one, since the gate matches on prefix.
    expect(awaitingTranslation(`${PATHS.cards}/vice-city-flamingos`)).toBe(
      false,
    );
  });

  it("holds back everything still in English", () => {
    for (const value of Object.values(PENDING_PATHS)) {
      expect(awaitingTranslation(value), value).toBe(true);
      expect(awaitingTranslation(`${value}/anything`), value).toBe(true);
    }
  });

  it("has nothing left waiting since the last thirteen were translated", () => {
    expect(Object.keys(PENDING_PATHS)).toEqual([]);
  });

  it("no longer holds back the policy pages", () => {
    // They were the first entries on the pending list and came off it by
    // being translated, which is what coming off the list means. A reader
    // cannot consent to a cookie policy they cannot read.
    for (const page of LEGAL_PAGES) {
      expect(awaitingTranslation(page.path), page.path).toBe(false);
    }
  });

  it("is not fooled by a trailing slash or a query", () => {
    expect(awaitingTranslation(`${PATHS.collectibles}/`)).toBe(false);
    expect(awaitingTranslation(`${PATHS.collectibles}?x=1`)).toBe(false);
    expect(awaitingTranslation(`${PATHS.collectibles}#top`)).toBe(false);
    expect(awaitingTranslation(`${PATHS.missions}/`)).toBe(false);
    expect(awaitingTranslation(`${PATHS.cards}/`)).toBe(false);
  });

  it("gates nothing that does not exist", () => {
    // A pending prefix with no page behind it would gate nothing while looking
    // like it gated something — the failure mode that is invisible until the
    // day somebody wonders why a translated page is still not indexed.
    for (const value of Object.values(PENDING_PATHS)) {
      expect(
        fs.existsSync(path.join(ROOT, "app")),
        "app/ is missing",
      ).toBe(true);
      const found = sources(APP).some((file) => {
        const url = path
          .relative(APP, file)
          .replace(/\\/g, "/")
          .replace(/\/page\.tsx$/, "")
          .replace(/\([^/]+\)\//g, "")
          .replace(/\/\[.*$/, "");
        return `/${url}` === value;
      });
      expect(found, `${value} is gated but has no page`).toBe(true);
    }
  });
});
