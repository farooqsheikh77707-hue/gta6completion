import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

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
 * The hero scrim.
 *
 * A photograph behind text defeats every other number in this file: the
 * ratio depends on which pixel a letter lands on. The hero solves it instead
 * of hoping — the page background is composited over the image at a known
 * alpha, and that alpha is chosen so the worst possible pixel, pure white,
 * still leaves every foreground colour above AA.
 *
 * This recomputes the bound from the opacity actually in the component. Drop
 * the scrim to make the photo more visible and this fails, which is the
 * point: the trade is legible rather than silent.
 */
describe("hero scrim over the photograph", () => {
  const home = fs.readFileSync(
    path.join(process.cwd(), "components", "Home.tsx"),
    "utf8",
  );

  const match = home.match(
    /color-mix\(in oklab, var\(--bg\) (\d+)%, transparent\)/,
  );

  it("states its opacity in the component", () => {
    expect(match, "no --bg scrim found in Home.tsx").not.toBeNull();
  });

  it("keeps every hero colour above AA over a pure white pixel", () => {
    const alpha = Number(match?.[1] ?? 0) / 100;
    const bg = parseInt(dark.bg.hex.slice(1), 16);
    const channels = [(bg >> 16) & 255, (bg >> 8) & 255, bg & 255];

    // Normal alpha compositing, in sRGB, against the brightest backdrop
    // a photograph can produce.
    const worstCase = `#${channels
      .map((v) =>
        Math.round(v * alpha + 255 * (1 - alpha))
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")}`;

    for (const token of ["text", "muted", "accent-2", "accent"]) {
      const r = contrast(dark[token].hex, worstCase);
      expect(
        r,
        `--${token} is ${r.toFixed(2)} over a white pixel behind a ${Math.round(alpha * 100)}% scrim`,
      ).toBeGreaterThanOrEqual(4.5);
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
  ])("%s", (file, tokens) => {
    const source = read(file).toLowerCase();
    for (const token of tokens) {
      expect(
        source.includes(dark[token].hex),
        `${file} should contain --${token} (${dark[token].hex}) but does not`,
      ).toBe(true);
    }
  });

  it("leaves no colour from the previous palette anywhere", () => {
    // The hexes the Leonida Night palette used before 29 November. If one
    // reappears, something was copied from an old file rather than a token.
    const RETIRED = ["#0b1020", "#121b2b", "#1b293b", "#ff6482", "#42d6ce", "#f4c66a", "#aab7ca", "#f5f7fb"];
    for (const file of [
      "components/LeonidaMap.tsx",
      "components/RegionMap.tsx",
      "app/opengraph-image.tsx",
      "app/layout.tsx",
      "app/globals.css",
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
