import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

/**
 * One mark, four files.
 *
 * The pin-and-tick geometry has to be repeated in places that cannot import a
 * React component: a static favicon, and three ImageResponse surfaces where
 * Satori rasterises an SVG data URI. Four copies of a path string is three
 * chances for the logo to quietly become two logos — a tab icon that no longer
 * matches the header is the kind of thing nobody files a bug about.
 *
 * So the path data is pinned here. Changing the mark means changing this file,
 * which is the point: it makes the duplication deliberate and visible.
 */

const read = (file: string) =>
  readFileSync(join(process.cwd(), file), "utf8");

/** The pin outline and the tick, exactly as components/Logo.tsx defines them. */
const PIN =
  "M16 2.667 C10.84 2.667, 6.667 6.84, 6.667 12 c0 7, 9.333 17.333, 9.333 17.333 s9.333-10.333, 9.333-17.333 c0-5.16, -4.173-9.333, -9.333-9.333 z";
const TICK =
  "M10.13 12.88 L14.39 17.13 L22.16 9.36 L20.25 7.45 L14.39 13.32 L12.04 10.97 z";

const CARRIERS = [
  "components/Logo.tsx",
  "app/icon.svg",
  "app/apple-icon.tsx",
  "app/opengraph-image.tsx",
];

describe("the logo", () => {
  it.each(CARRIERS)("%s draws the one agreed mark", (file) => {
    const source = read(file);

    expect(source, `${file} has a different pin`).toContain(PIN);
    expect(source, `${file} has a different tick`).toContain(TICK);
  });

  it.each(CARRIERS)("%s punches the tick out rather than colouring it", (file) => {
    // Without evenodd the tick subpath fills solid and the mark becomes a
    // blob. It renders, so a screenshot is the only other way to catch this.
    expect(read(file)).toMatch(/fill-?[Rr]ule="?'?evenodd/);
  });

  it("is drawn on the 32-unit grid everywhere", () => {
    for (const file of CARRIERS) {
      expect(read(file), `${file}`).toContain('viewBox="0 0 32 32"');
    }
  });

  it("is drawn, not traced from an image", () => {
    /*
     * The mark has to be something we can publish, which means vector geometry
     * we wrote — not a raster, and not anything lifted from the game's own map.
     *
     * An earlier version of this test scanned for the words "Rockstar" and
     * "Leonida" instead. It failed, correctly, on the comments in Logo.tsx and
     * icon.svg that explain why the mark avoids Rockstar's artwork. Checking
     * prose was never the point; checking the drawing is.
     */
    const svg = read("app/icon.svg");

    expect(svg.match(/<path/g) ?? []).toHaveLength(1);
    for (const smuggled of ["<image", "<use", "xlink:href", ";base64,"]) {
      expect(svg, `the favicon embeds ${smuggled}`).not.toContain(smuggled);
    }

    // And the one path is only the two subpaths pinned above, nothing else.
    const d = svg.match(/d="([^"]+)"/)?.[1] ?? "";
    expect(d.replace(/\s+/g, " ").trim()).toBe(
      `${PIN} ${TICK}`.replace(/\s+/g, " "),
    );
  });

  it("uses the brand gold, not an arbitrary yellow", () => {
    // The favicon and the touch icon cannot use currentColor, so they name the
    // hex. tests/contrast.test.ts proves that hex is --accent; this proves
    // they have not drifted to some other gold.
    for (const file of ["app/icon.svg", "app/apple-icon.tsx"]) {
      expect(read(file).toLowerCase(), `${file}`).toContain("#ff3d9a");
    }
  });

  it("is the header's brand link, so there is one way in", () => {
    const header = read("components/GlobalHeader.tsx");

    expect(header).toContain("LogoLockup");
    // The display face ships a single weight. Asking for bold made the browser
    // synthesise one, which thickens serifs unevenly.
    expect(header).not.toMatch(/font-display[^"]*font-bold/);
  });
});
