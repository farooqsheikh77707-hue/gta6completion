import fs from "node:fs";
import path from "node:path";

import { __unstable__loadDesignSystem } from "tailwindcss";
import { beforeAll, describe, expect, it } from "vitest";

/**
 * Every class name in the source produces CSS.
 *
 * Tailwind drops a class it does not recognise. It does not warn and it does
 * not fail the build: `hover:bg-elevated` compiled to nothing for an entire
 * redesign because there is no `elevated` colour token, and
 * `stroke-border-strong` left four SVG baselines invisible because the token
 * is `line-strong`. Both read like real classes, which is exactly why neither
 * was spotted by eye. Nothing else in the verification chain can catch this:
 * `tsc` sees a string, eslint sees a string, and the HTML audit sees a class
 * attribute that is present and simply does nothing.
 *
 * So the check asks Tailwind itself. The design system is built from the
 * shipped `globals.css`, and `candidatesToCss` returns null for a candidate
 * that generates no rule. A class that Tailwind does not know and that our own
 * stylesheets do not define is dead code with a plausible name.
 *
 * Two deliberate exceptions:
 *   - `group` and `peer` are markers. They generate nothing by design.
 *   - Classes written as plain CSS (`.row-tap`, `.figure`, Leaflet's own) are
 *     read out of the stylesheets rather than listed here, so adding one does
 *     not mean editing this file.
 */

const ROOT = process.cwd();
const LEAFLET = path.join(ROOT, "node_modules", "leaflet", "dist", "leaflet.css");

/**
 * Resolve `@import "tailwindcss"` and its relative children. The design system
 * is loaded from the real stylesheet, not a stub, so a token added to
 * `@theme` is immediately legal here and a token renamed is immediately not.
 */
function loadStylesheet(id: string, base: string) {
  const file =
    id === "tailwindcss"
      ? path.join(ROOT, "node_modules", "tailwindcss", "index.css")
      : id.startsWith("tailwindcss/")
        ? path.join(ROOT, "node_modules", `${id}.css`)
        : path.resolve(base, id);
  return Promise.resolve({
    path: file,
    base: path.dirname(file),
    content: fs.readFileSync(file, "utf8"),
  });
}

/** Class selectors a stylesheet defines itself, so Tailwind is not asked about them. */
function selectorsIn(file: string): string[] {
  const css = fs.readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, " ");
  return [...css.matchAll(/\.(-?[A-Za-z_][\w-]*)/g)].map((m) => m[1]);
}

