import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { ui } from "@/lib/ui";

/**
 * The palette meets WCAG AA, and the ratios written beside it are true.
 *
 * globals.css has carried hand-measured ratios in comments since the first
 * palette. Comments rot: somebody nudges a hex and the number beside it
 * becomes a claim nobody re-checked. This parses the shipped file, recomputes
 * every ratio, and fails if a colour drops below AA *or* if the comment
 * disagrees with the arithmetic by more than a rounding step.
 *
 * It also pins the rule the file calls non-negotiable: an accent fill takes
 * dark text. White on the Vice City pink is 3.04 and fails, exactly as white
 * on the old coral failed at 2.84. That rule outlived a full palette change,
 * which is the best argument for encoding it rather than restating it.
 */

const CSS = fs.readFileSync(
  path.join(process.cwd(), "app", "globals.css"),
  "utf8",
);

/** Pull one `:root`-style block out of the stylesheet by its selector. */
function block(selector: string): Record<string, { hex: string; stated: number | null }> {
  const start = CSS.indexOf(selector);
  expect(start, `no ${selector} block in globals.css`).toBeGreaterThan(-1);
  const open = CSS.indexOf("{", start);
  const close = CSS.indexOf("\n}", open);
  const body = CSS.slice(open, close);

  const tokens: Record<string, { hex: string; stated: number | null }> = {};
  const re = /--([\w-]+):\s*(#[0-9a-fA-F]{6})\s*;(?:[^\n]*?\/\*\s*([\d.]+))?/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(body)) !== null) {
    tokens[match[1]] = {
      hex: match[2].toLowerCase(),
      stated: match[3] ? Number(match[3]) : null,
    };
  }
  return tokens;
}

function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const channels = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const dark = block(":root,\n[data-theme=\"dark\"]");
const light = block('[data-theme="light"]');

/** Tokens that render as text or as a meaningful icon. AA is 4.5. */
const TEXT_TOKENS = [
  "text",
  "muted",
  "accent",
  "accent-strong",
  "accent-2",
  "highlight",
  "done",
  "progress",
  "disputed",
  "unverified",
  "spoiler",
  "warn",
  "danger",
  "focus",
];

describe.each([
  ["dark", dark],
  ["light", light],
])("%s theme palette", (name, tokens) => {
  it("defines every token the other theme defines", () => {
    for (const token of [...TEXT_TOKENS, "bg", "surface", "surface-2", "border", "border-strong"]) {
      expect(tokens[token], `${name}: --${token} is missing`).toBeTruthy();
    }
  });

  it("clears AA on the page background", () => {
    for (const token of TEXT_TOKENS) {
      const r = contrast(tokens[token].hex, tokens.bg.hex);
      expect(
        r,
        `${name}: --${token} (${tokens[token].hex}) is ${r.toFixed(2)} on --bg`,
      ).toBeGreaterThanOrEqual(4.5);
    }
  });

  /*
   * All three surfaces, not just the page background.
   *
   * docs/ui-ux/design-system.md has always specified worst case across --bg,
   * --surface and --surface-2, and the first version of this test only
   * checked two of them. On the third, the light theme's accents measured
   * exactly 4.50 — passing, with no margin at all, which is a rounding error
   * away from failing. They were darkened rather than left on the line.
   */
  it("clears AA on every surface, including the elevated one", () => {
    for (const token of TEXT_TOKENS) {
      for (const surface of ["surface", "surface-2"] as const) {
        const r = contrast(tokens[token].hex, tokens[surface].hex);
        expect(
          r,
          `${name}: --${token} (${tokens[token].hex}) is ${r.toFixed(2)} on --${surface}`,
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it("gives a real boundary enough contrast to be seen", () => {
    // Non-text UI components need 3:1 under WCAG 1.4.11. --border is
    // explicitly decorative and exempt; --border-strong is not.
    const r = contrast(tokens["border-strong"].hex, tokens.bg.hex);
    expect(r, `${name}: --border-strong is ${r.toFixed(2)} on --bg`).toBeGreaterThanOrEqual(3);
  });

  it("keeps the ratios in the comments honest", () => {
    for (const [token, value] of Object.entries(tokens)) {
      if (value.stated === null) continue;
      const actual = contrast(value.hex, tokens.bg.hex);
      // The comments are written to two decimals; allow a rounding step and
      // nothing more, so a stale number cannot survive a hex change.
      expect(
        Math.abs(actual - value.stated),
        `${name}: --${token} says ${value.stated}, measures ${actual.toFixed(2)}`,
      ).toBeLessThan(0.02);
    }
  });
});

/*
 * Text is never laid over the hero photograph.
 *
 * The first version of the hero put the photo full-bleed behind everything
 * under a scrim solved for the worst case a photograph can contain, a pure
 * white pixel. The maths was right and the result was unusable: a screenshot
 * of the deployed page showed the sign crushed to near-black.
 *
 * Lowering the scrim cannot fix that. The AA bound caps how bright the
 * backdrop behind text may be, so a lighter scrim demands a correspondingly
 * darker image and the composite lands in the same narrow range. The only
 * way to show a photograph properly is to keep text off it.
 *
 * So the rule this enforces is the structural one rather than a number: the
 * hero image is laid out beside the text, not underneath it. `fill` is what
 * would put it back behind everything, so its absence is the thing to check
 * — together with the width and height that a non-fill image must carry.
 */
describe("the hero photograph", () => {
  const home = fs.readFileSync(
    path.join(process.cwd(), "components", "Home.tsx"),
    "utf8",
  );

  const hero = home.slice(
    home.indexOf("hero-vice-city.jpg") - 400,
    home.indexOf("hero-vice-city.jpg") + 400,
  );

  it("is not stretched behind the whole hero", () => {
    expect(
      /\bfill\b/.test(hero),
      "the hero image uses `fill` again, which puts it back under the text",
    ).toBe(false);
  });

  it("reserves its space, so nothing shifts as it loads", () => {
    expect(hero).toMatch(/width=\{\d+\}/);
    expect(hero).toMatch(/height=\{\d+\}/);
  });

  /*
   * The alt text moved into the dictionary with the Spanish pass, so the
   * attribute is now `alt={COPY.heroAlt}` and matching `alt="..."` found
   * nothing. The check still has to be two-part: that the attribute is there
   * at all, and that what it resolves to actually describes the photograph.
   * An `alt={...}` pointing at an empty string would pass the first half.
   */
  it("is described, because it is content now rather than decoration", () => {
    const alt = hero.match(/alt=(?:"([^"]*)"|{([^}]*)})/);
    expect(alt, "no alt attribute on the hero image").not.toBeNull();

    const described = alt?.[1] ?? ui.home.heroAlt;
    expect(
      described.length,
      "the hero image has empty alt text, which only suits decoration",
    ).toBeGreaterThan(20);
  });

  /*
   * If a scrim is ever reintroduced over text, it still has to clear the
   * bound. This keeps the arithmetic available rather than deleting it.
   */
  it("has no scrim weaker than the proven bound", () => {
    for (const match of home.matchAll(
      /color-mix\(in oklab, var\(--bg\) (\d+)%, transparent\)/g,
    )) {
      expect(
        Number(match[1]),
        `a ${match[1]}% scrim is below the 89% needed over an arbitrary photograph`,
      ).toBeGreaterThanOrEqual(89);
    }
  });
});

/*
 * Colours that cannot be CSS variables.
 *
 * Three places need literal hex: Leaflet hands marker colours to a canvas
 * context, SVG `fill` on the region map is drawn server-side, and
 * ImageResponse resolves no custom properties when it renders the social
 * card. Each file says so in a comment, and each was a place the palette
 * change could have been forgotten — the first run of this check caught all
 * three still painting in the previous season's colours.
 */
describe("hardcoded colours still match the tokens", () => {
  const read = (file: string) =>
    fs.readFileSync(path.join(process.cwd(), file), "utf8");

  it.each([
    ["components/LeonidaMap.tsx", ["accent", "accent-2", "warn"]],
    ["components/RegionMap.tsx", ["bg", "accent"]],
    ["app/opengraph-image.tsx", ["bg", "surface-2", "text", "muted", "accent", "accent-2", "warn"]],
    ["app/layout.tsx", ["bg"]],
    // Added after the Ink & Gold change, which found both of these still
    // painting in the *first* palette — two generations behind, because
    // neither was on this list when the pink one shipped.
    ["app/api/og/route.tsx", ["bg", "surface-2", "border", "text", "muted", "accent", "warn"]],
    ["lib/overlay.ts", ["bg", "text", "muted", "accent"]],
    ["app/icon.svg", ["accent"]],
    ["app/apple-icon.tsx", ["bg", "accent"]],
  ])("%s", (file, tokens) => {
    const source = read(file).toLowerCase();
    for (const token of tokens) {
      expect(
        source.includes(dark[token].hex),
        `${file} should contain --${token} (${dark[token].hex}) but does not`,
      ).toBe(true);
    }
  });

  it("leaves no colour from any previous palette anywhere", () => {
    /*
     * Every hex this site has retired, newest generation first. If one
     * reappears, something was copied from an old file rather than read from a
     * token.
     *
     * All three generations are listed rather than just the last, because the
     * Ink & Gold change found app/api/og/route.tsx and lib/overlay.ts still on
     * generation one: they had been missed when generation two shipped, and a
     * list holding only generation two would have missed them again.
     */
    const RETIRED = [
      // 3 — Ink & Gold, 6 Dec to 14 Dec (replaced by Leonida Neon)
      "#0d0d10", "#16161b", "#201f26", "#2c2b34", "#7e7c89", "#f5f2ec",
      "#aaa6a0", "#e3a84a", "#efb75f", "#86b8a8", "#e59267", "#74c795",
      "#e8d479", "#e5a05c", "#f2787f", "#b9a2ef", "#faf8f3", "#14141a",
      "#58544a", "#8a5e0f", "#256b5b",
      // 2 — Vice City / Neon Night, 29 Nov to 5 Dec
      "#10131d", "#191e2b", "#222839", "#2b3245", "#78839a", "#f1f3f8",
      "#a1a9b9", "#ff4fa3", "#ff5aa9", "#36d6cf", "#ff8057", "#5fd68a",
      "#f5c95d", "#f0a63c", "#ff5c6c", "#b53874", "#1d7470",
      // 1 — Leonida Night, to 29 Nov
      "#0b1020", "#121b2b", "#1b293b", "#ff6482", "#42d6ce", "#f4c66a",
      "#aab7ca", "#f5f7fb",
      // 0 — the original green, which survived in two files until 5 Dec
      "#0a0d12", "#121722", "#262f3f", "#e8edf5", "#93a1b5", "#34d399",
      "#fbbf24", "#0f9d6e", "#f6f8fb", "#0f1623", "#55657a",
    ];
    for (const file of [
      "components/LeonidaMap.tsx",
      "components/RegionMap.tsx",
      "app/opengraph-image.tsx",
      "app/api/og/route.tsx",
      "app/apple-icon.tsx",
      "app/icon.svg",
      "app/layout.tsx",
      "app/globals.css",
      "lib/overlay.ts",
    ]) {
      const source = read(file).toLowerCase();
      for (const hex of RETIRED) {
        expect(source.includes(hex), `${file} still uses retired ${hex}`).toBe(false);
      }
    }
  });
});

/*
 * Text on an accent fill.
 *
 * globals.css states the rule as "a coral surface takes DARK text", which was
 * written for the dark theme and is only half of it. The light theme darkens
 * every accent so it can sit on white, and a dark fill wants light text — the
 * first draft of this test asserted the dark-theme rule for both themes and
 * failed on exactly that.
 *
 * So the invariant is not "always dark text". It is: each theme has one
 * correct choice, the two themes disagree, and neither fill is ever left
 * without a legible option.
 */
describe("text on an accent fill", () => {
  it("always has one legible choice, in both themes", () => {
    for (const [name, tokens] of [
      ["dark", dark],
      ["light", light],
    ] as const) {
      const onWhite = contrast("#ffffff", tokens.accent.hex);
      const onInk = contrast(tokens.bg.hex, tokens.accent.hex);
      expect(
        Math.max(onWhite, onInk),
        `${name}: neither white (${onWhite.toFixed(2)}) nor ink (${onInk.toFixed(2)}) is legible on --accent`,
      ).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("takes dark text in the dark theme, where the accent is bright", () => {
    expect(contrast("#ffffff", dark.accent.hex)).toBeLessThan(4.5);
    expect(contrast(dark.bg.hex, dark.accent.hex)).toBeGreaterThanOrEqual(4.5);
  });

  it("takes light text in the light theme, where the accent is dark", () => {
    expect(contrast("#ffffff", light.accent.hex)).toBeGreaterThanOrEqual(4.5);
  });
});