/** Looks like a utility rather than a word. A bare comma means prose. */
const SHAPE = /^[a-z0-9[@-][\w:[\]/.,%#()&>*+~'"=!$-]*$/;
const shaped = (token: string) =>
  SHAPE.test(token) && (!token.includes(",") || token.includes("["));

/** Markers. Tailwind generates nothing for these on purpose. */
const MARKER = /^(?:group|peer)(?:\/[\w-]+)?$/;

/**
 * A string literal in one of these positions is a value being compared,
 * looked up or indexed with, not a class list. `tone === "danger"` sits
 * inside a `className={...}` expression and must not be read as a class.
 */
const NOT_A_CLASS = /(?:[!=]==?|\bcase|\bincludes\(|\bstartsWith\(|\[)\s*$/;

let known: (token: string) => boolean;

beforeAll(async () => {
  const design = await __unstable__loadDesignSystem(
    fs.readFileSync(path.join(ROOT, "app", "globals.css"), "utf8"),
    { base: path.join(ROOT, "app"), loadStylesheet },
  );

  expect(fs.existsSync(LEAFLET), "leaflet.css not found").toBe(true);
  const declared = new Set([
    ...selectorsIn(path.join(ROOT, "app", "globals.css")),
    ...selectorsIn(LEAFLET),
  ]);

  const cache = new Map<string, boolean>();
  known = (token) => {
    let hit = cache.get(token);
    if (hit === undefined) {
      try {
        hit =
          declared.has(token) ||
          MARKER.test(token) ||
          design.candidatesToCss([token])[0] !== null;
      } catch {
        hit = false;
      }
      cache.set(token, hit);
    }
    return hit;
  };
});

/** Character ranges that are the value of a `className` / `class` prop. */
function classNameRanges(src: string): Array<[number, number]> {
  const ranges: Array<[number, number]> = [];
  const re = /\bclass(?:Name)?\s*=\s*/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(src)) !== null) {
    const start = match.index + match[0].length;
    const quote = src[start];
    if (quote === '"' || quote === "'") {
      const end = src.indexOf(quote, start + 1);
      if (end === -1) continue;
      ranges.push([start, end]);
      re.lastIndex = end;
    } else if (quote === "{") {
      let depth = 0;
      let i = start;
      for (; i < src.length; i++) {
        if (src[i] === "{") depth++;
        else if (src[i] === "}" && --depth === 0) break;
      }
      ranges.push([start, i]);
      re.lastIndex = i;
    }
  }
  return ranges;
}

type Finding = { token: string; line: number };

/**
 * Classes in `src` that generate nothing.
 *
 * Two ways a literal qualifies as a class list. Inside a `className` it always
 * does. Outside one — tone maps, variant tables, the places a colour token is
 * most likely to be written — it qualifies when every token is utility-shaped
 * and at least half of them are real classes. Prose does not clear that bar;
 * a class list with one typo in it does.
 */
export function deadClasses(src: string): Finding[] {
  const ranges = classNameRanges(src);
  const inClassName = (at: number) => ranges.some(([a, b]) => at >= a && at <= b);

  const found: Finding[] = [];
  const literal =
    /"([^"\n\\]*(?:\\.[^"\n\\]*)*)"|'([^'\n\\]*(?:\\.[^'\n\\]*)*)'|`([^`\\]*(?:\\.[^`\\]*)*)`/g;
  let match: RegExpExecArray | null;

  while ((match = literal.exec(src)) !== null) {
    const at = match.index + 1;
    if (NOT_A_CLASS.test(src.slice(Math.max(0, at - 22), at - 1))) continue;

    const tokens = (match[1] ?? match[2] ?? match[3] ?? "")
      .replace(/\$\{[^}]*\}/g, " ")
      .split(/\s+/)
      .filter(Boolean);
    if (tokens.length === 0) continue;

    const fit = tokens.filter(shaped);
    const qualifies =
      inClassName(at) ||
      (fit.length === tokens.length &&
        tokens.filter((t) => known(t)).length * 2 >= tokens.length);
    if (!qualifies) continue;

    for (const token of fit) {
      if (!known(token)) {
        found.push({ token, line: src.slice(0, at).split("\n").length });
      }
    }
  }
  return found;
}

function sources(dir: string, acc: string[] = []): string[] {
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    if (fs.statSync(full).isDirectory()) sources(full, acc);
    else if (/\.tsx?$/.test(name)) acc.push(full);
  }
  return acc;
}

describe("Tailwind class names", () => {
  /*
   * app/ and components/ only. lib/overlay.ts builds a standalone HTML
   * document with its own <style> block, so its `class="row"` is not a
   * Tailwind class and must not be judged as one; lib/search-core.ts uses
   * `className` for a vehicle's class, which is a different word entirely.
   */
  const files = [
    ...sources(path.join(ROOT, "app")),
    ...sources(path.join(ROOT, "components")),
  ];

  it("has source files to check", () => {
    expect(files.length).toBeGreaterThan(80);
  });

  it("generates CSS for every class the source uses", () => {
    const dead: string[] = [];
    for (const file of files) {
      const rel = path.relative(ROOT, file).replace(/\\/g, "/");
      for (const { token, line } of deadClasses(fs.readFileSync(file, "utf8"))) {
        dead.push(`${rel}:${line}  ${token}`);
      }
    }
    expect(dead, `these class names generate no CSS:\n${dead.join("\n")}`).toEqual([]);
  });

  /*
   * The check has to be shown to fire. A scanner that extracts nothing reports
   * nothing and passes forever, which is the same failure mode as the bug it
   * was written to catch. Both regressions below are the real ones.
   */
  it("reports a colour token that does not exist", () => {
    const src = `<button className="bg-surface-2 p-6 transition-colors hover:bg-elevated" />`;
    expect(deadClasses(src).map((f) => f.token)).toEqual(["hover:bg-elevated"]);
  });

  it("reports a token under the wrong name", () => {
    const src = `<line className="stroke-border-strong" strokeWidth={1} />`;
    expect(deadClasses(src).map((f) => f.token)).toEqual(["stroke-border-strong"]);
  });

  it("reports a typo in a tone map outside a className", () => {
    const src = `const TONE = { done: "border-done text-dnoe", open: "border-line" };`;
    expect(deadClasses(src).map((f) => f.token)).toEqual(["text-dnoe"]);
  });

  it("stays silent on prose, operands and markers", () => {
    const quiet = [
      `<p>Three published lists agree on every name and tier.</p>`,
      `const a = "46 of them are hidden in game, so the list does not show what";`,
      `<dd className={tone === "danger" ? "text-danger" : "text-muted"} />`,
      `<li className={cx("group relative", open && "peer/row")} />`,
      `<div className="row-tap figure rule-above text-hero leaflet-tooltip" />`,
      `<a href="https://youtube-nocookie.com/embed/x">watch</a>`,
    ];
    for (const src of quiet) {
      expect(deadClasses(src), src).toEqual([]);
    }
  });
});
